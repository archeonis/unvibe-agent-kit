import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks, syncBuiltinESMExports } from "node:module";
import { mkdtemp, mkdir, writeFile, readFile, rm, symlink } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { buildVerificationPlan, refinement, source, specification, readVerificationState, executeVerificationPlan, runVerifier, type Verifier } from "@archeonis/unvibe-verification";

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
  const plan = (onLoad?: (file:string)=>Promise<void>) => buildVerificationPlan({projectRoot:root,loadBindings:async (_,file)=>{
    await onLoad?.(file);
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
    f.version,f.setting]) {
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
  const malformedDetail = committed.replace('"verdict": "passed"','"detail": 1e400, "verdict": "passed"');
  for (const text of ["{",JSON.stringify({format:"old",records:{}}),malformedDetail]) {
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

test("a reused plan cannot hide a changed linked source",async(t)=>{
  const f = await fixture(t);
  await f.run();
  const before = await readFile(f.path,"utf8"), plan = await f.plan(), [a] = await f.view();
  f.effect(()=>f.put("a-domain.uv","module Domain type Value = String end type end module"));
  await assert.rejects(executeVerificationPlan({plan:async()=>plan,checkIds:[a.id]}),/changed during verification/i);
  assert.equal(await readFile(f.path,"utf8"),before);
  assert.equal((await readVerificationState(plan))[0].freshness,"stale");
});

test("a source changed after it was loaded in the final plan still prevents a state write",async(t)=>{
  const f = await fixture(t);
  await f.run();
  const before = await readFile(f.path,"utf8"), [a] = await f.view();
  let builds = 0;
  const plan = () => ++builds === 1 ? f.plan() : f.plan(async (file)=>{
    if (file === "refinements/b.refinement.ts") await f.put("a-domain.uv","module Domain type Value = String end type end module");
  });
  await assert.rejects(executeVerificationPlan({plan,checkIds:[a.id]}),/changed during verification/i);
  assert.equal(await readFile(f.path,"utf8"),before);
});

test("deleting support input stales only its check and overlapping globs ignore generated state",async(t)=>{
  const f = await fixture(t);
  const plan = async()=>{
    const original = await f.plan();
    const [a,b] = original.obligations;
    const [check] = a.verifiers;
    const verifier = check.verifier as Verifier;
    return {...original,obligations:[{...a,verifiers:[{...check,verifier:{...verifier,
      descriptor:{...verifier.descriptor,inputs:["*.json","a*.json"]}}}]},b]};
  };
  await executeVerificationPlan({plan});
  const initial = await readVerificationState(await plan());
  assert.deepEqual(initial.map(({freshness})=>freshness),["current","current"]);
  await rm(join(f.root,"a.json"));
  assert.deepEqual((await readVerificationState(await plan())).map(({freshness})=>freshness),["stale","current"]);
  await executeVerificationPlan({plan,checkIds:[initial[1].id]});
  await assert.rejects(executeVerificationPlan({plan,checkIds:[initial[0].id]}),/unavailable/);
});

test("binding imports refresh and shared executable edits invalidate their old evidence",async(t)=>{
  const f = await fixture(t);
  const api = import.meta.resolve("@archeonis/unvibe-verification");
  const path = "refinements/a.refinement.ts";
  const binding = (setting:number)=>`import {refinement,specification,source} from ${JSON.stringify(api)};
    import { verify } from "../helper.mts";
    const a = {descriptor:{id:"fixture-a",version:"1",capabilities:[{target:"executable",bases:["empirical"]}],inputs:["helper.mts"],settings:${setting}},verify};
    const b = {descriptor:{id:"fixture-b",version:"1",capabilities:[{target:"executable",bases:["empirical"]}],inputs:[]},result(){return {verdict:"passed",basis:"empirical"};},verify(){return this.result();}};
    export default {combined:refinement(specification("../a.uv").claim("Demo.Claim"),source("../a.ts",{kind:"executable",export:"run"}),{verifiers:{a,b}})};`;
  const helper = (verdict:string)=>f.put("helper.mts",`export function verify(){ return {verdict:${JSON.stringify(verdict)},basis:"empirical"}; }`);
  await helper("passed"); await f.put(path,binding(1));
  const plan = ()=>buildVerificationPlan({projectRoot:f.root,bindingFiles:[path]});
  await executeVerificationPlan({plan});
  await f.put(path,binding(1).replace('result(){return {verdict:"passed"','result(){return {verdict:"refuted"'));
  assert.deepEqual((await readVerificationState(await plan())).map(({freshness})=>freshness),["stale","stale"]);
  assert.equal((await executeVerificationPlan({plan}))[1].result?.verdict,"refuted");
  await helper("refuted");
  const [a] = await executeVerificationPlan({plan});
  assert.equal(a.result?.verdict,"refuted");
  await helper("passed");
  const [stale] = await readVerificationState(await plan());
  assert.equal(stale.freshness,"stale");
  assert.equal(stale.result?.verdict,"refuted");
});

test("retargeted specification import and newly matched subject prevent writes from a reused plan",async(t)=>{
  const f = await fixture(t);
  await f.put("new-domain.uv","module Domain type Value = String end type end module");
  const alias = join(f.root,"alias.uv");
  await symlink("a-domain.uv",alias);
  await f.put("a.uv",`import "./alias.uv"\nmodule Demo type Claim:point Int = 1 end type end module`);
  const build = () => buildVerificationPlan({projectRoot:f.root,bindingFiles:["refinements/a.refinement.ts"],loadBindings:async()=>({
    a:refinement(specification("../a.uv").claim("Demo.Claim"),source("../*.json"),{verifiers:{run:{descriptor:{id:"fixture",version:"1",inputs:[],capabilities:[{target:"source",bases:["static"]}]},
      async verify(){await effect();return {verdict:"passed",basis:"static"};}}}}),
  })});
  let effect:()=>Promise<unknown> = async()=>{};
  await executeVerificationPlan({plan:build});
  const saved = await readFile(f.path,"utf8"), reused = await build();
  assert.equal((await readVerificationState(reused))[0].freshness,"current","own state is excluded from a broad subject glob");
  effect = async()=>{await rm(alias);await symlink("new-domain.uv",alias);};
  await assert.rejects(executeVerificationPlan({plan:async()=>reused}),/changed during verification/);
  assert.equal(await readFile(f.path,"utf8"),saved);
  assert.equal((await readVerificationState(reused))[0].freshness,"stale");
  await rm(alias); await symlink("a-domain.uv",alias);
  effect = ()=>f.put("new.json","{}");
  await assert.rejects(executeVerificationPlan({plan:async()=>reused}),/changed during verification/);
  assert.equal(await readFile(f.path,"utf8"),saved);
});

for (const form of ["relative", "file URL", "absolute path"] as const) test(`retargeted ESM helper (${form}) invalidates even a reused binding plan`,async(t)=>{
  const f = await fixture(t), alias = join(f.root,"helper.mts");
  const api = import.meta.resolve("@archeonis/unvibe-verification");
  await f.put("first.mts",`export const verdict = "passed";`);
  await f.put("second.mts",`export const verdict = "refuted";`);
  await symlink("first.mts",alias);
  const binding = "refinements/a.refinement.ts";
  await f.put(binding,`import {refinement,specification,source} from ${JSON.stringify(api)};
    import {verdict} from ${JSON.stringify(form === "relative" ? "../helper.mts" : form === "absolute path" ? alias : pathToFileURL(alias).href)};
    export default {a:refinement(specification("../a.uv").claim("Demo.Claim"),source("../a.ts",{kind:"executable",export:"run"}),{
      verifiers:{x:{descriptor:{id:"x",version:"1",capabilities:[{target:"executable",bases:["empirical"]}],inputs:[]},verify(){return {verdict,basis:"empirical"};}}}})};`);
  const plan = ()=>buildVerificationPlan({projectRoot:f.root,bindingFiles:[binding]});
  const reused = await plan();
  await executeVerificationPlan({plan:async()=>reused});
  const before = await readFile(f.path,"utf8");
  let calls = 0;
  await assert.rejects(executeVerificationPlan({plan:async()=>{
    if (++calls === 2) { await rm(alias); await symlink("second.mts",alias); }
    return reused;
  }}),/changed during verification/);
  assert.equal((await readVerificationState(reused))[0].freshness,"stale");
  await assert.rejects(executeVerificationPlan({plan:async()=>reused}),/unavailable/);
  assert.equal(await readFile(f.path,"utf8"),before);
  assert.equal((await executeVerificationPlan({plan}))[0].result?.verdict,"refuted");
});

test("retargeting a binding entry invalidates a reused plan before state replacement",async(t)=>{
  const f = await fixture(t);
  const api = import.meta.resolve("@archeonis/unvibe-verification");
  for (const [file,verdict] of [["a","passed"],["b","refuted"]]) {
    await f.put(`refinements/${file}.refinement.ts`,`import {refinement,specification,source} from ${JSON.stringify(api)};
      export default {a:refinement(specification("../a.uv").claim("Demo.Claim"),source("../a.ts",{kind:"executable",export:"run"}),{
        verifiers:{x:{descriptor:{id:"x",version:"1",capabilities:[{target:"executable",bases:["empirical"]}],inputs:[]},verify(){return {verdict:${JSON.stringify(verdict)},basis:"empirical"};}}}})};`);
  }
  const requested = "refinements/link.refinement.ts", alias = join(f.root,requested);
  await symlink("a.refinement.ts",alias);
  const build = ()=>buildVerificationPlan({projectRoot:f.root,bindingFiles:[requested]});
  const inventory = await build(), reused = async()=>inventory;
  assert.equal((await executeVerificationPlan({plan:reused}))[0].result?.verdict,"passed");
  const saved = await readFile(f.path);
  let calls = 0;
  await assert.rejects(executeVerificationPlan({plan:async()=>{
    if (++calls === 2) { await rm(alias); await symlink("b.refinement.ts",alias); }
    return inventory;
  }}),/changed during verification/);
  assert.deepEqual(await readFile(f.path),saved);
  assert.equal((await readVerificationState(inventory))[0].freshness,"stale");
  assert.equal((await executeVerificationPlan({plan:build}))[0].result?.verdict,"refuted");
});

test("replacing a direct binding with a symlink to identical bytes rejects the old plan before execution",async(t)=>{
  const f = await fixture(t);
  for (const dir of ["original","other"]) await mkdir(join(f.root,"refinements",dir));
  const api = import.meta.resolve("@archeonis/unvibe-verification");
  const requested = "refinements/original/a.refinement.ts";
  const calls = join(f.root,"calls.txt");
  const body = `import {refinement,specification,source} from ${JSON.stringify(api)};
    import {appendFileSync} from 'node:fs';
    import {answer} from './answer.mts';
    export default {a:refinement(specification("../../a.uv").claim("Demo.Claim"),source("../../a.ts",{kind:"executable",export:"run"}),{
      verifiers:{x:{descriptor:{id:"x",version:"1",capabilities:[{target:"executable",bases:["empirical"]}],inputs:[]},verify(){appendFileSync(${JSON.stringify(calls)},'x');return {verdict:answer,basis:"empirical"};}}}})};`;
  await f.put(requested,body);
  await f.put("refinements/other/a.refinement.ts",body);
  await f.put("refinements/original/answer.mts",`export const answer = "passed";`);
  await f.put("refinements/other/answer.mts",`export const answer = "refuted";`);
  const build = ()=>buildVerificationPlan({projectRoot:f.root,bindingFiles:[requested]});
  const inventory = await build(), reused = async()=>inventory;
  assert.equal((await executeVerificationPlan({plan:reused}))[0].result?.verdict,"passed");
  const saved = await readFile(f.path);
  await rm(join(f.root,requested));
  await symlink("../other/a.refinement.ts",join(f.root,requested));
  assert.equal((await readVerificationState(inventory))[0].freshness,"stale");
  await assert.rejects(executeVerificationPlan({plan:reused}),/unavailable/);
  assert.deepEqual(await readFile(f.path),saved);
  assert.equal(await readFile(calls,"utf8"),"x","stale verifier was not called");
  assert.equal((await executeVerificationPlan({plan:build}))[0].result?.verdict,"refuted");
});

test("re-export resolution drift invalidates evidence even with the same canonical files",async(t)=>{
  const f = await fixture(t);
  await f.put("a.ts",`export { selected as run } from './alias.mts'; export { base as selected } from './b.mts'; export const base=1;`);
  await f.put("b.mts",`export { base as selected } from './a.ts'; export const base=2;`);
  const alias = join(f.root,"alias.mts");
  await symlink("b.mts",alias);
  const inventory = await f.plan(), reused = async()=>inventory;
  await executeVerificationPlan({plan:reused});
  const saved = await readFile(f.path), [a] = await f.view();
  f.effect(async()=>{ await rm(alias); await symlink("a.ts",alias); });
  await assert.rejects(executeVerificationPlan({plan:reused,checkIds:[a.id]}),/changed during verification/);
  const fresh = await f.plan();
  assert.deepEqual(fresh.obligations[0].subject?.files,inventory.obligations[0].subject?.files);
  assert.equal((await readVerificationState(fresh))[0].freshness,"stale");
  assert.deepEqual(await readFile(f.path),saved);
});

test("a support path becoming a directory does not block an independent check",async(t)=>{
  const f = await fixture(t);
  await f.run();
  const [a,b] = await f.view();
  await rm(join(f.root,"a.json")); await mkdir(join(f.root,"a.json"));
  const stale = {...a,freshness:"stale"};
  assert.deepEqual(await f.view(),[stale,b]);
  assert.equal((await f.run([b.id]))[1].freshness,"current");
  assert.deepEqual((await f.view())[0],stale);
  await assert.rejects(f.run([a.id]),/unavailable/);
});

test("a subject becoming a directory does not block an independent check before or during a run",async(t)=>{
  const f = await fixture(t);
  await f.run();
  const [a,b] = await f.view();
  const directory = async()=>{await rm(join(f.root,"b.ts"));await mkdir(join(f.root,"b.ts"));};
  f.effect(directory);
  const [updated,unavailable] = await f.run([a.id]);
  assert.equal(updated.freshness,"current");
  assert.deepEqual(unavailable,{...b,freshness:"stale"});
  assert.deepEqual(await f.view(),[updated,unavailable]);
  f.effect(()=>{});
  assert.deepEqual(await f.run([a.id]),[updated,unavailable]);
  await assert.rejects(f.run([b.id]),/unavailable/);
});

test("a non-directory component of a support path only stales its own check",async(t)=>{
  const f = await fixture(t);
  await mkdir(join(f.root,"support"));
  await f.put("support/a.json","{}");
  const plan = async()=>{
    const inventory = await f.plan(), [a,b] = inventory.obligations;
    const [check] = a.verifiers;
    const verifier = check.verifier as Verifier;
    return {...inventory,obligations:[{...a,verifiers:[{...check,verifier:{...verifier,
      descriptor:{...verifier.descriptor,inputs:["support/a.json"]}}}]},b]};
  };
  const [a,b] = await executeVerificationPlan({plan});
  await rm(join(f.root,"support"),{recursive:true}); await f.put("support","not a directory");
  const [old,independent] = await readVerificationState(await plan());
  assert.deepEqual(old,{...a,freshness:"stale"});
  assert.deepEqual(independent,b);
  assert.deepEqual(await executeVerificationPlan({plan,checkIds:[b.id]}),[old,b]);
});

test("T04-01: glob stat availability and exclusions are check-local",async(t)=>{
  const f = await fixture(t);
  await mkdir(join(f.root,"support"));
  await f.put("support/a.json","{}");
  await f.put("support/ignore.json","{}");
  const plan = async()=>{
    const inventory = await f.plan(), [a,b] = inventory.obligations;
    const [check] = a.verifiers;
    const verifier = check.verifier as Verifier;
    return {...inventory,obligations:[{...a,verifiers:[{...check,verifier:{...verifier,
      descriptor:{...verifier.descriptor,inputs:["support/*.json","!support/ignore.json"]}}}]},b]};
  };
  const [a,b] = await executeVerificationPlan({plan});
  let calls = 0, code: string | undefined;
  f.effect(()=>{calls++;});
  const stat = fs.statSync;
  const patch = t.mock.method(fs,"statSync",(path:fs.PathLike,...args:unknown[])=>{
    if (path === join(f.root,"support/ignore.json")) throw Object.assign(new Error("Excluded match was statted"),{code:"ENOENT"});
    if (path === join(f.root,"support/a.json") && code) throw Object.assign(new Error(code),{code});
    return Reflect.apply(stat,fs,[path,...args]);
  });
  syncBuiltinESMExports();
  try {
    assert.deepEqual(await readVerificationState(await plan()),[a,b]);
    for (code of ["ENOENT","ENOTDIR"]) {
      const stale = {...a,freshness:"stale"};
      assert.deepEqual(await readVerificationState(await plan()),[stale,b]);
      assert.deepEqual(await executeVerificationPlan({plan,checkIds:[b.id]}),[stale,b]);
      await assert.rejects(executeVerificationPlan({plan,checkIds:[a.id]}),/unavailable/);
    }
    assert.equal(calls,0);
    code = "EIO";
    await assert.rejects(async()=>readVerificationState(await plan()),{code:"EIO"});
  } finally { patch.mock.restore();syncBuiltinESMExports(); }
});

test("T04-02: reused resolution retains hard scope errors before dispatch and at commit",async(t)=>{
  const f = await fixture(t);
  await f.put("b.ts",`export { run } from './leaf.js';`);
  await f.put("leaf.js",`export const run = () => 1;`);
  const outside = await mkdtemp(join(tmpdir(),"uv-scope-"));
  t.after(()=>rm(outside,{recursive:true,force:true}));
  const target = join(outside,"leaf.ts"), preferred = join(f.root,"leaf.ts");
  await writeFile(target,`export const run = () => 2;`);
  const inventory = await f.plan(), reused = async()=>inventory;
  const [a] = await executeVerificationPlan({plan:reused});
  const saved = await readFile(f.path);
  let calls = 0;
  f.effect(()=>{calls++;});
  await symlink(target,preferred);
  await assert.rejects(readVerificationState(inventory),/escapes project/);
  await assert.rejects(executeVerificationPlan({plan:reused,checkIds:[a.id]}),/escapes project/);
  assert.equal(calls,0);
  await rm(preferred);
  f.effect(async()=>{calls++;await symlink(target,preferred);});
  await assert.rejects(executeVerificationPlan({plan:reused,checkIds:[a.id]}),/changed during verification|escapes project/);
  assert.equal(calls,1);
  assert.deepEqual(await readFile(f.path),saved);
});

test("T04-03/04: export fallback skips directories and unavailable dispatch never calls the verifier",async(t)=>{
  const f = await fixture(t);
  await f.put("a.ts",`export { run } from './leaf.js';`);
  await f.put("leaf.js",`export const run = () => 1;`);
  await mkdir(join(f.root,"leaf.ts"));
  let calls = 0;
  f.effect(()=>{calls++;});
  const plan = ()=>f.plan();
  let [a] = (await plan()).obligations;
  assert.deepEqual(a.subject?.files,["a.ts","leaf.js"]);
  const originalCheck = a.verifiers[0];
  assert.equal((await executeVerificationPlan({plan,checkIds:[originalCheck.id]}))[0].freshness,"current");
  await rm(join(f.root,"leaf.js"));
  [a] = (await plan()).obligations;
  assert.equal(a.subject?.unavailable,true);
  assert.deepEqual(await runVerifier(a,originalCheck,{projectRoot:f.root}),{
    verdict:"inconclusive",basis:"none",reason:"Selected subject is unavailable",
  });
  assert.equal(calls,1);
  await f.put("leaf.js",`export const run = () => 1;`);
  [a] = (await plan()).obligations;
  assert.equal((await runVerifier(a,originalCheck,{projectRoot:f.root})).verdict,"passed");
  assert.equal(calls,2);
});

test("T04-05: recursive subject glob selects regular descendants, not directories",async(t)=>{
  const f = await fixture(t);
  await mkdir(join(f.root,"src/nested"),{recursive:true});
  await f.put("src/nested/file.ts","export const value = 1;");
  const plan = ()=>buildVerificationPlan({projectRoot:f.root,loadBindings:async(_,file)=>{
    if (file.includes("/b.")) return {b:refinement(specification("../b.uv").claim("Demo.Claim"),source("../b.ts"))};
    const check = (target:"source"):Verifier=>({descriptor:{id:"fixture",version:"1",inputs:[],capabilities:[{target,bases:["static"]}]},
      verify(){return {verdict:"passed",basis:"static"};}});
    return {a:refinement(specification("../a.uv").claim("Demo.Claim"),source("../src/**/*"),{verifiers:{run:check("source")}}),
      control:refinement(specification("../a.uv").claim("Demo.Claim"),source("../a.ts"),{verifiers:{run:check("source")}})};
  }});
  assert.deepEqual((await plan()).obligations[0].subject?.files,["src/nested/file.ts"]);
  const [a,b] = await executeVerificationPlan({plan});
  assert.equal(a.freshness,"current");
  await rm(join(f.root,"src/nested/file.ts"));
  assert.deepEqual(await executeVerificationPlan({plan,checkIds:[b.id]}),[{...a,freshness:"stale"},b]);
});

test("T04-06: signed zero distinguishes settings and invalidates a selected run",async(t)=>{
  const f = await fixture(t);
  let value = -0, changeDuring = false;
  const check = (settings:number):Verifier=>({descriptor:{id:"fixture",version:"1",settings,inputs:[],
    capabilities:[{target:"executable",bases:["empirical"]}]},verify(){
      const verdict = Object.is(settings,-0) ? "passed" : "refuted";
      if (changeDuring) value = 0;
      return {verdict,basis:"empirical"};
    }});
  const plan = ()=>buildVerificationPlan({projectRoot:f.root,bindingFiles:["refinements/a.refinement.ts"],loadBindings:async()=>({
    a:refinement(specification("../a.uv").claim("Demo.Claim"),source("../a.ts",{kind:"executable",export:"run"}),{
      verifiers:{one:check(value),two:check(1)},
    }),
  })});
  const [a,b] = await executeVerificationPlan({plan});
  const saved = await readFile(f.path);
  value = 0;
  assert.deepEqual(await readVerificationState(await plan()),[{...a,freshness:"stale"},b]);
  value = -0; changeDuring = true;
  await assert.rejects(executeVerificationPlan({plan,checkIds:[a.id]}),/changed during verification/);
  assert.deepEqual(await readFile(f.path),saved);
});

test("T04-07: planner rejects binding bytes observed only by the actual module loader",async(t)=>{
  const f = await fixture(t);
  const api = import.meta.resolve("@archeonis/unvibe-verification");
  const file = "refinements/a.refinement.ts", absolute = join(f.root,file);
  const body = `import {refinement,specification,source} from ${JSON.stringify(api)};
    export default {a:refinement(specification("../a.uv").claim("Demo.Claim"),source("../a.ts",{kind:"executable",export:"run"}),{
      verifiers:{x:{descriptor:{id:"x",version:"1",inputs:[],capabilities:[{target:"executable",bases:["empirical"]}]},verify(){return {verdict,basis:"empirical"};}}}})};`;
  const stable = `const verdict = 'passed';\n${body}`;
  const alternate = `import {writeFileSync} from 'node:fs';
    const verdict = 'refuted'; writeFileSync(${JSON.stringify(absolute)},${JSON.stringify(stable)});\n${body}`;
  await f.put(file,stable);
  const plan = ()=>buildVerificationPlan({projectRoot:f.root,bindingFiles:[file]});
  assert.equal((await executeVerificationPlan({plan}))[0].result?.verdict,"passed");
  const saved = await readFile(f.path);
  let changed = false;
  const hook = registerHooks({resolve(specifier,context,next){
    if (!changed && specifier.startsWith(pathToFileURL(absolute).href+"?")) {
      fs.writeFileSync(absolute,alternate);
      changed = true;
    }
    return next(specifier,context);
  }});
  try { await assert.rejects(executeVerificationPlan({plan}),/Loaded binding bytes differ/); }
  finally { hook.deregister(); }
  assert.equal(changed,true);
  assert.equal(await readFile(absolute,"utf8"),stable);
  assert.deepEqual(await readFile(f.path),saved);
});

test("FA-02: unsupported and unselected snapshot hooks are never invoked",async(t)=>{
  const f=await fixture(t);
  const [a,b]=await executeVerificationPlan({plan:()=>f.plan()});
  let calls=0;
  const plan=async(unsupported:boolean)=>{
    const plan=await f.plan(), [first,second]=plan.obligations;
    const [check]=first.verifiers;
    const plugin=check.verifier as Verifier;
    const verifier:Verifier={...plugin,descriptor:unsupported ? {...plugin.descriptor,capabilities:[{target:"source",bases:["static"]}]} : plugin.descriptor,
      snapshotInputs(){calls++;throw Error("Snapshot unavailable");}, verify(){calls++;throw Error("Unexpected invocation");}};
    return {...plan,obligations:[{...first,verifiers:[{...check,verifier}]},second]};
  };
  assert.deepEqual((await executeVerificationPlan({plan:()=>plan(true),checkIds:[a.id]}))[0].result,{verdict:"inconclusive",basis:"none",reason:"Verifier does not support this obligation target"});
  const records=async()=>JSON.parse(await readFile(f.path,"utf8")).records;
  const saved=(await records())[a.id];
  const rows=await executeVerificationPlan({plan:()=>plan(false),checkIds:[b.id]});
  assert.deepEqual(rows[1],b);
  assert.deepEqual((await records())[a.id],saved);
  assert.equal(calls,0);
  const bytes=await readFile(f.path);
  await assert.rejects(executeVerificationPlan({plan:()=>plan(false),checkIds:[a.id]}),/Snapshot unavailable/);
  assert.equal(calls,1);
  assert.deepEqual(await readFile(f.path),bytes);
});

test("FA-04: ambiguous current-format state never dispatches or replaces bytes",async(t)=>{
  const f=await fixture(t);
  const [a]=await executeVerificationPlan({plan:()=>f.plan()});
  const stored=JSON.parse(await readFile(f.path,"utf8"));
  const id=JSON.stringify(a.id), pass=JSON.stringify(stored.records[a.id]);
  const fail=pass.replace('"verdict":"passed"','"verdict":"refuted"');
  assert.notEqual(pass,fail);
  let calls=0; f.effect(()=>{calls++;});
  for(const records of [
    `${id}:${pass},${id}:${fail}`,`${id}:${fail},${id}:${pass}`,
    `${id}:${pass.replace('"verdict":"passed"','"verdict":"refuted","verdict":"passed"')}`,
    `${id}:${pass.replace('"verdict":"passed"','"verdict":"passed","verdict":"refuted"')}`,
  ]) {
    const bytes=Buffer.from(`{"format":${JSON.stringify(stored.format)},"revision":${JSON.stringify(stored.revision)},"records":{${records}}}`);
    await writeFile(f.path,bytes);
    await assert.rejects(async()=>readVerificationState(await f.plan()),/Invalid or unsupported/);
    await assert.rejects(executeVerificationPlan({plan:()=>f.plan()}),/Invalid or unsupported/);
    assert.deepEqual(await readFile(f.path),bytes);
  }
  assert.equal(calls,0);
});

test("corrupt UTF-8 in otherwise valid state is rejected without replacing its bytes",async(t)=>{
  const f = await fixture(t);
  await f.run();
  const state = await readFile(f.path,"utf8");
  const [before,after] = state.replace('"verdict": "passed"','"reason": "BAD_BYTE", "verdict": "passed"').split("BAD_BYTE");
  const bytes = Buffer.concat([Buffer.from(before),Buffer.from([0xff]),Buffer.from(after)]);
  await writeFile(f.path,bytes);
  await assert.rejects(f.view(),/corrupt|invalid/i);
  await assert.rejects(f.run(),/corrupt|invalid/i);
  assert.deepEqual(await readFile(f.path),bytes);
});

test("a local package-import alias cannot silently produce untracked binding evidence",async(t)=>{
  const f = await fixture(t);
  await f.put("package.json",JSON.stringify({type:"module",imports:{"#helper":"./helper.mts"}}));
  await f.put("helper.mts","export const value = 1;");
  const binding = "refinements/a.refinement.ts";
  await f.put(binding,`import {value} from "#helper"; export default {value};`);
  await assert.rejects(buildVerificationPlan({projectRoot:f.root,bindingFiles:[binding]}),/Unsupported project-local module reference: #helper/);
  await assert.rejects(readFile(f.path),{code:"ENOENT"});
});

test("normalized settings are independent when two checks share one unchanged binding file",async(t)=>{
  const f = await fixture(t);
  const binding = "refinements/a.refinement.ts";
  const bytes = await readFile(join(f.root,binding));
  let setting = 1;
  const check = (settings:number):Verifier=>({descriptor:{id:"fixture",version:"1",settings,inputs:[],
    capabilities:[{target:"executable",bases:["empirical"]}]},verify(){return {verdict:"passed",basis:"empirical"};}});
  const plan = ()=>buildVerificationPlan({projectRoot:f.root,bindingFiles:[binding],loadBindings:async()=>({
    a:refinement(specification("../a.uv").claim("Demo.Claim"),source("../a.ts",{kind:"executable",export:"run"}),{
      verifiers:{one:check(setting),two:check(1)},
    }),
  })});
  await executeVerificationPlan({plan});
  setting++;
  assert.deepEqual((await readVerificationState(await plan())).map(({freshness})=>freshness),["stale","current"]);
  assert.deepEqual(await readFile(join(f.root,binding)),bytes);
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
