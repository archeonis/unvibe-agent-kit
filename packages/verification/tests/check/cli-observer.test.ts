import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { recordPoint, setPoint, type Point } from "@archeonis/unvibe-language";
import { buildVerificationPlan, refinement, runVerifier, source, specification, type Verifier } from "@archeonis/unvibe-verification";
import { cliObserver, type CliRun } from "@archeonis/unvibe-verification/cli-observer";
import { examples } from "@archeonis/unvibe-verification/examples";

async function fixture(t:TestContext, script:string) {
  const root=await mkdtemp(join(tmpdir(),"uv-cli-observer-test-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"refinements"));
  await writeFile(join(root,"refinements/main.refinement.ts"),"export default {};");
  await writeFile(join(root,"cli.mjs"),script);
  await writeFile(join(root,"fixture.uv"),`module Fixture
    type Reject(reason:String): point product status:Int,unchanged:Bool,output:String end product =
      record status:1,unchanged:true,output:reason end record end type
    type Paths(reason:String): point Set(String) = set["report.txt"] end type end module`);
  const run=async (verifier:Verifier,claim="Fixture.Reject")=>{
    const {obligations:[binding]}=await buildVerificationPlan({projectRoot:root,loadBindings:async()=>({
      reject:refinement(specification("../fixture.uv").claim(claim),source("../cli.mjs"),{verifiers:{examples:verifier}}),
    })});
    return runVerifier(binding,binding.verifiers[0],{projectRoot:root});
  };
  return {root,run};
}

const args=["literal argument containing spaces; * $(unchanged)"];
const cases=[{name:"occupied destination",args}];
const base={id:"fixture-cli",version:"1",runtime:"node" as const};
const project=(result:CliRun):Point=>recordPoint({status:BigInt(result.status),unchanged:JSON.stringify(result.before)===JSON.stringify(result.after),output:result.stdout});

test("CLI observer executes the selected source without a shell and compares a rejection to .uv",async(t)=>{
  const f=await fixture(t,`import {readFileSync} from 'node:fs';
    if (readFileSync('occupied/original.txt','utf8') !== 'existing') process.exit(2);
    process.stdout.write(process.argv[2]); process.stderr.write(process.cwd()); process.exitCode=1;`);
  let workingDirectory:string|undefined;
  const observe=cliObserver({...base,async observe({run},[reason]){
    assert.ok(typeof reason === "string");
    const result=await run({args:[reason],fixture:[{kind:"file",path:"occupied/original.txt",text:"existing"}],tree:"contents"});
    workingDirectory=result.stderr;
    assert.deepEqual(result.before,[{path:"occupied",kind:"directory"},{path:"occupied/original.txt",kind:"file",base64:"ZXhpc3Rpbmc="}]);
    return project(result);
  }});
  assert.equal((await f.run(examples({observe,cases}))).verdict,"passed");
  assert.ok(workingDirectory);
  await assert.rejects(stat(workingDirectory),{code:"ENOENT"});
});

test("same failure status with different bytes is a spec-derived refutation",async(t)=>{
  const f=await fixture(t,`import {writeFileSync} from 'node:fs'; writeFileSync('occupied.txt','modified'); process.stdout.write(process.argv[2]); process.exitCode=1;`);
  const observe=cliObserver({...base,async observe({run},input){
    return project(await run({args:input.map(String),fixture:[{kind:"file",path:"occupied.txt",text:"existing"}],tree:"contents"}));
  }});
  const result=await f.run(examples({observe,cases}));
  assert.equal(result.verdict,"refuted");
  assert.match(JSON.stringify(result.detail),/occupied destination/);
});

test("path-only observation does not read bytes, while a bounded content snapshot rejects oversized output",async(t)=>{
  const f=await fixture(t,`import {writeFileSync} from 'node:fs'; writeFileSync('report.txt','123456789'); process.exitCode=1;`);
  const paths=cliObserver({...base,maxTreeBytes:8,async observe({run}){
    const result=await run({args:[],tree:"paths"});
    assert.deepEqual(result.before,[]);
    assert.deepEqual(result.after,[{path:"report.txt",kind:"file"}]);
    return setPoint((result.after ?? []).map(({path})=>path));
  }});
  assert.equal((await f.run(examples({observe:paths,cases}),"Fixture.Paths")).verdict,"passed");
  const contents=cliObserver({...base,maxTreeBytes:8,async observe({run}){
    return project(await run({args:[],tree:"contents"}));
  }});
  assert.equal((await f.run(examples({observe:contents,cases}))).verdict,"execution-fault");
});

test("fixture traversal and operational failures do not count as ordinary exit statuses",async(t)=>{
  const f=await fixture(t,"setInterval(()=>{},1000);");
  const timedOut=cliObserver({...base,timeoutMs:100,async observe({run}){
    return project(await run({args:[]}));
  }});
  assert.equal((await f.run(examples({observe:timedOut,cases}))).verdict,"execution-fault");
  const invalid=cliObserver({...base,async observe({run}){
    await assert.rejects(run({args:[],fixture:[{kind:"file",path:"../outside.txt",text:"invalid"}]}),/fixture path/);
    throw new Error("fixture rejected before dispatch");
  }});
  assert.equal((await f.run(examples({observe:invalid,cases}))).verdict,"execution-fault");
  const missing=cliObserver({...base,runtime:"direct",async observe({run}){
    return project(await run({args:[]}));
  }});
  assert.equal((await f.run(examples({observe:missing,cases}))).verdict,"execution-fault");
});
