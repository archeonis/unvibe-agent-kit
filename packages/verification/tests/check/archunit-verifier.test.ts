import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { globSync } from "node:fs";
import { createRequire } from "node:module";
import { test, type TestContext } from "node:test";
import { buildVerificationPlan, executeVerificationPlan, readVerificationState, refinement, runVerifier, source, specification, type Verifier } from "@archeonis/unvibe-verification";
import { archunit } from "@archeonis/unvibe-verification/archunit";

async function fixture(t:TestContext) {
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
  const makePlan = (pattern:string, adapter:()=>Verifier = archunit, independent?:Verifier) => () => buildVerificationPlan({projectRoot:root,loadBindings:async()=>({
    layers:refinement(specification("../main.uv").claim("Fixture.Layers"),source(pattern),{verifiers:{architecture:adapter()}}),
    ...(independent ? {other:refinement(specification("../main.uv").claim("Fixture.Layers"),source("../src/domain/amount.ts"),{verifiers:{other:independent}})} : {}),
  })});
  const run = async(pattern="../src/**/*.ts")=>{
    const {obligations:[binding]} = await makePlan(pattern)();
    return runVerifier(binding,binding.verifiers[0],{projectRoot:root});
  };
  return {root,put,rule,ledger,makePlan,run};
}

