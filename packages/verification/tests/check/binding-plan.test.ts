import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildVerificationPlan, defineRefinements, refinement, specification, source, specificationObligation } from "@archeonis/unvibe-verification";

const files = ["refinements/a.refinement.ts", "refinements/b.refinement.mts"];
async function fixture(t: Parameters<Parameters<typeof test>[1]>[0]) {
  const root = await mkdtemp(join(tmpdir(), "unvibe-binding-plan-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"refinements"));
  for (const file of files) await writeFile(join(root,file), "export default {};");
  await writeFile(join(root,"claims.uv"), `module Check
    type Inc(n:Int): point Int = n+1 end type
    type Always = true end type
  end module`);
  await writeFile(join(root,"subject.ts"), `export interface Input { n: bigint }
    export function increment(n: bigint) { return n+1n; }
    export type { Input as InputAlias };`);
  await writeFile(join(root,"legacy.test.ts"),"/** @unvibe-verifies Check.Inc */\nexport {};");
  return root;
}
const model = specification("../claims.uv");
const subject = source("../subject.ts", { export:"increment", kind:"executable" });
const unexpected = { verify() { throw new Error("must not run while planning"); } };

test("explicit bindings give deterministic obligations and stable IDs without execution hooks", async (t) => {
  const projectRoot = await fixture(t);
  const empty = refinement(model.claim("Check.Inc"),subject);
  const withVerifiers = refinement(model.claim("Check.Inc"),subject,{verifiers:{z:unexpected,a:unexpected},require:["z"]});
  const logical = specificationObligation(model.claim("Check.Always"));
  const type = refinement(model.claim("Check.Inc"), source("../subject.ts",{export:"InputAlias",kind:"declaration"}));
  const plan = (bindingFiles: readonly string[], actual = empty) => buildVerificationPlan({projectRoot,bindingFiles,
    loadBindings: async (_absolute, file) => file === files[0] ? defineRefinements({ run:actual, type }) : defineRefinements({ logical }) });
  const before = await plan(files), reversed = await plan([...files].reverse());
  assert.deepEqual(before.obligations.map((x)=>x.id),reversed.obligations.map((x)=>x.id));
  assert.equal(before.obligations.length,3,"only explicitly declared obligations exist");
  assert.equal(before.obligations.find((x)=>x.key === "logical")?.subject,undefined);
  const first = before.obligations.find((x)=>x.key === "run")!;
  assert.deepEqual(first.verifiers,[]);
  const next = (await plan(files,withVerifiers)).obligations.find((x)=>x.key === "run")!;
  assert.equal(first.id,next.id);
  assert.deepEqual(next.verifiers.map(({key,required})=>[key,required]),[["a",false],["z",true]]);
});

test("invalid bindings do not produce a plan or invoke any verifier", async (t) => {
  const projectRoot = await fixture(t);
  const plan = (data: unknown, bindingFiles: readonly string[] = files.slice(0,1)) => buildVerificationPlan({projectRoot,bindingFiles,loadBindings:async()=>data});
  await assert.rejects(plan({bad:refinement(model.claim("Check.Missing"),subject)}),/Missing/);
  await assert.rejects(plan({bad:refinement(model.claim("Check.Inc"),source("../subject.ts",{export:"missing",kind:"executable"}))}),/missing/);
  await assert.rejects(plan({bad:refinement(model.claim("Check.Inc"),source("../subject.ts",{export:"Input",kind:"executable"}))}),/Input/);
  await assert.rejects(plan({bad:refinement(model.claim("Check.Inc"),source("../../escape.ts"))}),/escapes/);
  await assert.rejects(plan({bad:42}),/binding/i);
  await assert.rejects(plan({},[files[0],files[0]]),/duplicate/i);
  await symlink(join(projectRoot,files[0]),join(projectRoot,"refinements/alias.refinement.ts"));
  await assert.rejects(plan({},[files[0],"refinements/alias.refinement.ts"]),/duplicate/i);
});

test("default discovery loads only binding modules, not executable subjects or JSDoc tests", async (t) => {
  const projectRoot = await fixture(t);
  await writeFile(join(projectRoot,"subject.ts"),`throw Error("implementation executed during planning"); export function increment() { return 1n; }`);
  const api = import.meta.resolve("@archeonis/unvibe-verification");
  await writeFile(join(projectRoot,files[0]),`import {defineRefinements,refinement,specification,source} from ${JSON.stringify(api)};
    export default defineRefinements({ run: refinement(specification("../claims.uv").claim("Check.Inc"),source("../subject.ts",{kind:"executable",export:"increment"})) });`);
  const plan = await buildVerificationPlan({projectRoot});
  assert.deepEqual(plan.obligations.map(({key})=>key),["run"]);
});
