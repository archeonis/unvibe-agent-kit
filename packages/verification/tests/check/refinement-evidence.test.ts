import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { ArtifactClaimBinding, CoverageBasis, VerificationPlan, VerificationPolicy } from "@archeonis/unvibe-verification";
import { decodePoint, setPoint } from "@archeonis/unvibe-language";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const resolver = {
  async byPath(_: string, path: string) { return {id: path.slice(2), text: await readFile(new URL(import.meta.resolve(`@archeonis/unvibe-language/stdlib/${path.slice(2)}`)), "utf8")}; },
  async byModule() { return []; },
};

test("refinement-evidence-drift, stale-evidence and mid-run-drift", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-refinement-evidence-"));
  t.after(() => rm(root, {recursive: true, force: true}));
  const fs = await import("node:fs/promises");
  let transientFile: "affected.ts" | "affected.mjs" | undefined;
  let driftWhen: "acquisition" | "fingerprint" = "acquisition";
  let unifiedChangedReads:readonly number[]|undefined;
  const pinnedReads: ("pinned" | "changed")[] = [];
  t.mock.module("node:fs/promises", {exports:{...fs,async readFile(path: Parameters<typeof fs.readFile>[0], ...options: unknown[]) {
    if (transientFile && path === join(root,transientFile) && (!unifiedChangedReads || /node-acquisition\.js/u.test(new Error().stack ?? ""))) {
      // Inject either side of the fingerprint/acquisition disagreement.
      const acquisition = pinnedReads.length === 2;
      const changed = unifiedChangedReads ? unifiedChangedReads.includes(pinnedReads.length) : driftWhen === "acquisition" ? acquisition : !acquisition;
      pinnedReads.push(changed ? "changed" : "pinned");
      if (changed) return Buffer.from("// transient pinned file drift");
    }
    return Reflect.apply(fs.readFile,fs,[path,...options]);
  }}});
  const {createObligationWorkflow,createUnvibe,formatObligationStatus,nodeBuildDigest,pinnedArtifact,buildVerificationPlan,executeVerificationPlan,refinement:bindRefinement,source:selectSource,specification} = await import("@archeonis/unvibe-verification");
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
  let plan: VerificationPlan = ordinaryPlan, sourceChange = "", endpoint = "Abstract";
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
  const create = async (id: string, disk=false) => {
    const changing = id === "affected";
    let authorityReceiver: object | undefined;
    const inventory = {source: [{path:`${id}.ts`,digest:hash(source)}], output: [{path:`${id}.mjs`,digest:hash(js)}], targets: {invoke:`${id}.mjs`}};
    const artifact = {locator: `${id}.ts`, revision: changing ? revision : "fixed", contentDigest: nodeBuildDigest(inventory)};
    const adapter = {id, digest: changing ? adapterRevision : "fixed", target: "invoke"};
    const policy: VerificationPolicy = {digest: changing ? policyRevision : "fixed", verifierId: "fixture", verifierDigest: changing ? verifierRevision : "fixed",
      acceptedArtifactAdapters: [adapter], requiredCoverage: "complete", allowScopedProof: true};
    const runtime = createUnvibe({node: {mode: "trusted-local", builds: [{root, artifact, ...inventory}], adapters: [{ ...adapter,
      arguments: (input) => { if (disk) unifiedObservations++; return [changing ? unrepresentableRaw ?? input : input]; }, observe(_input, outcome) {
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
    const loaded = await runtime.load(disk ? {projectRoot:root,specification:"model.uv"} :
      { roots: [{ id: "model.uv", text: `${modelText} ${changing ? sourceChange : ""}`}], resolver });
    assert.equal(loaded.status, "loaded");
    const ref = (name: string) => ({model: loaded.model.digest, symbol: {module:"Fixture",name}, arguments:[]});
    const refinement = runtime.refinement({id, abstract:{kind:"model",descriptor:ref(changing ? endpoint : "Abstract")}, concrete:{kind:"artifact",descriptor:ref("Concrete"),artifact,adapter},
      claim:{model:loaded.model.digest, family:{module:"Refinement",name:"ActualIncluded"}, arguments:[{kind:"quote",endpoint:"abstract"},{kind:"quote",endpoint:"concrete"},{kind:"evidence-point",slot:"actual"}]},
      evidenceSlots:[{name:"actual",type:ref("Observations"),origin:"observation"}]});
    return {runtime, refinement, request: {policy, plan: changing ? plan : ordinaryPlan}};
  };
  const artifact = (id: string): ArtifactClaimBinding => () => create(id);
  const workflow = createObligationWorkflow({projectRoot:root, relations:[{id:"checks",relation:"Example artifact refinements",obligations:[
    ...["affected","independent"].map((id) => ({id,kind:"artifact" as const,statement:`Verify ${id}`, bindings:[{id:"run",files:[`${id}.evidence.mjs`],artifact:artifact(id)}]})),
  ]}]});
  const reviews = ["affected","independent"].map((obligationId)=>({relationId:"checks",obligationId,bindingId:"run"}));
  const lock = join(root, "proof-obligations.lock");
  const verifyCurrent = async () => {
    await workflow.evaluate(); await workflow.review(reviews);
    const status = await workflow.status();
    assert.deepEqual(status.obligations.map((obligation) => obligation.assessment), ["verified-artifact","verified-artifact"]);
    assert.match(formatObligationStatus(status), /2 scoped artifact verifications/);
    return status;
  };
  const initial = await verifyCurrent();
  const evidence = initial.obligations[0].bindings[0].artifact!;
  assert.match(evidence.digest!, /^unvibe-verification-v2:/);
  assert.equal(evidence.observations?.length, 2);
  assert.equal(decodePoint(evidence.observations![0].concrete!), 1n);
  assert.match(evidence.observations![0].receipt!, /^unvibe-node-receipt-v1:/);
  const before = await readFile(lock, "utf8");
  await verifyCurrent();
  assert.equal(await readFile(lock, "utf8"), before);
  async function drift(mutator: () => void | Promise<void>, restore: () => void | Promise<void>, field: string) {
    await mutator();
    try {
      const {obligations:[affected, independent]} = await workflow.status();
      assert.equal(affected.assessment,"unknown");
      assert.ok(affected.bindings[0].evaluationDrift.includes(field), affected.bindings[0].evaluationDrift.join(","));
      assert.ok(affected.bindings[0].reviewDrift.includes(field));
      assert.equal(independent.assessment,"verified-artifact");
    } finally { await restore(); }
  }
  await drift(() => {sourceChange="// model change";}, () => {sourceChange="";}, "reference");
  await drift(() => {endpoint="Alternative";}, () => {endpoint="Abstract";}, "definition");
  await drift(() => writeFile(join(root,"affected.ts"), `${source}\n// changed`), () => writeFile(join(root,"affected.ts"),source), "subject");
  await drift(() => writeFile(join(root,"affected.mjs"), `${js}\n// changed`), () => writeFile(join(root,"affected.mjs"),js), "subject");
  await drift(() => {revision="different";}, () => {revision="build one";}, "subject");
  await drift(() => {adapterRevision="two";}, () => {adapterRevision="one";}, "verifier");
  await drift(() => {verifierRevision="two";}, () => {verifierRevision="one";}, "verifier");
  await drift(() => {policyRevision="two";}, () => {policyRevision="one";}, "verifier");
  await drift(() => {plan={...ordinaryPlan, inputs:[1n]};}, () => {plan=ordinaryPlan;}, "definition");
  await drift(() => {plan={...ordinaryPlan, scope:{...scope,provenance:"scope two"}};}, () => {plan=ordinaryPlan;}, "verifier");
  await drift(() => {assumptions=["other premise"];}, () => {assumptions=["fixture"];}, "verifier");
  await drift(() => {coverageRevision="two";}, () => {coverageRevision="one";}, "verifier");
  await drift(() => {authorityNote="different basis";}, () => {authorityNote="finite catalog";}, "verifier");
  await drift(() => writeFile(join(root,"affected.evidence.mjs"), "// changed verifier"), () => writeFile(join(root,"affected.evidence.mjs"), "// pinned verification input"), "verifier");
  plan = {...ordinaryPlan,inputs:[1n]};
  const stable = await create("affected");
  assert.equal((await stable.runtime.verify(stable.refinement,stable.request)).status,"incomplete");
  try {
    transientCoverage = [0];
    const drift = await stable.runtime.verify(stable.refinement,stable.request);
    assert.equal(drift.status,"invalid");
    assert.ok("code" in drift && drift.code === "input-drift");
    assert.equal(drift.evidence,undefined);
    assert.deepEqual(coverageCalls,["B","A"]);
    for (const changedCalls of [[1], [1,2], [2]]) {
      coverageCalls.length = 0;
      transientCoverage = changedCalls;
      await assert.rejects(() => workflow.evaluate(), /Tracked inputs changed during evaluation; lock not updated/,
        `coverage authority changed on calls ${changedCalls.join(", ")}`);
      assert.equal(coverageCalls[0],"A");
      assert.ok(coverageCalls.includes("B"));
      assert.equal(await readFile(lock,"utf8"),before);
    }
  } finally { transientCoverage = []; plan = ordinaryPlan; }
  try {
    for (const file of ["affected.ts","affected.mjs"] as const) {
      pinnedReads.length = 0;
      transientFile = file;
      await assert.rejects(() => workflow.evaluate(), /Tracked inputs changed during evaluation; lock not updated/,file);
      assert.deepEqual(pinnedReads,["pinned","pinned","changed","pinned"]);
      assert.equal(await readFile(lock,"utf8"),before);
      driftWhen = "fingerprint";
      pinnedReads.length = 0;
      await assert.rejects(() => workflow.evaluate(), /Tracked inputs changed during evaluation; lock not updated/,file);
      assert.deepEqual(pinnedReads,["changed","changed"],"verification must stop before acquisition");
      assert.equal(await readFile(lock,"utf8"),before);
      driftWhen = "acquisition";
    }
  } finally { transientFile = undefined; }
  await fs.mkdir(join(root,"refinements"));
  await writeFile(join(root,"refinements/main.refinement.ts"),"export default {};");
  await writeFile(join(root,"model.uv"),modelText);
  for(const name of ["refinement.uv","collection.uv","relation.uv"]) {
    await writeFile(join(root,name),await readFile(new URL(import.meta.resolve(`@archeonis/unvibe-language/stdlib/${name}`))));
  }
  const unified=()=>buildVerificationPlan({projectRoot:root,loadBindings:async()=>{
    const {runtime,refinement,request}=await create("affected",true);
    return {pinned:bindRefinement(specification("../model.uv").claim("Refinement.ActualIncluded"),selectSource("../affected.ts",{kind:"pinned",export:"invoke"}),
      {verifiers:{run:pinnedArtifact({runtime,registration:refinement,request})}})};
  }});
  assert.equal((await executeVerificationPlan({plan:unified}))[0].result?.verdict,"passed");
  const unifiedLock=join(root,"unvibe-verification.lock.json"), unifiedBefore=await readFile(unifiedLock);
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
    await assert.rejects(() => workflow.evaluate(), /Tracked inputs changed during evaluation; lock not updated/);
    assert.equal(await readFile(lock,"utf8"),before);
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
    await workflow.evaluate();
    assert.equal(await readFile(lock,"utf8"),before);
  } finally { mutateCoverageIdentity = false; }
  mutateDuringObservation = true;
  await assert.rejects(() => workflow.evaluate(), /Tracked inputs changed during evaluation/);
  mutateDuringObservation = false;
  await writeFile(join(root,"affected.ts"),source);
  assert.equal(await readFile(lock, "utf8"), before);
  observedBias = 1n;
  await workflow.evaluate();
  const changedEvidence = (await workflow.status()).obligations[0];
  assert.equal(changedEvidence.assessment, "unknown");
  assert.deepEqual(changedEvidence.bindings[0].reviewDrift, ["evidence"]);
  assert.deepEqual(changedEvidence.bindings[0].evaluationDrift, []);
  observedBias = 0n;
  plan = {kind:"sample",inputs:required,scope};
  await workflow.evaluate(); await workflow.review(reviews);
  const empirical = await workflow.status();
  assert.equal(empirical.obligations[0].assessment,"unknown");
  assert.match(formatObligationStatus(empirical), /not-falsified/);
  assert.equal(empirical.obligations[1].assessment,"verified-artifact");
  const recordUnrepresentable = async (value: bigint) => {
    unrepresentableRaw = value;
    await workflow.evaluate();
    const affected = (await workflow.status()).obligations[0];
    assert.equal(affected.assessment,"unknown");
    const artifact = affected.bindings[0].artifact!;
    assert.equal(artifact.status,"execution-fault");
    assert.equal(artifact.observations?.[0].targetOutcome,"returned");
    assert.match(artifact.observations?.[0].rawDigest ?? "",/^[0-9a-f]{64}$/);
    return artifact;
  };
  const firstFault = await recordUnrepresentable(9n), secondFault = await recordUnrepresentable(10n);
  assert.notEqual(firstFault.observations?.[0].rawDigest,secondFault.observations?.[0].rawDigest);
  assert.notEqual(firstFault.digest,secondFault.digest);
  await writeFile(lock, before.replace("unvibe-relation-lock-v3","unvibe-relation-lock-v2"));
  await assert.rejects(() => workflow.status(), /Unsupported obligation lock format/);
});