test("ArchUnitTS checks only the derived specification rule and requires complete source coverage",async(t)=>{
  const {root,put,rule,ledger,makePlan,run} = await fixture(t);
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

const independent = (effect:()=>Promise<void> = async()=>{}):Verifier=>({
  descriptor:{id:"independent",version:"1",capabilities:[{target:"source",bases:["static"]}],inputs:[]},
  async verify(){await effect();return {verdict:"passed",basis:"static"};},
});

test("T07-01: an alias creating a preferred target invalidates persisted resolution evidence",async(t)=>{
  const {root,put,rule,ledger,makePlan} = await fixture(t);
  for (const dir of ["lib","defs"]) await mkdir(join(root,dir));
  await put("lib/index.js","export const value = 2;");
  await put("lib/package.json",JSON.stringify({types:"./types/index.d.ts"}));
  await put("defs/index.d.ts","export declare const value: number;");
  await ledger("../../lib");
  await rule("defs/**");
  const pattern = "../{src/ledger/*.ts,lib/index.js}";
  const alias = join(root,"lib/types");
  let drift=false;
  const plan=makePlan(pattern,()=>{
    const adapter=archunit();
    return {...adapter,async verify(request){
      const result=await adapter.verify(request);
      if(drift) {assert.equal(result.verdict,"passed");await symlink("../defs",alias);}
      return result;
    }};
  });
  const matches = ()=>globSync("**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,json}",{cwd:root}).filter((file)=>file!=="unvibe-verification.lock.json").sort();
  const selected = async()=> (await plan()).obligations[0].subject?.files;
  const before = {matches:matches(),files:await selected()};
  const [a] = await executeVerificationPlan({plan});
  assert.equal(a.result?.verdict,"passed");
  await symlink("../defs",alias);
  assert.deepEqual({matches:matches(),files:await selected()},before);
  assert.equal((await readVerificationState(await plan()))[0].freshness,"stale");
  assert.equal((await executeVerificationPlan({plan}))[0].result?.verdict,"inconclusive");
  await rm(alias);
  await executeVerificationPlan({plan});
  const lock=join(root,"unvibe-verification.lock.json"), saved=await readFile(lock);
  drift=true;
  await assert.rejects(executeVerificationPlan({plan,checkIds:[a.id]}),/changed during verification/);
  assert.deepEqual(await readFile(lock),saved);
});

test("T07-02: unrelated links do not participate in architecture resolution",async(t)=>{
  const {root,put,rule,ledger,makePlan,run} = await fixture(t);
  const outside=await mkdtemp(join(tmpdir(),"uv-archunit-outside-"));
  t.after(()=>rm(outside,{recursive:true,force:true}));
  await writeFile(join(outside,"notes.ts"),"export const value=1;");
  await mkdir(join(root,"scratch"));
  await ledger("../domain/amount.js"); await rule("src/http/**");
  const plan=makePlan("../src/**/*.ts",archunit,independent());
  const [a,b]=await executeVerificationPlan({plan});
  assert.equal(a.result?.verdict,"passed");
  await symlink(join(outside,"notes.ts"),join(root,"scratch/notes.ts"));
  assert.deepEqual(await readVerificationState(await plan()),[a,b]);
  assert.deepEqual(await executeVerificationPlan({plan,checkIds:[b.id]}),[{...a,freshness:"stale"},b]);
  assert.deepEqual(await readVerificationState(await plan()),[a,b]);
  await assert.rejects(makePlan("../{src/**/*.ts,scratch/*.ts}")(),/escapes project/);
  await ledger("../../scratch/notes.js");
  assert.equal((await run()).verdict,"inconclusive");
});

test("T07-03/04: ordinary file names and historical tool identities survive the graph and state round trip",async(t)=>{
  const {put,rule,run,makePlan} = await fixture(t);
  const file="src/ledger/node_modules-notes.ts", target="src/http/client.ts";
  const pattern="../src/{ledger/node_modules-notes,http/client}.ts";
  await put(file,"export const value=1;"); await rule("src/http/**");
  const plan=makePlan(pattern);
  assert.equal((await executeVerificationPlan({plan}))[0].result?.verdict,"passed");
  const [{result}]=await readVerificationState(await plan());
  const require=createRequire(import.meta.url), fromArchUnit=createRequire(require.resolve("archunit/package.json"));
  const version=require("archunit/package.json").version, compilerVersion=fromArchUnit("typescript").version;
  assert.deepEqual(result?.detail,{files:[target,file],adapter:{id:archunit().descriptor.id,version:archunit().descriptor.version},toolVersion:version,compilerVersion,violations:[]});
  assert.equal((await readVerificationState(await makePlan(pattern,()=>{
    const adapter=archunit();return {...adapter,descriptor:{...adapter.descriptor,version:"future"}};
  })()))[0].freshness,"stale");
  await put(file,"import '../http/client.js';");
  const blocked=await run(pattern);
  assert.equal(blocked.verdict,"refuted");
  assert.deepEqual((blocked.detail as {violations:unknown}).violations,[[file,target]]);
});

test("FA-03: ArchUnitTS cannot record a transient clean graph",async(t)=>{
  const {root,put,rule,ledger,makePlan}=await fixture(t);
  await rule("src/http/**");
  let drift=false;
  const plan=makePlan("../src/**/*.ts",()=>{
    const adapter=archunit();
    return {...adapter,async verify(request){
      if (!drift) return adapter.verify(request);
      await ledger("../domain/amount.js");
      try { return await adapter.verify(request); }
      finally { await ledger("../http/client.js"); }
    }};
  });
  await ledger("../domain/amount.js");
  assert.equal((await executeVerificationPlan({plan}))[0].result?.verdict,"passed");
  await ledger("../http/client.js");
  assert.equal((await executeVerificationPlan({plan}))[0].result?.verdict,"refuted");
  const lock=join(root,"unvibe-verification.lock.json"), before=await readFile(lock);
  drift=true;
  await assert.rejects(executeVerificationPlan({plan}),/changed during verification/);
  assert.deepEqual(await readFile(lock),before);
});

test("T07-05: an empty export-from still requires and checks its dependency",async(t)=>{
  const {put,rule,run}=await fixture(t);
  await put("src/ledger/post.ts",`export {} from '../http/client.js';`);
  await rule("src/http/**");
  const blocked=await run();
  assert.equal(blocked.verdict,"refuted");
  assert.deepEqual((blocked.detail as {violations:unknown}).violations,[["src/ledger/post.ts","src/http/client.ts"]]);
  assert.equal((await run("../src/ledger/*.ts")).verdict,"inconclusive");
  await rule("src/domain/**");
  assert.equal((await run()).verdict,"passed");
});
