import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { CoverageBasis, VerificationPlan, VerificationPolicy } from "@archeonis/unvibe-verification";
import { decodePoint, setPoint } from "@archeonis/unvibe-language";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");

test("refinement-evidence-drift, stale-evidence and mid-run-drift", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-refinement-evidence-"));
  t.after(() => rm(root, {recursive: true, force: true}));
  const fs = await import("node:fs/promises");
  let transientFile: "affected.ts" | "affected.mjs" | undefined;
  let unifiedChangedReads:readonly number[]|undefined;
  const pinnedReads: ("pinned" | "changed")[] = [];
  t.mock.module("node:fs/promises", {exports:{...fs,async readFile(path: Parameters<typeof fs.readFile>[0], ...options: unknown[]) {
    if (transientFile && path === join(root,transientFile) && /node-acquisition\.js/u.test(new Error().stack ?? "")) {
      // Inject either side of the fingerprint/acquisition disagreement.
      const changed = unifiedChangedReads?.includes(pinnedReads.length);
      pinnedReads.push(changed ? "changed" : "pinned");
      if (changed) return Buffer.from("// transient pinned file drift");
    }
    return Reflect.apply(fs.readFile,fs,[path,...options]);
  }}});
  const {createUnvibe,nodeBuildDigest,pinnedArtifact,buildVerificationPlan,executeVerificationPlan,readVerificationState,refinement:bindRefinement,source:selectSource,specification} = await import("@archeonis/unvibe-verification");
  const scope = { carrier: setPoint([1n, 2n]), provenance: "scope one" };
  const required = [1n, 2n] as const;
  const ordinaryPlan = {kind: "complete-finite", inputs: required, scope} as const;
  const js = `export function invoke(x) { return x; }`;
  const source = `export function invoke(x: bigint): bigint { return x; }`;
  for (const id of ["affected", "independent"]) {
    await writeFile(join(root, `${id}.mjs`), js);
    await writeFile(join(root, `${id}.ts`), source);
    await writeFile(join(root, `${id}.evidence.mjs`), "// pinned verification input");
  }
  let plan: VerificationPlan = ordinaryPlan, endpoint = "Abstract";
  let adapterRevision = "one", verifierRevision = "one", policyRevision = "one", assumptions = ["fixture"], coverageRevision = "one", authorityNote = "finite catalog";
  let revision = "build one", mutateDuringObservation = false, observedBias = 0n;
  let unrepresentableRaw: bigint | undefined;
  let transientCoverage: readonly number[] = [];
  let scopeMutation: "try" | "throw-on-verify" | undefined;
  let mutateCoverageIdentity = false;
  const scopeMutationResults: boolean[] = [];
  let coverageInvocations = 0;
  const coverageCalls: ("A" | "B")[] = [];
  const modelText=`import "./refinement.uv"
module Fixture requires Refinement.* end requires
  type Abstract = Int end type type Alternative = Int end type type Concrete = Int end type type Observations = Set(Int) end type
end module`;
  let unifiedObservations=0;
  const create = async (id: string) => {
    const changing = id === "affected";
    let authorityReceiver: object | undefined;
    const inventory = {source: [{path:`${id}.ts`,digest:hash(source)}], output: [{path:`${id}.mjs`,digest:hash(js)}], targets: {invoke:`${id}.mjs`}};
    const artifact = {locator: `${id}.ts`, revision: changing ? revision : "fixed", contentDigest: nodeBuildDigest(inventory)};
    const adapter = {id, digest: changing ? adapterRevision : "fixed", target: "invoke"};
    const policy: VerificationPolicy = {digest: changing ? policyRevision : "fixed", verifierId: "fixture", verifierDigest: changing ? verifierRevision : "fixed",
      acceptedArtifactAdapters: [adapter], requiredCoverage: "complete", allowScopedProof: true};
    const runtime = createUnvibe({node: {mode: "trusted-local", builds: [{root, artifact, ...inventory}], adapters: [{ ...adapter,
      arguments: (input) => { if (changing) unifiedObservations++; return [changing ? unrepresentableRaw ?? input : input]; }, observe(_input, outcome) {
        if (changing && unrepresentableRaw !== undefined) throw new TypeError("Fixture declines the raw result");
        if (changing && mutateCoverageIdentity && authorityReceiver) {
          Reflect.set(authorityReceiver,"id","unfingerprinted-authority");
          Reflect.set(authorityReceiver,"digest","unfingerprinted-digest");
        }
        if (changing && mutateDuringObservation) writeFileSync(join(root, `${id}.ts`), `${source}\n// mid-run drift`);
        assert.equal(outcome.kind, "returned"); assert.equal(typeof outcome.value, "bigint"); return outcome.value + (changing ? observedBias : 0n);
      } }]}, policies: [{policy, assumptions: changing ? assumptions : ["fixed"], coverage: {
        id, digest: changing ? coverageRevision : "fixed", analyze(_refinement, suppliedScope): CoverageBasis {
          if (changing && mutateCoverageIdentity) {
            authorityReceiver = this;
            Reflect.set(this,"id",id);
            Reflect.set(this,"digest",coverageRevision);
          }
          if (changing && scopeMutation) {
            if (scopeMutation === "try") {
              assert.ok(suppliedScope.quoteCatalogs?.[0]);
              scopeMutationResults.push(Reflect.set(suppliedScope,"carrier",scope.carrier),
                Reflect.set(suppliedScope.quoteCatalogs,0,{universe:1n,codes:setPoint([])}),
                Reflect.set(suppliedScope.quoteCatalogs[0],"universe",1n));
            }
            else if (++coverageInvocations === 2) Object.assign(suppliedScope,{carrier:scope.carrier});
          }
          const narrow = changing && transientCoverage.includes(coverageCalls.length);
          if (changing && transientCoverage.length) coverageCalls.push(narrow ? "B" : "A");
          return {inputs:narrow ? required.slice(0,1) : required,outcomes:{kind:"deterministic"},justification:changing ? authorityNote : "fixed"};
        },
      }}]});
    const loaded = await runtime.load({projectRoot:root,specification:`${id}.uv`});
    assert.equal(loaded.status, "loaded");
    const ref = (name: string) => ({model: loaded.model.digest, symbol: {module:"Fixture",name}, arguments:[]});
    const refinement = runtime.refinement({id, abstract:{kind:"model",descriptor:ref(changing ? endpoint : "Abstract")}, concrete:{kind:"artifact",descriptor:ref("Concrete"),artifact,adapter},
      claim:{model:loaded.model.digest, family:{module:"Refinement",name:"ActualIncluded"}, arguments:[{kind:"quote",endpoint:"abstract"},{kind:"quote",endpoint:"concrete"},{kind:"evidence-point",slot:"actual"}]},
      evidenceSlots:[{name:"actual",type:ref("Observations"),origin:"observation"}]});
    return {runtime, refinement, request: {policy, plan: changing ? plan : ordinaryPlan}};
  };
  await fs.mkdir(join(root,"refinements"));
  await writeFile(join(root,"refinements/main.refinement.ts"),"export default {};");
  for (const id of ["affected","independent"]) await writeFile(join(root,`${id}.uv`),modelText);
  for(const name of ["refinement.uv","collection.uv","relation.uv"]) {
    await writeFile(join(root,name),await readFile(new URL(import.meta.resolve(`@archeonis/unvibe-language/stdlib/${name}`))));
  }
  const unified=()=>buildVerificationPlan({projectRoot:root,loadBindings:async()=>{
    return Object.fromEntries(await Promise.all(["affected","independent"].map(async(id)=>{
      const {runtime,refinement,request}=await create(id);
      return [id,bindRefinement(specification(`../${id}.uv`).claim("Refinement.ActualIncluded"),selectSource(`../${id}.ts`,{kind:"pinned",export:"invoke"}),
        {verifiers:{run:pinnedArtifact({runtime,registration:refinement,request,inputs:[`${id}.evidence.mjs`]})}})];
    })));
  }});
  const initial=await executeVerificationPlan({plan:unified});
  assert.deepEqual(initial.map(({result})=>result?.verdict),["passed","passed"]);
  const [checkId]=initial.map(({id})=>id);
  const execute=()=>executeVerificationPlan({plan:unified,checkIds:[checkId]});
  const firstEvidence=initial[0].result?.detail as {evidence:{digest:string;observations:{concrete:string;receipt:string}[]}};
  assert.match(firstEvidence.evidence.digest,/^unvibe-verification-v2:/);
  assert.equal(decodePoint(firstEvidence.evidence.observations[0].concrete),1n);
  assert.match(firstEvidence.evidence.observations[0].receipt,/^unvibe-node-receipt-v1:/);
  const unifiedLock=join(root,"unvibe-verification.lock.json"), unifiedBefore=await readFile(unifiedLock);
  const stale=async(change:()=>void|Promise<void>,restore:()=>void|Promise<void>)=>{
    await change();
    try {
      const [affected,independent]=await readVerificationState(await unified());
      assert.equal(affected.freshness,"stale"); assert.deepEqual(independent,initial[1]);
      assert.deepEqual(await readFile(unifiedLock),unifiedBefore);
    } finally {await restore();}
  };
  for(const [file,text] of [["affected.uv",modelText],["affected.ts",source],["affected.mjs",js],["affected.evidence.mjs","// pinned verification input"]]) {
    await stale(()=>writeFile(join(root,file),`${text}\n// changed`),()=>writeFile(join(root,file),text));
  }
  for(const [change,restore] of [
    [()=>{endpoint="Alternative";},()=>{endpoint="Abstract";}], [()=>{revision="two";},()=>{revision="build one";}],
    [()=>{adapterRevision="two";},()=>{adapterRevision="one";}], [()=>{verifierRevision="two";},()=>{verifierRevision="one";}],
    [()=>{policyRevision="two";},()=>{policyRevision="one";}], [()=>{assumptions=["other premise"];},()=>{assumptions=["fixture"];}],
    [()=>{coverageRevision="two";},()=>{coverageRevision="one";}], [()=>{authorityNote="different basis";},()=>{authorityNote="finite catalog";}],
    [()=>{plan={...ordinaryPlan,inputs:[1n]};},()=>{plan=ordinaryPlan;}], [()=>{plan={...ordinaryPlan,scope:{...scope,provenance:"scope two"}};},()=>{plan=ordinaryPlan;}],
  ] as const) await stale(change,restore);
  try {
    for (const index of [1,2,3,4]) {
      transientCoverage=[index]; coverageCalls.length=0; unifiedObservations=0;
      await assert.rejects(executeVerificationPlan({plan:unified}),/changed during verification/);
      assert.equal(coverageCalls[index],"B");
      assert.equal(unifiedObservations,index < 3 ? 0 : 2);
      assert.deepEqual(await readFile(unifiedLock),unifiedBefore);
    }
  } finally { transientCoverage=[]; }
  try {
    for (const file of ["affected.ts","affected.mjs"] as const) for (const acquisition of [false,true]) {
      transientFile=file; unifiedChangedReads=acquisition ? [3] : [0]; pinnedReads.length=0; unifiedObservations=0;
      await assert.rejects(executeVerificationPlan({plan:unified}),/changed during verification/);
      assert.equal(pinnedReads[acquisition ? 3 : 0],"changed");
      assert.equal(unifiedObservations,0);
      assert.deepEqual(await readFile(unifiedLock),unifiedBefore);
    }
  } finally { transientFile=undefined; unifiedChangedReads=undefined; }
  const outsideScope = {...scope,carrier:setPoint([0n]),quoteCatalogs:[{universe:0n,codes:setPoint([])}]};
  plan = {...ordinaryPlan,scope:outsideScope};
  const outsider = await create("affected");
  assert.equal((await outsider.runtime.verify(outsider.refinement,outsider.request)).status,"invalid");
  try {
    scopeMutation = "try";
    const result = await outsider.runtime.verify(outsider.refinement,outsider.request);
    assert.equal(result.status,"invalid","the coverage callback must not widen the carrier used for authorization");
    assert.ok("reason" in result && /outside the declared carrier/.test(result.reason));
    assert.deepEqual(scopeMutationResults,[false,false,false,false,false,false]);
    assert.deepEqual(outsideScope.carrier.items,[0n]);
    assert.equal(outsideScope.quoteCatalogs[0].universe,0n);
    scopeMutation = "throw-on-verify";
    await assert.rejects(execute(),/changed during verification/);
    assert.deepEqual(await readFile(unifiedLock),unifiedBefore);
  } finally { scopeMutation = undefined; plan = ordinaryPlan; }
  const ordinary = await create("affected");
  const baseline = await ordinary.runtime.verify(ordinary.refinement,ordinary.request);
  assert.equal(baseline.status,"verified");
  mutateCoverageIdentity = true;
  try {
    const result = await ordinary.runtime.verify(ordinary.refinement,ordinary.request);
    assert.equal(result.status,"verified");
    assert.deepEqual(result.evidence.dependencies,baseline.evidence.dependencies);
    assert.equal(result.coverage.completenessEvidence,baseline.coverage.completenessEvidence);
    assert.deepEqual(await execute(),[initial[0],{...initial[1],freshness:"stale"}]);
  } finally { mutateCoverageIdentity = false; }
  mutateDuringObservation = true;
  const beforeDrift=await readFile(unifiedLock);
  await assert.rejects(execute(),/changed during verification/);
  mutateDuringObservation = false;
  await writeFile(join(root,"affected.ts"),source);
  assert.deepEqual(await readFile(unifiedLock),beforeDrift);
  observedBias = 1n;
  const [changed]=await execute();
  assert.equal(changed.freshness,"current");
  assert.notDeepEqual(changed.result?.detail,initial[0].result?.detail);
  observedBias = 0n;
  plan = {kind:"sample",inputs:required,scope};
  const [empirical,independent]=await execute();
  assert.equal(empirical.result?.verdict,"inconclusive"); assert.equal(empirical.result?.basis,"empirical");
  assert.deepEqual(independent,{...initial[1],freshness:"stale"});
  assert.deepEqual((await readVerificationState(await unified()))[1],initial[1]);
  const recordUnrepresentable=async(value:bigint)=>{
    unrepresentableRaw=value;
    const [affected]=await execute();
    assert.equal(affected.result?.verdict,"execution-fault");
    const {evidence}=affected.result!.detail as {evidence:{digest:string;observations:{targetOutcome:string;rawDigest:string}[]}};
    assert.equal(evidence.observations[0].targetOutcome,"returned");
    assert.match(evidence.observations[0].rawDigest,/^[0-9a-f]{64}$/);
    return evidence;
  };
  const firstFault=await recordUnrepresentable(9n),secondFault=await recordUnrepresentable(10n);
  assert.notEqual(firstFault.observations[0].rawDigest,secondFault.observations[0].rawDigest);
  assert.notEqual(firstFault.digest,secondFault.digest);
});
