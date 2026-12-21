import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { serialize } from "node:v8";
import { writeFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { AcquisitionResult, CoverageAuthority, NodeObservationAdapter, VerificationPolicy } from "@archeonis/unvibe-verification";
import { encodePoint, RecordPoint, recordPoint, setPoint } from "@archeonis/unvibe-language";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");

test("withdrawal-live, complete-coverage and provider-unavailable", async (t) => {
  const moduleUrl = new URL("../../dist/refinement/node-acquisition.js", import.meta.url);
  const actual = await import(moduleUrl.href) as typeof import("../../src/refinement/node-acquisition.ts");
  let calls = 0, dropReceipt = false, restoreAfterFingerprint: (()=>void) | undefined;
  t.mock.module(moduleUrl, { exports: { ...actual, createNodeAcquisition(settings: Parameters<typeof actual.createNodeAcquisition>[0]) {
    const source = actual.createNodeAcquisition(settings);
    return { ...source, async fingerprint(artifact:Parameters<typeof source.fingerprint>[0]) {
      const result=await source.fingerprint(artifact);
      if (!result.pinned) { restoreAfterFingerprint?.(); restoreAfterFingerprint=undefined; }
      return result;
    }, async acquire(request: Parameters<typeof source.acquire>[0]) {
      calls++;
      const acquired = await source.acquire(request);
      if (!dropReceipt) return acquired;
      const [first, ...rest] = acquired.observations;
      assert.ok("receipt" in first);
      const { receipt, ...sameInputAndOutcome } = first;
      assert.ok(receipt);
      return { ...acquired, observations: [sameInputAndOutcome, ...rest] } as AcquisitionResult;
    } };
  } } });
  const { createUnvibe, nodeBuildDigest, pinnedArtifact, buildVerificationPlan, executeVerificationPlan, readVerificationState,
    refinement: bindRefinement, source, specification } = await import("@archeonis/unvibe-verification");
  const root = await mkdtemp(join(tmpdir(), "unvibe-withdrawal-"));
  t.after(() => rm(root, {recursive: true, force: true}));
  const ts = `export async function withdraw(balance: bigint, amount: bigint): Promise<bigint> { return balance-amount; }
export function mixed(balance: bigint, amount: bigint): bigint { if (amount === 2n) process.exit(1); return balance+amount; }
export function wrong(balance: bigint, amount: bigint): bigint { return balance+amount; }
export function partitioned(balance: bigint, amount: bigint): bigint { return amount === 3n ? balance+amount : balance-amount; }
export function throws(_balance: bigint, _amount: bigint, message: string): never { throw new RangeError(message); }
export function throwsValue(_balance: bigint, _amount: bigint, value: unknown): never { throw value; }
export function mixedKind(balance: bigint, amount: bigint, shouldThrow: boolean) { if (shouldThrow) throw 1; return balance-amount; }`;
  const js = stripTypeScriptTypes(ts);
  await writeFile(join(root, "withdraw.ts"), ts); await writeFile(join(root, "withdraw.mjs"), js);
  const files = { source: [{path: "withdraw.ts", digest: hash(ts)}], output: [{path: "withdraw.mjs", digest: hash(js)}],
    targets: {withdraw: "withdraw.mjs", mixed: "withdraw.mjs", wrong: "withdraw.mjs", partitioned: "withdraw.mjs", throws: "withdraw.mjs", throwsValue: "withdraw.mjs", mixedKind: "withdraw.mjs"} };
  const artifact = { locator: "withdraw.ts", revision: "test", contentDigest: nodeBuildDigest(files) };
  let replaceObserver = false, changeOutcome = false, driftDuringObservation = false;
  let exceptionMessage: string | number = "withdrawal rejected";
  const adapter: NodeObservationAdapter = {
    id: "withdrawal", digest: "withdrawal-fixture", arguments(input) {
      assert.ok(input instanceof RecordPoint);
      if (replaceObserver) {
        const {balance, amount} = input.fields;
        assert.equal(typeof balance,"bigint"); assert.equal(typeof amount,"bigint");
        Reflect.set(this,"observe",() => recordPoint({...input.fields,result:balance-amount}));
      }
      return [input.fields.balance, input.fields.amount, exceptionMessage];
    },
    observe(input, result) {
      if (driftDuringObservation) {
        driftDuringObservation=false;
        writeFileSync(join(root,"withdraw.mjs"),js+"\n// transient drift");
        restoreAfterFingerprint=()=>writeFileSync(join(root,"withdraw.mjs"),js);
      }
      assert.ok(input instanceof RecordPoint);
      if (changeOutcome && result.kind === "target-threw") {
        const {balance, amount} = input.fields;
        assert.equal(typeof balance,"bigint"); assert.equal(typeof amount,"bigint");
        Reflect.set(result,"kind","returned");
        Reflect.set(result,"value",balance-amount);
      }
      if (result.kind === "target-threw") return recordPoint({ ...input.fields, error: result.value.name });
      assert.equal(typeof result.value, "bigint");
      return recordPoint({ ...input.fields, result: result.value });
    },
  };
  const operationAdapter = { ...adapter, id: "operation", observe(input: Parameters<NodeObservationAdapter["observe"]>[0], result: Parameters<NodeObservationAdapter["observe"]>[1]) {
    assert.equal(result.kind, "returned"); assert.equal(typeof result.value, "bigint");
    return recordPoint({ first: input, second: result.value });
  } };
  const omit = { ...adapter, id: "omit", observe() { throw new Error("encoding failed"); } };
  let throwNext = true;
  const collapse: NodeObservationAdapter = {...adapter,id:"collapse",arguments(input) {
    assert.ok(input instanceof RecordPoint);
    const shouldThrow = input.fields.amount === 1n && (throwNext = !throwNext);
    return [input.fields.balance,input.fields.amount,shouldThrow];
  },observe(input) {
    assert.ok(input instanceof RecordPoint);
    const {balance,amount} = input.fields;
    assert.equal(typeof balance,"bigint"); assert.equal(typeof amount,"bigint");
    return recordPoint({...input.fields,result:balance-amount});
  }};
  const adapterRef = (target: string, a = adapter) => ({id: a.id, digest: a.digest, target});
  const policy: VerificationPolicy = {digest: "fixture-policy", verifierId: "fixture", verifierDigest: "evaluator", allowScopedProof: true,
    acceptedArtifactAdapters: [adapterRef("withdraw"), adapterRef("mixed"), adapterRef("wrong"), adapterRef("partitioned"), adapterRef("throws"), adapterRef("withdraw", omit), adapterRef("throws", omit), adapterRef("throwsValue"), adapterRef("mixedKind",collapse), adapterRef("withdraw", operationAdapter)], requiredCoverage: "complete"};
  const input = (amount: bigint) => recordPoint({balance: 8n, amount});
  const inputs = [input(1n), input(2n)];
  const scope = { carrier: setPoint(inputs), provenance: "fixture argument domain" };
  const completeness: CoverageAuthority = {id: "finite-fixture", digest: "independent-domain-and-determinism", analyze() {
    return { inputs, outcomes: {kind: "deterministic"}, justification: "Independent fixture domain {1,2}; withdrawal is deterministic on this domain" };
  }};
  const returned = (concrete: RecordPoint) => ({kind:"returned",concrete} as const);
  const expectedReturns = [recordPoint({...inputs[0].fields,result:7n}),recordPoint({...inputs[1].fields,result:6n})];
  const missingOutcome: CoverageAuthority = { ...completeness, digest: "independent-nondeterministic", analyze: () => ({ inputs,
    outcomes: { kind: "enumerated", entries: [
      {input: inputs[0], outcomes: [returned(expectedReturns[0]), returned(recordPoint({...inputs[0].fields, result: 9n}))]},
      {input: inputs[1], outcomes: [returned(expectedReturns[1])]},
    ]}, justification: "Second outcome must be observed" })};
  const none = { ...policy, digest: "no-authority" }, nondeterministic = {...policy, digest: "enumerated"};
  const modes = ["untagged","returns-only","return-and-throw"] as const;
  const enumeration = (mode: typeof modes[number]): CoverageAuthority => ({
    id:mode,digest:"independent-outcome-inventory",analyze:()=>({inputs,justification:"Known worker classifications and adapted points",outcomes:{
      kind:"enumerated",entries:inputs.map((input,index)=>({input,outcomes:mode === "untagged" ? [expectedReturns[index]] as never : [
        returned(expectedReturns[index]), ...(mode === "return-and-throw" && index === 0 ? [{kind:"target-threw" as const,concrete:expectedReturns[index]}] : []),
      ]})),
    }}),
  });
  const enumerated = modes.map((digest)=>({...policy,digest}));
  const uv = createUnvibe({node: {mode: "trusted-local", builds: [{root, artifact, ...files}], adapters: [adapter, omit, operationAdapter, collapse]},
    policies: [{policy, coverage: completeness}, {policy: none}, {policy: nondeterministic, coverage: missingOutcome},
      ...enumerated.map((policy)=>({policy,coverage:enumeration(policy.digest)}))] });
  const modelText = `import "./refinement.uv" import "./operation.uv"
module M requires Refinement.* Operation.* end requires
  type Step = product balance:Int,amount:Int,result:balance-amount end product end type
  type Return = product balance:Int,amount:Int,result:Int end product end type
  type Error = product balance:Int,amount:Int,error:String end product end type
  type Observation = Union(Return,Error) end type
  type Observations = Set(Observation) end type
  type Arg = product balance:Int,amount:Int end product end type
  type Res = Int end type
  type Pairs = Operation.Admissible(Quote(Arg),Quote(Res)) end type
  type Operand = Operation.RefinementRecord(Quote(Arg),Quote(Res),Quote(Arg),Quote(Res)) end type
  type Exact = record domain:set[record balance:8,amount:1 end record,record balance:8,amount:2 end record],
    outcomes:set[record first:record balance:8,amount:1 end record,second:7 end record,
      record first:record balance:8,amount:2 end record,second:6 end record] end record end type
end module`;
  await mkdir(join(root,"refinements"));
  await writeFile(join(root,"refinements/main.refinement.ts"),"export default {};");
  await writeFile(join(root,"main.uv"),modelText);
  for (const file of ["refinement.uv","operation.uv","collection.uv","relation.uv"]) {
    await writeFile(join(root,file),await readFile(new URL(import.meta.resolve(`@archeonis/unvibe-language/stdlib/${file}`))));
  }
  const model = await uv.load({projectRoot:root,specification:"main.uv"});
  assert.equal(model.status, "loaded");
  const ref = (name: string) => ({ model: model.model.digest, symbol: {module: "M", name}, arguments: [] });
  const register = (target: string, a = adapter) => uv.refinement({ id: `${target}:${a.id}`, abstract: {kind: "model", descriptor: ref("Step")},
    concrete: {kind: "artifact", descriptor: ref("Observation"), artifact, adapter: adapterRef(target, a)},
    claim: {model: model.model.digest, family: {module: "Refinement", name: "ActualIncluded"}, arguments: [
      {kind: "quote", endpoint: "abstract"}, {kind: "quote", endpoint: "concrete"}, {kind: "evidence-point", slot: "observations"},
    ]}, evidenceSlots: [{name: "observations", origin: "observation", type: ref("Observations")}] });
  const good = register("withdraw"), mixed = register("mixed"), throws = register("throws"), absent = register("withdraw", omit);
  assert.equal(calls, 0, "Registration must not invoke the installed acquisition path");
  const sample = (inputs: readonly RecordPoint[]) => ({kind: "sample", inputs} as const);
  const complete = (inputs: readonly RecordPoint[]) => ({kind: "complete-finite", inputs, scope} as const);
  const wrongTarget=register("wrong"), partitioned=register("partitioned");
  const unified = (registration:typeof good, plan:ReturnType<typeof sample>|ReturnType<typeof complete>,
      selectedPolicy=policy, target=registration.declaration.concrete.kind === "artifact" ? registration.declaration.concrete.adapter.target : "withdraw") =>
    ()=>buildVerificationPlan({projectRoot:root,loadBindings:async()=>({pinned:bindRefinement(
      specification("../main.uv").claim("Refinement.ActualIncluded"),source("../withdraw.ts",{kind:"pinned",export:target}),
      {verifiers:{run:pinnedArtifact({runtime:uv,registration,request:{plan,policy:selectedPolicy}})}},
    )})});
  for (const [registration,plan,selectedPolicy,verdict,basis,status] of [
    [good,sample(inputs),policy,"inconclusive","empirical","not-falsified"],
    [good,complete(inputs),policy,"passed","exhaustive","verified"],
    [partitioned,complete(inputs),policy,"passed","exhaustive","verified"],
    [wrongTarget,complete(inputs),policy,"refuted","empirical","refuted"],
    [good,complete(inputs.slice(0,1)),policy,"inconclusive","none","incomplete"],
    [good,complete(inputs),nondeterministic,"inconclusive","none","incomplete"],
    [good,sample(inputs),{...policy,verifierDigest:"untrusted"},"invalid","none","invalid"],
    [mixed,sample(inputs.slice(1)),policy,"execution-fault","none","execution-fault"],
  ] as const) {
    const build=unified(registration,plan,selectedPolicy);
    const before=calls;
    await readVerificationState(await build());
    assert.equal(calls,before,"listing does not acquire an artifact");
    const [row]=await executeVerificationPlan({plan:build});
    assert.deepEqual([row.freshness,row.result?.verdict,row.result?.basis],["current",verdict,basis]);
    const detail=row.result?.detail as {status:string;evidence?:{receipts:string[];observations:{input:string;concrete:string}[]}};
    assert.equal(detail.status,status);
    if (status === "verified") {
      const expected=await uv.verify(registration,{plan,policy:selectedPolicy});
      assert.deepEqual(detail.evidence?.receipts,expected.evidence?.receipts);
      assert.equal(detail.evidence?.receipts.length,2);
      assert.deepEqual(detail.evidence?.observations.map(({input})=>input),inputs.map(encodePoint));
      const target=registration.declaration.concrete;
      assert.equal(target.kind,"artifact");
      const wire=(fields:readonly (readonly [string,bigint])[])=>JSON.stringify(["unvibe-point-v1",["record",fields.map(([name,value])=>[name,["int",String(value)]])]]);
      assert.deepEqual(detail.evidence?.receipts,[1n,2n].map((amount,index)=>{
        const result=8n-amount, input=wire([["amount",amount],["balance",8n]]);
        const rawDigest=createHash("sha256").update(serialize(["returned",{payload:result,errors:[],nullRecords:[]}])).digest("hex");
        const concrete=wire([["amount",amount],["balance",8n],["result",result]]);
        return `unvibe-node-receipt-v1:${hash(JSON.stringify([artifact.locator,artifact.revision,artifact.contentDigest,adapter.id,
          adapter.digest,target.adapter.target,process.version,index,input,"returned",rawDigest,concrete]))}`;
      }));
    }
  }
  const beforeMismatch=calls;
  const [mismatched]=await executeVerificationPlan({plan:unified(good,complete(inputs),policy,"wrong")});
  assert.equal(mismatched.result?.verdict,"invalid");
  assert.equal(calls,beforeMismatch);
  const pinned=unified(good,complete(inputs)), lock=join(root,"unvibe-verification.lock.json");
  await executeVerificationPlan({plan:pinned});
  dropReceipt=true;
  try { assert.equal((await executeVerificationPlan({plan:pinned}))[0].result?.verdict,"invalid"); }
  finally { dropReceipt=false; }
  await executeVerificationPlan({plan:pinned});
  const before=await readFile(lock);
  driftDuringObservation=true;
  await assert.rejects(executeVerificationPlan({plan:pinned}),/changed during verification/);
  assert.equal(await readFile(join(root,"withdraw.mjs"),"utf8"),js);
  assert.deepEqual(await readFile(lock),before);
  const empirical = await uv.verify(good, {plan: sample(inputs), policy});
  assert.equal(empirical.status, "not-falsified");
  assert.equal(empirical.evidence.receipts.length, 2);
  assert.equal((await uv.verify(good, {plan: sample([]), policy})).status, "incomplete");
  const wrong = await uv.verify(mixed, {plan: sample([...inputs].reverse()), policy});
  assert.equal(wrong.status, "refuted");
  assert.deepEqual(wrong.counterexample, recordPoint({...inputs[0].fields, result: 9n}));
  assert.equal(wrong.coverage.missing.length, 1);
  assert.equal(wrong.coverage.attempted.length, 2);
  const completeWrong = {plan:complete(inputs),policy};
  const baselineWrong = await uv.verify(wrongTarget,completeWrong);
  assert.equal(baselineWrong.status,"refuted");
  replaceObserver = true;
  try { assert.deepEqual(await uv.verify(wrongTarget,completeWrong),baselineWrong); }
  finally { replaceObserver = false; }
  assert.equal((await uv.verify(mixed, {plan: sample([inputs[1]]), policy})).status, "execution-fault");
  const thrownRequest = {plan:complete(inputs),policy};
  const baselineThrown = await uv.verify(throws,thrownRequest);
  assert.equal(baselineThrown.status,"refuted");
  changeOutcome = true;
  try { assert.deepEqual(await uv.verify(throws,thrownRequest),baselineThrown); }
  finally { changeOutcome = false; }
  const rejectedException = register("throws",omit);
  const firstFault = await uv.verify(rejectedException,thrownRequest);
  exceptionMessage = "distinct raw exception";
  const secondFault = await uv.verify(rejectedException,thrownRequest);
  assert.equal(firstFault.status,"execution-fault");
  assert.equal(secondFault.status,"execution-fault");
  assert.ok(firstFault.evidence && secondFault.evidence);
  assert.deepEqual(firstFault.evidence.inputs,secondFault.evidence.inputs);
  for (const result of [firstFault,secondFault]) {
    assert.ok(result.evidence!.observations.every((o)=>o.kind === "execution-fault" && o.targetOutcome === "target-threw"));
  }
  assert.notEqual(firstFault.evidence.observations[0].rawDigest,secondFault.evidence.observations[0].rawDigest);
  assert.notEqual(firstFault.evidence.digest,secondFault.evidence.digest);
  const primitive = register("throwsValue");
  exceptionMessage = 1;
  const numberThrown = await uv.verify(primitive,thrownRequest);
  exceptionMessage = "1";
  const stringThrown = await uv.verify(primitive,thrownRequest);
  assert.equal(numberThrown.status,"refuted");
  assert.equal(stringThrown.status,"refuted");
  assert.deepEqual(numberThrown.evidence.inputs,stringThrown.evidence.inputs);
  assert.deepEqual(numberThrown.counterexample,stringThrown.counterexample);
  assert.notEqual(numberThrown.evidence.observations[0].rawDigest,stringThrown.evidence.observations[0].rawDigest);
  assert.notEqual(numberThrown.evidence.digest,stringThrown.evidence.digest);
  const mixedKind = register("mixedKind",collapse), repeated = [inputs[0],inputs[0],inputs[1]];
  const mixedSample = await uv.verify(mixedKind,{plan:sample(repeated),policy});
  assert.equal(mixedSample.status,"not-falsified");
  assert.deepEqual(mixedSample.evidence.observations.slice(0,2).map(({kind}) => kind),["returned","target-threw"]);
  assert.equal((await uv.verify(mixedKind,{plan:complete(repeated),policy})).status,"invalid");
  const enumResult = async (index: number, inputs: readonly RecordPoint[]) => {
    throwNext = true;
    return uv.verify(mixedKind,{plan:complete(inputs),policy:enumerated[index]});
  };
  const untagged = await enumResult(0,repeated);
  assert.equal(untagged.status,"invalid");
  assert.match(untagged.reason,/outcome kind/);
  const unexpectedThrow = await enumResult(1,repeated);
  assert.equal(unexpectedThrow.status,"invalid");
  assert.match(unexpectedThrow.reason,/independent inventory/);
  assert.equal((await enumResult(2,inputs)).status,"incomplete");
  const covered = await enumResult(2,repeated);
  assert.equal(covered.status,"verified");
  assert.equal(covered.coverage.basis,"exhaustive-input-and-outcome");
  assert.equal((await uv.verify(absent, {plan: complete(inputs), policy})).status, "execution-fault");
  const verified = await uv.verify(good, {plan: complete(inputs), policy});
  assert.equal(verified.status, "verified");
  assert.equal(verified.strength, "scoped");
  assert.equal(verified.coverage.basis, "exhaustive-input-and-outcome");
  assert.ok(verified.coverage.completenessEvidence);
  assert.ok(calls > 0);
  dropReceipt = true;
  try {
    const before = calls;
    const missingReceipt = await uv.verify(good, {plan: complete(inputs), policy});
    assert.equal(calls, before + 1);
    assert.deepEqual(missingReceipt, {status: "invalid", reason: "Missing required observation receipt"});
  } finally { dropReceipt = false; }
  assert.equal((await uv.verify(partitioned,{plan:complete(inputs),policy})).status,"verified");
  const outside = input(3n);
  assert.equal((await uv.verify(partitioned,{plan:sample([outside]),policy})).status,"refuted");
  const beforeUnauthorized = calls;
  const unauthorized = await uv.verify(partitioned,{plan:{...complete([...inputs,outside]),scope:{...scope,carrier:setPoint([...inputs,outside])}},policy});
  assert.deepEqual(unauthorized,{status:"invalid",reason:"Selected input is outside the independently authorized domain"});
  assert.equal(calls,beforeUnauthorized,"Out-of-domain attempts cannot produce even a counterexample");
  assert.equal((await uv.verify(good, {plan: complete(inputs.slice(0, 1)), policy})).status, "incomplete");
  assert.equal((await uv.verify(good, {plan: complete(inputs), policy: nondeterministic})).status, "incomplete");
  assert.equal((await uv.verify(good, {plan: complete(inputs), policy: none})).status, "incomplete");
  assert.equal((await uv.verify(good, {plan: {kind: "proof"}, policy})).status, "incomplete");
  assert.equal((await uv.verify(good, {plan: {kind: "judgment", rubric: "fixture"}, policy})).status, "incomplete");
  assert.equal((await uv.verify(good, {plan: sample(inputs), policy: {...policy, verifierDigest: "drift"}})).status, "invalid");
  const op = uv.refinement({ id: "operation", abstract: {kind: "model", descriptor: ref("Exact")},
    concrete: {kind: "artifact", descriptor: ref("Pairs"), artifact, adapter: adapterRef("withdraw", operationAdapter)},
    claim: {model: model.model.digest, family: {module: "Operation", name: "Refines"}, arguments: [
      ...["Arg", "Res", "Arg", "Res"].map((name) => ({kind: "descriptor-quote" as const, descriptor: ref(name)})),
      {kind: "evidence-point", slot: "operation"},
    ]}, evidenceSlots: [{name: "operation", origin: "witness", type: ref("Operand")}] });
  const pairs = inputs.map((first, n) => recordPoint({first, second: BigInt(7-n)}));
  const contract = recordPoint({domain: setPoint(inputs), outcomes: setPoint(pairs)});
  const fake = recordPoint({domain: setPoint(inputs), outcomes: setPoint([])});
  const witness = recordPoint({abstract: contract, concrete: fake, H: setPoint(inputs.map((i) => recordPoint({first: i, second: i}))),
    G: setPoint(pairs.map((pair) => recordPoint({first: pair, second: pair})))});
  assert.equal((await uv.verify(op, {plan: complete(inputs), policy})).status, "incomplete");
  const verifiedOperation = await uv.verify(op, {plan: complete(inputs), policy, slots: [{name: "operation", origin: "witness", value: witness}]});
  assert.equal(verifiedOperation.status, "verified");
  await writeFile(join(root, "withdraw.mjs"), js + "\n// drift");
  assert.equal((await uv.verify(good, {plan: sample(inputs), policy})).status, "invalid");
});

test("artifact input identity binds portable quotation bytes", async (t) => {
  const {createUnvibe, nodeBuildDigest} = await import("@archeonis/unvibe-verification");
  const {encodePoint, pointsEqual, resolveModelDescriptor} = await import("@archeonis/unvibe-language");
  const root = await mkdtemp(join(tmpdir(), "unvibe-input-identity-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const code = "export const invoke = (input) => input;";
  await writeFile(join(root,"subject.ts"),code);
  await writeFile(join(root,"subject.mjs"),code);
  const build = {source:[{path:"subject.ts",digest:hash(code)}],output:[{path:"subject.mjs",digest:hash(code)}],targets:{invoke:"subject.mjs"}};
  const artifact = {locator:"subject.ts",revision:"fixture",contentDigest:nodeBuildDigest(build)};
  const adapter = {id:"quote-input",digest:"fixture",target:"invoke"};
  const policy = {digest:"quote-input",verifierId:"fixture",verifierDigest:"revision",requiredCoverage:"complete",allowScopedProof:true,acceptedArtifactAdapters:[adapter]} as const;
  let authorized: import("@archeonis/unvibe-language").Point[] = [];
  const calls: string[] = [];
  const runtime = createUnvibe({node:{mode:"trusted-local",builds:[{root,artifact,...build}],adapters:[{...adapter,
    arguments(input) { const wire = encodePoint(input); calls.push(wire); return [wire]; },
    observe(_input,outcome) { assert.equal(outcome.kind,"returned"); assert.equal(typeof outcome.value,"string"); return outcome.value; },
  }]},policies:[{policy,coverage:{id:"catalog",digest:"revision",analyze:()=>({inputs:authorized,outcomes:{kind:"deterministic"},justification:"Fixture explicitly authorizes one portable reference"})}}]});
  const loaded = await runtime.load({roots:[{id:"main.uv",text:`import "./refinement.uv"
    module M requires Refinement.* end requires
      type A=Int end type type B=Int end type
      type Output=String end type type Observations=Set(String) end type
    end module`}],resolver:{
    async byPath(_,path) { return {id:path.slice(2),text:await readFile(new URL(import.meta.resolve(`@archeonis/unvibe-language/stdlib/${path.slice(2)}`)),"utf8")}; },
    async byModule() { return []; },
  }});
  assert.equal(loaded.status,"loaded");
  const {model} = loaded;
  const ref = (name:string) => ({model:model.digest,symbol:{module:"M",name},arguments:[]});
  const a = resolveModelDescriptor(model,ref("A")).quote(), b = resolveModelDescriptor(model,ref("B")).quote();
  assert.equal(a.kind,"point"); assert.equal(b.kind,"point");
  assert.ok(pointsEqual(a.value,b.value));
  assert.notEqual(encodePoint(a.value),encodePoint(b.value));
  const refinement = runtime.refinement({id:"exact-input",abstract:{kind:"model",descriptor:ref("Output")},
    concrete:{kind:"artifact",descriptor:ref("Output"),artifact,adapter},claim:{model:model.digest,family:{module:"Refinement",name:"ActualIncluded"},
      arguments:[{kind:"quote",endpoint:"abstract"},{kind:"quote",endpoint:"concrete"},{kind:"evidence-point",slot:"actual"}]},
    evidenceSlots:[{name:"actual",origin:"observation",type:ref("Observations")}]});
  const scope = {carrier:setPoint([a.value])};
  const request = (input:typeof a.value) => ({policy,plan:{kind:"complete-finite",scope,inputs:[input]} as const});
  authorized = [a.value];
  const before = await runtime.snapshot(refinement,request(a.value));
  assert.notEqual((await runtime.snapshot(refinement,request(b.value))).definition,before.definition);
  assert.equal((await runtime.verify(refinement,request(b.value))).status,"invalid");
  assert.deepEqual(calls,[]);
  assert.equal((await runtime.verify(refinement,request(a.value))).status,"verified");
  assert.deepEqual(calls,[encodePoint(a.value)]);
  authorized = [b.value];
  assert.notEqual((await runtime.snapshot(refinement,request(a.value))).verifier,before.verifier);
  assert.equal((await runtime.verify(refinement,request(b.value))).status,"verified");
  assert.deepEqual(calls,[encodePoint(a.value),encodePoint(b.value)]);
  authorized = [a.value,b.value];
  const partial = await runtime.verify(refinement,request(a.value));
  assert.equal(partial.status,"incomplete");
  assert.deepEqual(partial.coverage?.missing.map(encodePoint),[encodePoint(b.value)]);
});
