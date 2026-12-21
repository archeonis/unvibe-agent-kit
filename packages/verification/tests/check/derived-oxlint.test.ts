import assert from "node:assert/strict";
import { realpath, mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { buildVerificationPlan, executeVerificationPlan, readVerificationState, refinement, runVerifier, source, specification } from "@archeonis/unvibe-verification";
import { oxlint } from "@archeonis/unvibe-verification/oxlint";

const executable = process.env.UNVIBE_TEST_OXLINT ?? fileURLToPath(new URL("../../../../node_modules/.bin/oxlint", import.meta.url));

test("derived Oxlint uses only the bound source and the selected canonical claim",async(t)=>{
  const root = await mkdtemp(join(tmpdir(),"uv-derived-lint-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"refinements"));
  const put = (path:string,body:string)=>writeFile(join(root,path),body);
  await put("refinements/main.refinement.ts","export default {};");
  const claim = (construct:string,specifier?:string)=>put("main.uv",`module Lint
    type Rule:point ${specifier === undefined ? 'product kind:String,construct:String end product' : 'product kind:String,construct:String,specifier:String end product'} =
      record kind:"forbid-construct",construct:${JSON.stringify(construct)}${specifier === undefined ? '' : ',specifier:'+JSON.stringify(specifier)} end record
    end type end module`);
  const sourceFile = "subject.ts";
  const plan = (bin=executable,pattern=`../${sourceFile}`)=>()=>buildVerificationPlan({projectRoot:root,loadBindings:async()=>({
    lint:refinement(specification("../main.uv").claim("Lint.Rule"),source(pattern),{verifiers:{lint:oxlint({executable:bin})}}),
  })});
  const run = async (bin=executable,pattern=`../${sourceFile}`)=>{
    const {obligations:[binding]} = await plan(bin,pattern)();
    return runVerifier(binding,binding.verifiers[0],{projectRoot:root});
  };
  await claim("debugger");
  await put(sourceFile,"export const value = 1;");
  assert.equal((await run()).verdict,"passed");
  await put(sourceFile,`import "banned"; debugger;`);
  const first=await run();
  assert.equal(first.verdict,"refuted");assert.equal(first.basis,"static");
  assert.deepEqual((first.detail as {diagnostics:{file:string;rule:string}[]}).diagnostics.map(({file,rule})=>[file,rule]),[[sourceFile,"no-debugger"]]);
  await claim("import","allowed");
  assert.equal((await run()).verdict,"passed");
  await claim("import","banned");
  const denied=await run();
  assert.equal(denied.verdict,"refuted");
  assert.deepEqual((denied.detail as {diagnostics:{file:string;rule:string}[]}).diagnostics.map(({file,rule})=>[file,rule]),[[sourceFile,"no-restricted-imports"]]);
  await executeVerificationPlan({plan:plan()});
  await put(".oxlintrc.json",`{not valid JSON`);
  await put(".gitignore",sourceFile);
  assert.equal((await readVerificationState(await plan()()))[0].freshness,"current");
  assert.deepEqual(await run(),denied);
  await claim("unsupported");
  assert.equal((await run()).verdict,"inconclusive");
  await claim("debugger");
  await put(sourceFile,"// eslint-disable-next-line no-debugger\ndebugger;");
  assert.notEqual((await run()).verdict,"passed");
  await put(sourceFile,"export const value=1;");
  assert.notEqual((await run(join(root,"missing"))).verdict,"passed");
  const fake=join(root,"instrumented");
  const real=await realpath(executable);
  for(const mode of ["omit","bad-count","bad-diagnostic","malformed","version","fail"]){
    await writeFile(fake,`#!/usr/bin/env node
const a=process.argv.slice(2), mode=${JSON.stringify(mode)};
if(mode==='omit' && a.includes('--debug=files')) process.exit(0);
if(mode==='version' && a.includes('--version')) {console.log('Version: 0.0.0');process.exit(0);}
if(a.includes('--format')) {
  if(mode==='malformed') {console.log('{broken');process.exit(0);}
  if(mode==='bad-count') {console.log(JSON.stringify({number_of_files:0,number_of_rules:1,diagnostics:[]}));process.exit(0);}
  if(mode==='bad-diagnostic') {console.log(JSON.stringify({number_of_files:1,number_of_rules:1,diagnostics:[{code:'eslint(no-debugger)',severity:'error',filename:'unselected.ts',message:'Unexpected file'}]}));process.exit(1);}
  if(mode==='fail') process.exit(2);
}
const r=require('node:child_process').spawnSync(${JSON.stringify(real)},a,{stdio:'inherit'}); process.exit(r.status ?? 2);
`,{mode:0o700});
    const result=await run(fake);
    assert.equal(result.verdict,"inconclusive",mode);
    assert.equal(result.basis,"none",mode);
  }
});
