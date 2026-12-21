import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { buildVerificationPlan, refinement, source, specification, readVerificationState, executeVerificationPlan, type Verifier } from "@archeonis/unvibe-verification";

async function fixture(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(),"uv-state-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const put = (path:string,text:string)=>writeFile(join(root,path),text);
  await mkdir(join(root,"refinements"));
  for (const key of ["a","b"]) {
    await put(`refinements/${key}.refinement.ts`,"export default {};");
    await put(`${key}.ts`,"export const run = () => 1n;");
    await put(`${key}.uv`,`import "./${key}-domain.uv"\nmodule Demo type Claim: point Int = 1 end type end module`);
    await put(`${key}-domain.uv`,`module Domain type Value = Int end type end module`);
    await put(`${key}.json`,"{}");
  }
  let version = "1", setting = 1, removed = false;
  let effect: () => void | Promise<void> = ()=>{};
  const plugin = (key:string): Verifier => ({descriptor:{id:"fixture",version:key === "a" ? version : "1",settings:key === "a" ? setting : 1,
    inputs:[`${key}.json`],capabilities:[{target:"executable",bases:["empirical"]}]},async verify(){
      if(key === "a") await effect();
      return {verdict:"passed",basis:"empirical"};
    }});
  const plan = () => buildVerificationPlan({projectRoot:root,loadBindings:async (_,file)=>{
    const key = file.includes("/a.") ? "a" : "b";
    if(key === "b" && removed) return {};
    return {[key]:refinement(specification(`../${key}.uv`).claim("Demo.Claim"),source(`../${key}.ts`,{kind:"executable",export:"run"}),{verifiers:{run:plugin(key)}})};
  }});
  const path = join(root,"unvibe-verification.lock.json");
  const view = async()=>readVerificationState(await plan());
  const run = (checkIds?:readonly string[])=>executeVerificationPlan({plan,checkIds});
  return {root,put,path,view,run,plan,effect:(run:typeof effect)=>{effect=run},version:()=>{version+="x"},setting:()=>{setting++},remove:()=>{removed=true}};
}

test("state tracks last verdict and independently invalidates spec, subject, binding, tool and settings",async(t)=>{
  const f = await fixture(t);
  const statuses = async()=> (await f.view()).map(({freshness,result})=>[freshness,result?.verdict]);
  assert.deepEqual(await statuses(),[["not-run",undefined],["not-run",undefined]]);
  await assert.rejects(readFile(f.path),{code:"ENOENT"});
  await f.run();
  for(const drift of [()=>f.put("a-domain.uv","module Domain type Value = String end type end module"),
    ()=>f.put("a.ts","export const run = () => 2n;"),()=>f.put("a.json","[]"),
    ()=>f.put("refinements/a.refinement.ts","export default {}; // changed"),f.version,f.setting]) {
    assert.deepEqual(await statuses(),[["current","passed"],["current","passed"]]);
    await drift();
    assert.deepEqual(await statuses(),[["stale","passed"],["current","passed"]]);
    const b = (await f.view())[1];
    await f.run([(await f.view())[0].id]);
    assert.deepEqual((await f.view())[1],b);
  }
  f.remove();
  assert.equal((await f.view()).length,1);
});

test("drift, corrupt state and overlapping writers leave existing bytes intact",async(t)=>{
  const f = await fixture(t);
  await f.run();
  const before = await readFile(f.path,"utf8"), [a,b] = await f.view();
  f.effect(()=>f.put("a.json","[]"));
  await assert.rejects(f.run([a.id]),/changed during verification/i);
  assert.equal(await readFile(f.path,"utf8"),before);
  let ready!:()=>void, release!:()=>void;
  const started = new Promise<void>((done)=>ready=done), wait = new Promise<void>((done)=>release=done);
  f.effect(async()=>{ready();await wait;});
  const pending = f.run([a.id]);
  await started;
  await f.put("b.json","[1]");
  await f.run([b.id]);
  const committed = await readFile(f.path,"utf8");
  release();
  await assert.rejects(pending,/changed during verification|conflict/i);
  assert.equal(await readFile(f.path,"utf8"),committed);
  for (const text of ["{",JSON.stringify({format:"old",records:{}})]) {
    await writeFile(f.path,text);
    await assert.rejects(f.run(),/state/i);
    assert.equal(await readFile(f.path,"utf8"),text);
  }
});

test("default binding discovery does not reuse an old export after editing its file",async(t)=>{
  const f = await fixture(t);
  const api = import.meta.resolve("@archeonis/unvibe-verification");
  const binding = (key:string)=>`import {refinement,specification,source} from ${JSON.stringify(api)};
    export default {${key}:refinement(specification("../a.uv").claim("Demo.Claim"),source("../a.ts",{kind:"executable",export:"run"}))};`;
  const path = "refinements/a.refinement.ts";
  await f.put(path,binding("original"));
  assert.deepEqual((await buildVerificationPlan({projectRoot:f.root})).obligations.map(({key})=>key),["original"]);
  await f.put(path,binding("updated"));
  assert.deepEqual((await buildVerificationPlan({projectRoot:f.root})).obligations.map(({key})=>key),["updated"]);
});

test("tracked input symlink outside the project is rejected before verifier execution",async(t)=>{
  const f = await fixture(t);
  const outside = await mkdtemp(join(tmpdir(),"uv-state-external-"));
  t.after(()=>rm(outside,{recursive:true,force:true}));
  await writeFile(join(outside,"input.json"),"{}");
  await rm(join(f.root,"a.json"));
  await symlink(join(outside,"input.json"),join(f.root,"a.json"));
  let calls = 0;
  f.effect(()=>{calls++;});
  await assert.rejects(f.run(),/outside|escapes/i);
  assert.equal(calls,0);
});
