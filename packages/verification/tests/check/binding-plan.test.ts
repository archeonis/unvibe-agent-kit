import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { assessObligation, buildVerificationPlan, defineRefinements, refinement, runVerifier, semanticVerifier, specification, source, specificationObligation } from "@archeonis/unvibe-verification";

const files = ["refinements/a.refinement.ts", "refinements/b.refinement.mts"];
async function fixture(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(), "unvibe-binding-plan-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"refinements"));
  for (const file of files) await writeFile(join(root,file), "export default {};");
  await writeFile(join(root,"claims.uv"), `module Check
    type Inc(n:Int): point Int = n+1 end type
    type Always = 1=1 end type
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
  const withVerifiers = refinement(model.claim("Check.Inc"),subject,{verifiers:{z:unexpected,a:unexpected},require:["z"],requireBasis:{z:"exhaustive"}});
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
  assert.deepEqual(next.verifiers.map(({key,required,requireBasis})=>[key,required,requireBasis]),[["a",false,undefined],["z",true,"exhaustive"]]);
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

test("export resolution distinguishes erased namespaces, destructured exports and local re-exports", async (t) => {
  const projectRoot = await fixture(t);
  await writeFile(join(projectRoot,"types.ts"),"export interface Input { n: bigint }");
  await writeFile(join(projectRoot,"subject.ts"),`export namespace Types { export interface Nested {} }
    export const { increment } = { increment: (n: bigint) => n + 1n };
    export type { Input as InputAlias } from "./types.js";
    export { run } from "./implementation.mjs";`);
  await writeFile(join(projectRoot,"implementation.mts"),`import { run } from "./leaf.mjs"; export { run };`);
  await writeFile(join(projectRoot,"leaf.mts"),"export function run(n: bigint) { return n; }");
  const plan = (name:string,kind:"executable"|"declaration") => buildVerificationPlan({projectRoot,bindingFiles:[files[0]],
    loadBindings:async()=>({run:refinement(model.claim("Check.Inc"),source("../subject.ts",{kind,export:name}))})});
  await assert.rejects(plan("Types","executable"),/Types/);
  assert.equal((await plan("increment","executable")).obligations.length,1);
  assert.deepEqual((await plan("InputAlias","declaration")).obligations[0].subject?.files,["subject.ts","types.ts"]);
  assert.deepEqual((await plan("run","executable")).obligations[0].subject?.files,["implementation.mts","leaf.mts","subject.ts"]);
});

test("planner rejects accessors and sparse required keys instead of evaluating or weakening them", async (t) => {
  const projectRoot = await fixture(t);
  const good = refinement(model.claim("Check.Inc"),subject);
  let calls = 0;
  const selected = (data:unknown) => buildVerificationPlan({projectRoot,bindingFiles:[files[0]],loadBindings:async()=>data});
  await assert.rejects(selected({get run() { calls++; return good; }}),/data propert/i);
  await assert.rejects(selected({run:{...good,get options() { calls++; return {}; }}}),/data propert/i);
  await assert.rejects(selected({run:{...good,options:{verifiers:{z:unexpected}, require:new Array(1)}}}),/required verifier/i);
  assert.throws(()=>defineRefinements({get run() { calls++; return good; }}),/data propert/i);
  assert.throws(()=>refinement(model.claim("Check.Inc"),subject,{get verifiers() { calls++; return {}; }}),/data propert/i);
  assert.equal(calls,0);

  const api = import.meta.resolve("@archeonis/unvibe-verification");
  await writeFile(join(projectRoot,files[0]),`import {defineRefinements} from ${JSON.stringify(api)};
    export default defineRefinements({get run() { throw Error("getter was evaluated"); }});`);
  await assert.rejects(buildVerificationPlan({projectRoot,bindingFiles:[files[0]]}),/data propert/i);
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

test("explicit specification binding runs through plan, dispatch and acceptance", async (t) => {
  const projectRoot = await fixture(t);
  const plan = await buildVerificationPlan({projectRoot,bindingFiles:[files[0]],loadBindings:async()=>defineRefinements({
    logical:specificationObligation(model.claim("Check.Always"),{
      verifiers:{truth:semanticVerifier({judgment:"truth"})},requireBasis:{truth:"selected-specification"},
    }),
  })});
  const [obligation] = plan.obligations, [check] = obligation.verifiers;
  assert.equal(assessObligation(obligation,new Map()),"open");
  const result = await runVerifier(obligation,check);
  assert.equal(result.basis,"selected-specification");
  assert.equal(assessObligation(obligation,new Map([[check.id,result]])),"accepted");
});
