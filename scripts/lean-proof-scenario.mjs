import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadModel } from "@archeonis/unvibe-language";
import { attachRecipe, auditedAxioms, inductionChecker } from "../plugins/builtin/lean/check.mjs";
import { generateStatement } from "../plugins/builtin/lean/translate.mjs";

const id = name=>JSON.stringify(["Induction",name]);
import { recipe, specification } from "./lean-counter-fixture.mjs";

export async function proofInput(root,source) {
  const specification = "spec/counter.uv";
  await mkdir(join(root,"spec"),{recursive:true});
  await writeFile(join(root,specification),source);
  const loaded = await loadModel({projectRoot:root,specification});
  assert.equal(loaded.status,"loaded",JSON.stringify(loaded.diagnostics));
  const {model} = loaded;
  const {files,symbols,references,lexicalReferences} = model.specification;
  return {model:{digest:model.digest,semanticRevision:model.semanticRevision,
    declarations:files.flatMap(({ast})=>ast.modules.flatMap(module=>module.declarations)),
    bindings:symbols.filter(row=>row.kind === "binding"),references,lexicalReferences},
  scope:{kind:"unbounded"},claim:{kind:"behavior",
    system:{kind:"symbolic",state:id("State"),initial:id("Init"),next:id("Advance")},
    property:{kind:"invariant",predicate:id("Nonnegative")}}};
}

export async function auditProofRecipe(root) {
  const request = await proofInput(root,specification);
  const statement = await generateStatement(request);
  assert.deepEqual(await generateStatement(request),statement);
  assert.match(statement.source,/Initial \(state : Int\).*state : Int\) = 0/u);
  assert.match(statement.source,/Next \(state after : Int\).*after : Int\) = \(state \+ 1\)/u);
  assert.match(statement.source,/∀ state, UnvibeReference.Reachable Initial Next state → Invariant state/u);
  assert.match(statement.source,/checkedCorrespondence/u);
  const changed = await generateStatement(await proofInput(root,specification.replace("t=s+1","t=s-1")));
  assert.notEqual(changed.statement,statement.statement);
  assert.notEqual(changed.model,statement.model);
  await assert.rejects(generateStatement({...request,scope:{kind:"finite",carrier:{values:[],provenance:"test"}}}),/unbounded/u);
  await assert.rejects(generateStatement(await proofInput(root,specification.replace("t=s+1","t=s*s"))),/integer variables/u);
  const forged = "'checkedInvariant' depends on axioms: [sorryAx]\n";
  const allowed = "'checkedCorrespondence' depends on axioms: [propext]\n"+
    "'checkedInitialWitness' does not depend on any axioms\n'checkedStepWitness' does not depend on any axioms\n";
  assert.equal(auditedAxioms(forged+allowed),undefined);
  assert.equal(auditedAxioms(forged.replace("sorryAx","custom.axiom")+allowed),undefined);
  assert.deepEqual(auditedAxioms(forged.replace("sorryAx","propext")+allowed).checkedInvariant,["propext"]);
  assert.throws(()=>attachRecipe({}, {...recipe,base:"sorryAx"}),/Invalid proof recipe/u);
  assert.throws(()=>attachRecipe({}, {...recipe,step:new Array(2)}),/proof data/u);
  let reads = 0;
  assert.throws(()=>attachRecipe({}, {...recipe,get preservation() { reads++; return "omega"; }}),/proof data/u);
  assert.equal(reads,0);
  const mutable = {...recipe,step:["0","1"]};
  const frozen = attachRecipe({},mutable);
  mutable.step[1] = "-1";
  assert.deepEqual(frozen.recipe.step,["0","1"]);
  assert.equal((await inductionChecker().check(request)).status,"inconclusive");
  return request;
}

export async function auditNativeInduction(root,toolchain) {
  const request = await proofInput(root,specification);
  const checker = inductionChecker({toolchain});
  const started = performance.now();
  const draft = await checker.check(request);
  assert.equal(draft.diagnostic,"proof-open",JSON.stringify(draft));
  assert.ok(draft.proofDraft,JSON.stringify(draft));
  const artifact = attachRecipe(draft.proofDraft.identity,recipe);
  const check = method=>inductionChecker({toolchain,artifact:method});
  const saved = check(artifact);
  const checked = await saved.check(request);
  assert.equal(checked.status,"verified",JSON.stringify(checked));
  assert.equal(checked.checkedProof.scope,"unbounded");
  assert.ok(checked.checkedProof.usedAxioms.checkedCorrespondence);
  assert.deepEqual(checked.checkedProof.witnesses,{initial:"0",step:["0","1"]});
  const checkedMs = Math.round(performance.now()-started);
  const changed = await proofInput(root,specification.replace("t=s+1","t=s-1"));
  assert.equal((await saved.check(changed)).diagnostic,"proof-stale");
  const changedDraft = await checker.check(changed);
  const failing = attachRecipe(changedDraft.proofDraft.identity,{...recipe,step:["0","-1"]});
  const open = await check(failing).check(changed);
  assert.equal(open.status,"inconclusive",JSON.stringify(open));
  assert.match(open.reason,/did not close/u);
  assert.equal((await check({...artifact,recipe:{...recipe,preservation:"sorry"}}).check(request)).diagnostic,"proof-invalid");
  assert.equal((await check({...artifact,identity:{...artifact.identity,axioms:["sorryAx"]}}).check(request)).diagnostic,"proof-stale");
  return {checkedMs,artifact};
}
