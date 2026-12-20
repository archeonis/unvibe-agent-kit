import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { AcquisitionResult, CoverageAuthority, NodeObservationAdapter, VerificationPolicy } from "@archeonis/unvibe-verification";
import { RecordPoint, recordPoint, setPoint } from "@archeonis/unvibe-language";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");

test("withdrawal-live, complete-coverage and provider-unavailable", async (t) => {
  const moduleUrl = new URL("../../dist/refinement/node-acquisition.js", import.meta.url);
  const actual = await import(moduleUrl.href) as typeof import("../../src/refinement/node-acquisition.ts");
  let calls = 0, dropReceipt = false;
  t.mock.module(moduleUrl, { exports: { ...actual, createNodeAcquisition(settings: Parameters<typeof actual.createNodeAcquisition>[0]) {
    const source = actual.createNodeAcquisition(settings);
    return { ...source, async acquire(request: Parameters<typeof source.acquire>[0]) {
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
  const { createUnvibe, nodeBuildDigest } = await import("@archeonis/unvibe-verification");
  const root = await mkdtemp(join(tmpdir(), "unvibe-withdrawal-"));
  t.after(() => rm(root, {recursive: true, force: true}));
  const ts = `export async function withdraw(balance: bigint, amount: bigint): Promise<bigint> { return balance-amount; }
export function mixed(balance: bigint, amount: bigint): bigint { if (amount === 2n) process.exit(1); return balance+amount; }
export function partitioned(balance: bigint, amount: bigint): bigint { return amount === 3n ? balance+amount : balance-amount; }
export function throws(): never { throw new RangeError("withdrawal rejected"); }`;
  const js = stripTypeScriptTypes(ts);
  await writeFile(join(root, "withdraw.ts"), ts); await writeFile(join(root, "withdraw.mjs"), js);
  const files = { source: [{path: "withdraw.ts", digest: hash(ts)}], output: [{path: "withdraw.mjs", digest: hash(js)}],
    targets: {withdraw: "withdraw.mjs", mixed: "withdraw.mjs", partitioned: "withdraw.mjs", throws: "withdraw.mjs"} };
  const artifact = { locator: "withdraw.ts", revision: "test", contentDigest: nodeBuildDigest(files) };
  const adapter: NodeObservationAdapter = {
    id: "withdrawal", digest: "withdrawal-fixture", arguments(input) {
      assert.ok(input instanceof RecordPoint);
      return [input.fields.balance, input.fields.amount];
    },
    observe(input, result) {
      assert.ok(input instanceof RecordPoint);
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
  const adapterRef = (target: string, a = adapter) => ({id: a.id, digest: a.digest, target});
  const policy: VerificationPolicy = {digest: "fixture-policy", verifierId: "fixture", verifierDigest: "evaluator", allowScopedProof: true,
    acceptedArtifactAdapters: [adapterRef("withdraw"), adapterRef("mixed"), adapterRef("partitioned"), adapterRef("throws"), adapterRef("withdraw", omit), adapterRef("withdraw", operationAdapter)], requiredCoverage: "complete"};
  const input = (amount: bigint) => recordPoint({balance: 8n, amount});
  const inputs = [input(1n), input(2n)];
  const scope = { carrier: setPoint(inputs), provenance: "fixture argument domain" };
  const completeness: CoverageAuthority = {id: "finite-fixture", digest: "independent-domain-and-determinism", analyze() {
    return { inputs, outcomes: {kind: "deterministic"}, justification: "Independent fixture domain {1,2}; withdrawal is deterministic on this domain" };
  }};
  const missingOutcome: CoverageAuthority = { ...completeness, digest: "independent-nondeterministic", analyze: () => ({ inputs,
    outcomes: { kind: "enumerated", entries: [
      {input: inputs[0], outcomes: [recordPoint({...inputs[0].fields, result: 7n}), recordPoint({...inputs[0].fields, result: 9n})]},
      {input: inputs[1], outcomes: [recordPoint({...inputs[1].fields, result: 6n})]},
    ]}, justification: "Second outcome must be observed" })};
  const none = { ...policy, digest: "no-authority" }, nondeterministic = {...policy, digest: "enumerated"};
  const uv = createUnvibe({node: {mode: "trusted-local", builds: [{root, artifact, ...files}], adapters: [adapter, omit, operationAdapter]},
    policies: [{policy, coverage: completeness}, {policy: none}, {policy: nondeterministic, coverage: missingOutcome}] });
  const model = await uv.load({ roots: [{ id: "main.uv", text: `import "./refinement.uv" import "./operation.uv"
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
end module` }], resolver: {
    async byPath(_, path) { return {id: path.slice(2), text: await readFile(new URL(import.meta.resolve(`@archeonis/unvibe-language/stdlib/${path.slice(2)}`)), "utf8")}; },
    async byModule() { return []; },
  } });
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
  const empirical = await uv.verify(good, {plan: sample(inputs), policy});
  assert.equal(empirical.status, "not-falsified");
  assert.equal(empirical.evidence.receipts.length, 2);
  assert.equal((await uv.verify(good, {plan: sample([]), policy})).status, "incomplete");
  const wrong = await uv.verify(mixed, {plan: sample([...inputs].reverse()), policy});
  assert.equal(wrong.status, "refuted");
  assert.deepEqual(wrong.counterexample, recordPoint({...inputs[0].fields, result: 9n}));
  assert.equal(wrong.coverage.missing.length, 1);
  assert.equal(wrong.coverage.attempted.length, 2);
  assert.equal((await uv.verify(mixed, {plan: sample([inputs[1]]), policy})).status, "execution-fault");
  assert.equal((await uv.verify(throws, {plan: sample(inputs), policy})).status, "refuted");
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
  const partitioned = register("partitioned");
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
