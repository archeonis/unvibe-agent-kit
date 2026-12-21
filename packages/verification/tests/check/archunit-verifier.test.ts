import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildVerificationPlan, executeVerificationPlan, readVerificationState, refinement, runVerifier, source, specification } from "@archeonis/unvibe-verification";
import { archunit } from "@archeonis/unvibe-verification/archunit";

test("ArchUnitTS checks only the derived specification rule and requires complete source coverage",async(t)=>{
  const root = await mkdtemp(join(tmpdir(),"uv-archunit-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const put = async(file:string,text:string)=>writeFile(join(root,file),text);
  for(const dir of ["refinements","src/ledger","src/http","src/domain"]) await mkdir(join(root,dir),{recursive:true});
  await put("refinements/main.refinement.ts","export default {};");
  await put("src/http/client.ts","export const value = 1;");
  await put("src/domain/amount.ts","export const value = 2;");
  const rule = (forbidden:string,kind = "forbid-dependency")=>put("main.uv",`module Fixture
    type Rule = product kind:String,from:String,forbidden:String end product end type
    type Layers:point Rule = record kind:"${kind}",from:"src/ledger/**",forbidden:"${forbidden}" end record end type
  end module`);
  const ledger = (path:string)=>put("src/ledger/post.ts",`export { value } from "${path}";`);
  const makePlan = (pattern:string) => () => buildVerificationPlan({projectRoot:root,loadBindings:async()=>({
    layers:refinement(specification("../main.uv").claim("Fixture.Layers"),source(pattern),{verifiers:{architecture:archunit()}}),
  })});
  const run = async(pattern="../src/**/*.ts")=>{
    const {obligations:[binding]} = await makePlan(pattern)();
    return runVerifier(binding,binding.verifiers[0],{projectRoot:root});
  };
  await rule("src/http/**");
  await put("src/ledger/post.ts",`import {value} from "../domain/amount.js"; export const posted = value;`);
  const allowed = await run();
  assert.equal(allowed.verdict,"passed",JSON.stringify(allowed));
  assert.equal(allowed.basis,"static");
  await ledger("../http/client.js");
  const blocked = await run();
  assert.equal(blocked.verdict,"refuted",JSON.stringify(blocked));
  assert.deepEqual((blocked.detail as {violations:unknown}).violations,[["src/ledger/post.ts","src/http/client.ts"]]);
  await rule("src/domain/**");
  assert.equal((await run()).verdict,"passed");
  assert.equal((await run("../src/ledger/*.ts")).verdict,"inconclusive");
  await put("src/http/client.js","export const value = 3;");
  await rule("src/http/*.ts");
  assert.equal((await run("../src/{ledger/post.ts,http/client.js}")).verdict,"inconclusive");
  await mkdir(join(root,"src/http/client"));
  await put("src/http/client/index.ts","export const value = 5;");
  await ledger("../http/client");
  assert.equal((await run("../src/{ledger/post.ts,http/client/index.ts}")).verdict,"inconclusive");
  await put("src/http/nested.d.ts","export interface Value {n:number}");
  await put("src/ledger/post.ts",`import type {Value} from "../http/nested.js"; export type Posted = Value;`);
  assert.equal((await run()).verdict,"refuted");
  await put("src/http/amount.model.ts","export const value = 4;");
  await ledger("../http/amount.model");
  assert.equal((await run()).verdict,"refuted");
  await ledger("../missing.js");
  assert.equal((await run()).verdict,"inconclusive");
  await put("src/ledger/post.ts",`export { value } from "../http/client.js"; export const later = import("../domain/amount.js");`);
  assert.equal((await run()).verdict,"inconclusive");
  await ledger("../http/client.js");
  await rule("src/domain/**","unsupported");
  assert.equal((await run()).verdict,"inconclusive");

  await rule("src/http/*.ts");
  await put("src/http/only-fallback.js","export const value = 2;");
  await ledger("../http/only-fallback.js");
  const filtered = makePlan("../src/{ledger/post.ts,http/only-fallback.js}");
  assert.equal((await executeVerificationPlan({plan:filtered}))[0].result?.verdict,"passed");
  await put("src/http/only-fallback.ts","export const value = 3;");
  assert.equal((await readVerificationState(await filtered()))[0].freshness,"stale");
  assert.equal((await executeVerificationPlan({plan:filtered}))[0].result?.verdict,"inconclusive");

  await mkdir(join(root,"distribution"));
  await put("distribution/client.ts","export const value = 1;");
  await ledger("../../distribution/client.js");
  await rule("distribution/**");
  assert.equal((await run("../{src,distribution}/**/*.ts")).verdict,"refuted");
  await symlink("post.ts",join(root,"src/ledger/self.ts"));
  await ledger("./self.js");
  assert.equal((await run()).verdict,"inconclusive");
});
