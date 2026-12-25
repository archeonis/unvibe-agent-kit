import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdir, symlink, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { recipe, specification } from "./lean-counter-fixture.mjs";

const claim = "Induction.CounterSafe";
const trusted = "@archeonis/unvibe-builtins";

export async function auditInductionRouting(root,cli,toolchain) {
  await mkdir(join(root,"spec"),{recursive:true});
  const save = (path,value)=>writeFile(join(root,path),value);
  await save("spec/counter.uv",specification);
  await save("counter.mjs",`const state = Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state");
    export default function counter() {
      let count = 0n;
      return {[state]() { return count; },step() { count++; return count; }};
    }`);
  let selectedToolchain;
  if (toolchain) {
    await mkdir(join(root,"node_modules"),{recursive:true});
    selectedToolchain = join(root,"node_modules","selected-toolchain");
    await symlink(toolchain,selectedToolchain,"dir");
  }
  const config = plugins=>save("package.json",JSON.stringify({type:"module",unvibe:{plugins}}));
  const setup = artifact=>save("proof.mjs","export default "+JSON.stringify({toolchain:selectedToolchain,artifact})+";\n");
  function obligations(key,...args) {
    const child = spawnSync(process.execPath,[cli,"verify","--root",root,"--obligation",key,"--json",...args],
      {cwd:root,encoding:"utf8",timeout:120_000});
    assert.ifError(child.error);
    assert.ok(child.stdout.trim(),child.stderr);
    const report = JSON.parse(child.stdout);
    assert.ok(report.obligations,JSON.stringify(report));
    const checks = report.obligations.find(row=>row.key === key)?.checks;
    assert.ok(checks?.length,JSON.stringify(report));
    return checks;
  }

  const run = (...args)=>obligations(claim,...args)[0];
  await config([]);
  assert.equal(run().result.verdict,"inconclusive");
  await config([{package:trusted,setup:"proof.mjs"}]);
  await setup();
  const open = run().result;
  assert.equal(open.verdict,"inconclusive");
  assert.equal(open.detail.result.diagnostic,"proof-open");
  if (toolchain) {
    const draft = open.detail.result.proofDraft;
    assert.ok(draft,JSON.stringify(open));
    assert.match(draft.source,/UnvibeReference.Reachable Initial Next/u);
    const proof = createHash("sha256").update(JSON.stringify([recipe.base,recipe.preservation,recipe.initial,recipe.step])).digest("hex");
    const artifact = {identity:draft.identity,recipe,proof};
    await setup(artifact);
    const start = performance.now();
    const first = run().result;
    const runMs = Math.round(performance.now()-start);
    assert.equal(first.verdict,"passed",JSON.stringify(first));
    assert.equal(first.basis,"selected-specification");
    assert.equal(first.detail.query.scope.kind,"unbounded");
    assert.equal(first.detail.solverEvidence,undefined);
    assert.equal(first.detail.result.diagnostic,"proof-checked");
    assert.equal(first.detail.result.checkedProof.proof,proof);
    assert.doesNotMatch(JSON.stringify(first),/"(?:plugin|capability|engine)"/u);
    assert.deepEqual(first.detail.result.checkedProof.imports,["Lean.Elab.Tactic.Omega"]);
    const unchanged = run("--changed");
    assert.equal(unchanged.execution,"reused",JSON.stringify(unchanged));
    const text = spawnSync(process.execPath,[cli,"verify","--root",root,"--obligation",claim,"--changed"],
      {cwd:root,encoding:"utf8",timeout:120_000});
    assert.ifError(text.error);
    assert.equal(text.status,0,text.stderr);
    assert.match(text.stdout,/checked proof \(unbounded\)/u);
    assert.doesNotMatch(text.stdout,/\bLean\b/u);
    const replayStart = performance.now();
    const repeated = run().result;
    const replayMs = Math.round(performance.now()-replayStart);
    assert.deepEqual(repeated.detail.result.checkedProof,first.detail.result.checkedProof);
    await unlink(selectedToolchain);
    await symlink(join(root,"node_modules","missing-toolchain"),selectedToolchain,"dir");
    const unavailable = run("--changed");
    assert.equal(unavailable.execution,"ran",JSON.stringify(unavailable));
    assert.equal(unavailable.executionReason,"stale");
    assert.equal(unavailable.result.verdict,"inconclusive");
    assert.equal(unavailable.result.detail.result.diagnostic,"proof-open");
    assert.equal(unavailable.result.detail.result.checkedProof,undefined);
    await unlink(selectedToolchain);
    await symlink(toolchain,selectedToolchain,"dir");
    await save("spec/counter.uv",specification.replace("t=s+1","t=s-1"));
    const stale = run().result;
    assert.equal(stale.verdict,"invalid");
    assert.equal(stale.detail.result.diagnostic,"proof-stale");
    await save("spec/counter.uv",specification);
    const runtime = obligations("Induction.CounterRuntime","--seed","83143");
    assert.deepEqual(new Set(runtime.map(({key})=>key)),new Set(["pbt","mbt"]));
    for (const {result} of runtime) {
      assert.equal(result.verdict,"inconclusive",JSON.stringify(result));
      assert.equal(result.basis,"empirical",JSON.stringify(result));
      assert.equal(result.reason,"No counterexample in the observed sample");
      assert.ok(result.detail.attempts >= 4);
      assert.equal(result.detail.checkedProof,undefined);
    }
    return {checked:true,runMs,replayMs,proof,runtime:runtime.map(({key,result})=>({key,attempts:result.detail.attempts}))};
  }

  const untrusted = "@fixture/untrusted-proof";
  const path = "node_modules/"+untrusted+"/";
  await mkdir(join(root,path),{recursive:true});
  await save(path+"package.json",JSON.stringify({name:untrusted,version:"1.0.0",type:"module"}));
  await save(path+"unvibe-plugin.json",JSON.stringify({apiVersion:6,entry:"check.mjs",
    capabilities:[{kind:"model-check",id:"checked-induction",claims:["invariant"],scopes:["unbounded"]}]}));
  await save(path+"check.mjs",`export default {modelChecks:{"checked-induction":{
    engine:{name:"Untrusted",version:"1"},check(){return {status:"verified",diagnostic:"proof-checked",checkedProof:{scope:"unbounded"}};}
  }}};`);
  await config([untrusted]);
  const forged = run().result;
  assert.equal(forged.verdict,"invalid");
  assert.match(forged.reason,/not authorized/u);
  assert.equal(forged.detail.result.checkedProof,undefined);
  return {checked:false,foreclosedForgery:true};
}
