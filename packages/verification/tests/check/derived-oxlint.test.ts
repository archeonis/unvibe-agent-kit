import assert from "node:assert/strict";
import { chmod, symlink, realpath, mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import { buildVerificationPlan, executeVerificationPlan, readVerificationState, refinement, runVerifier, source, specification, type Verifier } from "@archeonis/unvibe-verification";
import { oxlint } from "@archeonis/unvibe-verification/oxlint";

const executable = process.env.UNVIBE_TEST_OXLINT ?? fileURLToPath(new URL("../../../../node_modules/.bin/oxlint", import.meta.url));

async function fixture(t:TestContext) {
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
  const plan = (bin=executable,pattern=`../${sourceFile}`,wrap:(verifier:Verifier)=>Verifier=(value)=>value)=>()=>buildVerificationPlan({projectRoot:root,loadBindings:async()=>({
    lint:refinement(specification("../main.uv").claim("Lint.Rule"),source(pattern),{verifiers:{lint:wrap(oxlint({executable:bin}))}}),
  })});
  const run = async (bin=executable,pattern=`../${sourceFile}`)=>{
    const {obligations:[binding]} = await plan(bin,pattern)();
    return runVerifier(binding,binding.verifiers[0],{projectRoot:root});
  };
  return {root,put,claim,plan,run};
}

test("derived Oxlint uses only the bound source and the selected canonical claim",async(t)=>{
  const {root,put,claim,plan,run}=await fixture(t);
  const sourceFile="subject.ts";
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

test("T08-01: named static import literals match exactly",async(t)=>{
  const {root,put,claim,run}=await fixture(t);
  await mkdir(join(root,"nested"));
  const path="nested/main.ts", pattern=`../${path}`;
  await put(path,`import { value } from "./http.ts"; export {value};`);
  await claim("import","./http.ts");
  const result=await run(executable,pattern);
  assert.equal(result.verdict,"refuted");
  assert.deepEqual((result.detail as {diagnostics:{file:string;rule:string}[]}).diagnostics.map(({file,rule})=>[file,rule]),[[path,"no-restricted-imports"]]);
  await claim("import","./http.ts ");
  assert.equal((await run(executable,pattern)).verdict,"passed");
  await put(path,`import { value } from "./http.ts "; export {value};`);
  assert.equal((await run(executable,pattern)).verdict,"refuted");
  await claim("import","./http.ts");
  for (const body of [`import value = require("./http.ts"); export {value};`, `void import("./http.ts");`, `export {value} from "./http.ts";`]) {
    await put(path,body);
    const unsupported=await run(executable,pattern);
    assert.deepEqual([unsupported.verdict,unsupported.basis],["inconclusive","none"]);
  }
});

async function launcher(root:string, body:string) {
  const path=join(root,"instrumented.cjs"), real=await realpath(executable);
  await writeFile(path,`#!/usr/bin/env node
const a=process.argv.slice(2);
${body}
const r=require('node:child_process').spawnSync(${JSON.stringify(real)},a,{stdio:'inherit'}); process.exit(r.status ?? 2);
`,{mode:0o700});
  return path;
}

test("T08-02: duplicate diagnostic members fail closed in either order",async(t)=>{
  const {root,put,claim,run}=await fixture(t);
  await claim("debugger"); await put("subject.ts","export {};");
  const diagnostic=JSON.stringify([{code:"eslint(no-debugger)",severity:"error",filename:"subject.ts",message:"Unexpected debugger"}]);
  for(const [a,b] of [[diagnostic,"[]"],["[]",diagnostic]]) {
    const output=`{"number_of_files":1,"number_of_rules":1,"diagnostics":${a},"diagnostics":${b}}`;
    const bin=await launcher(root,`if(a.includes('--format')) {console.log(${JSON.stringify(output)});process.exit(0);}`);
    const result=await run(bin);
    assert.deepEqual([result.verdict,result.basis],["inconclusive","none"]);
  }
});

test("T08-03: project-local temporary directory does not inherit repository ignores",async(t)=>{
  const {root,put,claim,run}=await fixture(t);
  await claim("debugger"); await put("subject.ts","debugger;"); await put("second.ts","export {};");
  await mkdir(join(root,"tmp")); await mkdir(join(root,".git"));
  const api=import.meta.resolve("@archeonis/unvibe-verification"), lint=import.meta.resolve("@archeonis/unvibe-verification/oxlint");
  const script=`import assert from 'node:assert/strict'; import {writeFile} from 'node:fs/promises';
    import {buildVerificationPlan,executeVerificationPlan,readVerificationState,refinement,source,specification} from ${JSON.stringify(api)};
    import {oxlint} from ${JSON.stringify(lint)};
    const root=process.cwd();
    const plan=()=>buildVerificationPlan({projectRoot:root,loadBindings:async()=>({lint:refinement(specification('../main.uv').claim('Lint.Rule'),source('../{subject,second}.ts'),{verifiers:{lint:oxlint({executable:${JSON.stringify(executable)}})}})})});
    const [before]=await executeVerificationPlan({plan});
    assert.equal(before.result.verdict,'refuted'); assert.equal(before.result.basis,'static');
    assert.deepEqual(before.result.detail.diagnostics.map(({file,rule})=>[file,rule]),[['subject.ts','no-debugger']]);
    await writeFile('.gitignore','tmp/'); await writeFile('.eslintignore','subject.ts'); await writeFile('.oxlintrc.json','{broken');
    assert.deepEqual(await readVerificationState(await plan()),[before]);
    assert.deepEqual(await executeVerificationPlan({plan}),[before]);`;
  execFileSync(process.execPath,["--input-type=module","-e",script],{cwd:root,env:{...process.env,TMPDIR:join(root,"tmp")},timeout:10000});
  const bin=await launcher(root,"if(a.includes('--debug=files')) { console.log('subject.ts');process.exit(0); }");
  const result=await run(bin,"../{subject,second}.ts");
  assert.deepEqual([result.verdict,result.basis],["inconclusive","none"]);
});

test("FA-03: Oxlint cannot persist transient staging or launcher observations",async(t)=>{
  const {root,put,claim,plan}=await fixture(t);
  await claim("debugger");
  const alternate=await launcher(root,"console.log('unapproved launcher fixture');process.exit(0);");
  const selected=join(root,"selected-oxlint");
  await symlink(executable,selected);
  let drift:"source"|"launcher"|undefined;
  const build=plan(selected,"../subject.ts",(adapter)=>({...adapter,async verify(request){
    const mode=drift;
    if (mode === "source") await put("subject.ts","export {};");
    if (mode === "launcher") {await rm(selected);await symlink(alternate,selected);}
    try {return await adapter.verify(request);}
    finally {
      if (mode === "source") await put("subject.ts","debugger;");
      if (mode === "launcher") {await rm(selected);await symlink(executable,selected);}
    }
  }}));
  await put("subject.ts","export {};");
  assert.equal((await executeVerificationPlan({plan:build}))[0].result?.verdict,"passed");
  await put("subject.ts","debugger;");
  assert.equal((await executeVerificationPlan({plan:build}))[0].result?.verdict,"refuted");
  const lock=join(root,"unvibe-verification.lock.json"), before=await readFile(lock);
  for(drift of ["source","launcher"]) {
    await assert.rejects(executeVerificationPlan({plan:build}),/changed during verification/);
    assert.deepEqual(await readFile(lock),before);
  }
});

test("T08-04: losing execute permission makes evidence stale without launching Oxlint",{skip:process.platform === "win32"},async(t)=>{
  const {root,put,claim,plan,run}=await fixture(t);
  await claim("debugger"); await put("subject.ts","export {};");
  const log=join(root,"calls.txt");
  const bin=await launcher(root,`require('node:fs').appendFileSync(${JSON.stringify(log)},'x');`);
  const build=plan(bin);
  const [before]=await executeVerificationPlan({plan:build});
  assert.equal(before.result?.verdict,"passed");
  const calls=await readFile(log,"utf8"), bytes=await readFile(bin), path=await realpath(bin);
  assert.deepEqual(await readVerificationState(await build()),[before]);
  await chmod(bin,0o600);
  assert.deepEqual(await readVerificationState(await build()),[{...before,freshness:"stale"}]);
  assert.deepEqual(await readFile(bin),bytes); assert.equal(await realpath(bin),path);
  assert.equal(await readFile(log,"utf8"),calls);
  const result=await run(bin);
  assert.deepEqual([result.verdict,result.basis],["inconclusive","none"]);
});
