import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { buildVerificationPlan, refinement, runVerifier, source, specification, type Verifier } from "@archeonis/unvibe-verification";
import { examples, nativeNodeTests } from "@archeonis/unvibe-verification/examples";

async function fixture(t:TestContext) {
  const root = await mkdtemp(join(tmpdir(),"uv-examples-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const put = (path:string,text:string)=>writeFile(join(root,path),text);
  await mkdir(join(root,"refinements"));
  await put("refinements/main.refinement.ts","export default {};");
  const spec = (operator:string) => put("model.uv",`module Wallet type Withdraw(a:Int,b:Int): point Int = a ${operator} b end type end module`);
  await spec("-");
  await put("wallet.mts",`export const sync = (a:bigint,b:bigint)=>a-b;
    export async function asynchronous(a:bigint,b:bigint) { return a-b; }
    export const wrong = (a:bigint,b:bigint)=>a+b;`);
  const run = async (target:string,verifier:Verifier)=>{
    const {obligations:[binding]} = await buildVerificationPlan({projectRoot:root,loadBindings:async()=>({
      withdrawal:refinement(specification("../model.uv").claim("Wallet.Withdraw"),source("../wallet.mts",{kind:"executable",export:target}),{verifiers:{check:verifier}}),
    })});
    return runVerifier(binding,binding.verifiers[0],{projectRoot:root});
  };
  return {run,spec,put,root};
}

test("example adapter derives expectations from the resolved model and observes real sync and async exports",async(t)=>{
  const f = await fixture(t), provided = examples([[8n,3n]]);
  for (const target of ["sync","asynchronous"]) {
    const result = await f.run(target,provided);
    assert.equal(result.verdict,"passed");
    assert.equal(result.basis,"empirical");
  }
  const wrong = await f.run("wrong",provided);
  assert.equal(wrong.verdict,"refuted");
  assert.deepEqual(wrong.detail,{provenance:"specification-derived",args:['["unvibe-point-v1",["int","8"]]','["unvibe-point-v1",["int","3"]]'],
    expected:'["unvibe-point-v1",["int","5"]]',actual:'["unvibe-point-v1",["int","11"]]'});
  await f.spec("+");
  assert.equal((await f.run("wrong",provided)).verdict,"passed");
  assert.equal((await f.run("sync",provided)).verdict,"refuted");
  for(const cases of [[],[[8n]]]) assert.equal((await f.run("sync",examples(cases))).verdict,"inconclusive");
});

test("named examples observe the selected source and cannot bypass its canonical point",async(t)=>{
  const f=await fixture(t);
  await f.put("selected.txt","5");
  const {obligations:[binding]}=await buildVerificationPlan({projectRoot:f.root,loadBindings:async()=>({
    withdrawal:refinement(specification("../model.uv").claim("Wallet.Withdraw"),source("../selected.txt")),
  })});
  let calls=0;
  const observer={id:"source-number",version:"1",target:"source" as const,async observe(request:import("@archeonis/unvibe-verification").VerifierRequest){
    calls++;
    return BigInt(await readFile(join(request.projectRoot,request.subject!.files[0]),"utf8"));
  }};
  const run=(cases:Parameters<typeof examples>[0]["cases"])=>runVerifier(binding,{id:"named",key:"named",required:true,verifier:examples({cases,observe:observer})},{projectRoot:f.root});
  const args=[8n,3n];
  assert.equal((await run([{name:"withdrawal",args,expected:11n}])).verdict,"invalid");
  assert.equal(calls,0);
  assert.equal((await run([{name:"withdrawal",args}])).verdict,"passed");
  assert.deepEqual((await run([{name:"withdrawal",args,expected:5n}])).detail,{provenance:"hand-authored",derived:0,explicit:1,coverage:{kind:"named",cases:1}});
  await f.put("selected.txt","11");
  const wrong=await run([{name:"withdrawal",args}]);
  assert.equal(wrong.verdict,"refuted");
  assert.equal((wrong.detail as {case:string}).case,"withdrawal");
  assert.throws(()=>examples({cases:[{name:"duplicate",args},{name:"duplicate",args}]}),/unique/);
});

test("native Node adapter only counts named executed tests and does not claim derivation",async(t)=>{
  const f = await fixture(t);
  await f.put("wallet.test.mjs",`import {test} from 'node:test';
    import assert from 'node:assert/strict';
    test('good',()=>{}); test('bad',()=>assert.equal(1,2));
    test('bad harness',()=>{throw new Error('harness');});
    test.skip('skipped',()=>{}); test('duplicate',()=>{}); test('duplicate',()=>{});`);
  for (const [name,verdict] of [["good","passed"],["bad","refuted"],["bad harness","execution-fault"],["missing","inconclusive"],["skipped","inconclusive"],["duplicate","inconclusive"]] as const) {
    const result = await f.run("sync",nativeNodeTests({file:"wallet.test.mjs",tests:[name]}));
    assert.equal(result.verdict,verdict,name);
    assert.deepEqual(result.detail,{provenance:"hand-authored"});
  }
});
