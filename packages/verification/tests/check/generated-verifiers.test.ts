import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import fc from "fast-check";
import { buildVerificationPlan, executeVerificationPlan, readVerificationState, refinement, runVerifier, source, specification, type Verifier } from "@archeonis/unvibe-verification";
import { properties } from "@archeonis/unvibe-verification/property";
import { modelBased } from "@archeonis/unvibe-verification/model";

async function fixture(t:TestContext) {
  const root = await mkdtemp(join(tmpdir(),"uv-generated-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"refinements"));
  await writeFile(join(root,"refinements/main.refinement.ts"),"export default {};");
  await cp(new URL("../../../language/stdlib/",import.meta.url),join(root,"stdlib"),{recursive:true});
  await writeFile(join(root,"impl.mts"),`export const good = (n:bigint)=>n+1n;
    export const wrong = (n:bigint)=>n+2n;
    export const mixed = (n:bigint)=>n === 0n ? new Date(0) : n+2n;
    export const partial = (n:bigint)=>n === 0n ? new Date(0) : n+1n;
    export const partialWallet = () => (n:bigint) => n === 0n ? undefined : n;
    export const mixedWallet = () => (n:bigint) => n === 0n ? undefined : n+1n;
    export function wallet() { let total=0n; return (amount:bigint)=>total+=amount; }
    export function brokenWallet() { let total=0n; return (amount:bigint)=>total+=total===0n ? amount : amount+1n; }`);
  await writeFile(join(root,"main.uv"),`import "stdlib/behavior.uv"
    module Demo requires Behavior.ValidLTS end requires
    type Inc(n:Int):point Int = n+1 end type
    type Withdraw(balance:Restricted(Int,n=>n>=0),amount:Restricted(Int,n=>n>=0 and n<=balance)):point Int = balance-amount end type
    type Quoted(q:Quote(Int)):point Int = 0 end type
    type Idle:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Int),Quote(Int)) = record
      nodes:set[0],initial:set[0],terminal:set[0],labels:set[],inputLabels:set[],edges:set[] end record end type
    type Inadmissible(n:Restricted(Int,n=>n<0 and n>=0)):point Int = n end type
    type Choice:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Int),Quote(Int)) = record
      nodes:set[0,1], initial:set[0], terminal:set[1], labels:set["go"],inputLabels:set["go"],
      edges:set[
        record source:0,target:1,observation:Variant("Visible",record label:"go",input:0,output:0 end record) end record,
        record source:0,target:1,observation:Variant("Visible",record label:"go",input:1,output:1 end record) end record
      ] end record end type
    type Wallet:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Int),Quote(Int)) = record
      nodes:set[0,1,2], initial:set[0], terminal:set[2], labels:set["deposit"],inputLabels:set["deposit"],
      edges:set[
        record source:0,target:1,observation:Variant("Visible",record label:"deposit",input:1,output:1 end record) end record,
        record source:1,target:2,observation:Variant("Visible",record label:"deposit",input:1,output:2 end record) end record
      ] end record end type
    end module`);
  const run = async (name:string,impl:string,verifier:Verifier, dispatchRoot = root)=>{
    const {obligations:[binding]} = await buildVerificationPlan({projectRoot:root,loadBindings:async()=>({
      check:refinement(specification("../main.uv").claim(`Demo.${name}`),source("../impl.mts",{kind:"executable",export:impl}),{verifiers:{run:verifier}}),
    })});
    return runVerifier(binding,binding.verifiers[0],{projectRoot:dispatchRoot});
  };
  return {root,run,edit: (text:string)=>writeFile(join(root,"impl.mts"),text), helper:(text:string)=>writeFile(join(root,"helper.mts"),text)};
}

test("property verifier reports a replayable shrunk generated counterexample",async(t)=>{
  const {run} = await fixture(t), options = {runs:15,seed:42};
  const passed = await run("Inc","good",properties(options));
  assert.equal(passed.verdict,"passed"); assert.equal(passed.basis,"empirical");
  const first = await run("Inc","wrong",properties(options));
  assert.equal(first.verdict,"refuted");
  const detail = first.detail as {seed:number;path:string;args:string[];shrinks:number};
  assert.ok(detail.shrinks > 0);
  assert.ok(detail.args.length && detail.path);
  const replay = await run("Inc","wrong",properties({...options,seed:detail.seed,path:detail.path}));
  assert.equal(replay.verdict,"refuted");
  assert.deepEqual((replay.detail as typeof detail).args,detail.args);
  const absent = await run("Inadmissible","good",properties({...options,samples:30}));
  assert.equal(absent.verdict,"inconclusive");
});

test("model verifier drives a real multi-step implementation and replays with a fresh reset",async(t)=>{
  const {run} = await fixture(t), options = {runs:15,seed:19,maxSteps:8};
  let resets = 0, multiStep = false;
  const driver = (missing = false) => (factory:()=>unknown)=>({
    reset() { resets++; return factory() as (n:bigint)=>bigint; },
    execute(real:(n:bigint)=>bigint,{input}:{input:unknown}) {
      assert.equal(typeof input,"bigint");
      const output = real(input);
      if (output === 2n) multiStep = true;
      if (missing) return undefined as never;
      return {output};
    },
  });
  const good = await run("Wallet","wallet",modelBased(driver(),options));
  assert.equal(good.verdict,"passed"); assert.equal(good.basis,"empirical"); assert.equal(multiStep,true);
  const first = await run("Wallet","brokenWallet",modelBased(driver(),options));
  assert.equal(first.verdict,"refuted");
  const detail = first.detail as {seed:number;path:string;trace:string[];shrinks:number};
  assert.ok(detail.shrinks > 0);
  assert.equal(detail.trace.length,2);
  const before = resets;
  const replay = await run("Wallet","brokenWallet",modelBased(driver(),{...options,seed:detail.seed,path:detail.path}));
  assert.equal(replay.verdict,"refuted");
  assert.deepEqual((replay.detail as typeof detail).trace,detail.trace);
  assert.ok(resets > before);
  assert.equal((await run("Wallet","wallet",modelBased(driver(true),options))).verdict,"inconclusive");
});

test("unavailable candidates do not replace replayable property or model violations",async(t)=>{
  const {run} = await fixture(t);
  const options = {runs:12,seed:42,bounds:{min:0n,max:1n}};
  const point = await run("Inc","mixed",properties(options));
  assert.equal(point.verdict,"refuted");
  const failure = point.detail as {seed:number;path:string;args:string[]};
  const replay = await run("Inc","mixed",properties({...options,seed:failure.seed,path:failure.path}));
  assert.equal(replay.verdict,"refuted");
  assert.deepEqual((replay.detail as typeof failure).args,failure.args);
  const driver = (impl:()=>unknown)=>({reset:()=>impl() as (n:bigint)=>bigint|undefined,execute(real:(n:bigint)=>bigint|undefined,{input}:{input:unknown}) {
    assert.equal(typeof input,"bigint");
    const result = real(input);
    return result === undefined ? undefined as never : {output:result};
  }});
  const model = await run("Choice","mixedWallet",modelBased(driver,{runs:12,seed:42,maxSteps:4}));
  assert.equal(model.verdict,"refuted");
  const trace = model.detail as {seed:number;path:string;trace:string[]};
  const rerun = await run("Choice","mixedWallet",modelBased(driver,{runs:12,seed:trace.seed,path:trace.path,maxSteps:4}));
  assert.equal(rerun.verdict,"refuted");
  assert.deepEqual((rerun.detail as typeof trace).trace,trace.trace);
  assert.equal((await run("Inc","partial",properties(options))).verdict,"inconclusive");
  assert.equal((await run("Choice","partialWallet",modelBased(driver,{runs:12,seed:42,maxSteps:4}))).verdict,"inconclusive");
});

for (const form of ["relative", "file URL", "absolute path"] as const) test(`deferred imports (${form}) use the selected execution generation under a symlink root`,async(t)=>{
  const {root,run,edit,helper} = await fixture(t);
  const dir = await mkdtemp(join(tmpdir(),"uv-generated-alias-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const alias = join(dir,"project");
  await symlink(root,alias);
  const path = join(alias,"helper.mts");
  const specifier = form === "relative" ? "./helper.mts" : form === "absolute path" ? path : pathToFileURL(path).href;
  await edit(`export const good = async (n:bigint) => (await import(${JSON.stringify(specifier)})).step(n);`);
  await helper(`export const step = (n:bigint)=>n+1n;`);
  const testFactory = properties({runs:1,seed:42,inputs:["helper.mts"]});
  assert.equal((await run("Inc","good",properties({runs:1,seed:42}),alias)).verdict,"inconclusive");
  assert.equal((await run("Inc","good",testFactory,alias)).verdict,"passed");
  await helper(`export const step = (n:bigint)=>n+2n;`);
  assert.equal((await run("Inc","good",testFactory,alias)).verdict,"refuted");
});

test("deferred imports in a binding-defined model driver share execution scope",async(t)=>{
  const {root,helper} = await fixture(t);
  const api = import.meta.resolve("@archeonis/unvibe-verification"), modelApi = import.meta.resolve("@archeonis/unvibe-verification/model");
  const binding = (inputs:readonly string[])=>writeFile(join(root,"refinements/main.refinement.ts"),`import {refinement,specification,source} from ${JSON.stringify(api)};
    import {modelBased} from ${JSON.stringify(modelApi)};
    const driver = (factory) => ({reset(){return factory();},async execute(real,{input}){
      const {observe} = await import('../helper.mts'); return {output:observe(real(input))};
    }});
    export default {wallet:refinement(specification('../main.uv').claim('Demo.Wallet'),source('../impl.mts',{kind:'executable',export:'wallet'}),{
      verifiers:{model:modelBased(driver,{runs:10,seed:42,maxSteps:5,inputs:${JSON.stringify(inputs)}})}})};
  `);
  const run = async()=>{
    const {obligations:[binding]} = await buildVerificationPlan({projectRoot:root});
    return runVerifier(binding,binding.verifiers[0],{projectRoot:root});
  };
  await helper(`export const observe = (n:bigint)=>n;`);
  await binding([]);
  const undeclared = await run();
  assert.equal(undeclared.verdict,"inconclusive"); assert.equal(undeclared.basis,"none");
  await binding(["helper.mts"]);
  assert.equal((await run()).verdict,"passed");
  await helper(`export const observe = (n:bigint)=>n+1n;`);
  assert.equal((await run()).verdict,"refuted");
});

test("T06-01: declared executable and driver helpers participate in persisted freshness",async(t)=>{
  const {root,edit,helper} = await fixture(t);
  const path = join(root,"helper.mts"), alternate = join(root,"alternate.mts");
  const api = import.meta.resolve("@archeonis/unvibe-verification");
  const propertyApi = import.meta.resolve("@archeonis/unvibe-verification/property");
  const modelApi = import.meta.resolve("@archeonis/unvibe-verification/model");
  await edit(`export const good = async (n:bigint)=>(await import('./helper.mts')).step(n);
    export const independent = (n:bigint)=>n+1n; export const wallet = ()=>{let value=0n; return (n:bigint)=>value+=n;};`);
  await writeFile(join(root,"refinements/main.refinement.ts"),`import {refinement,specification,source} from ${JSON.stringify(api)};
    import {properties} from ${JSON.stringify(propertyApi)};import {modelBased} from ${JSON.stringify(modelApi)};
    const driver = (factory) => ({reset(){return factory();},async execute(real,{input}){
      return {output:(await import('../helper.mts')).observe(real(input))}; }});
    const bind = (claim,name,verifier)=>refinement(specification('../main.uv').claim('Demo.'+claim),source('../impl.mts',{kind:'executable',export:name}),{verifiers:{run:verifier}});
    export default {a:bind('Inc','good',properties({runs:1,inputs:['helper.mts']})),b:bind('Wallet','wallet',modelBased(driver,{runs:1,inputs:['helper.mts']})),
      c:bind('Inc','independent',properties({runs:1}))};`);
  const good = `export const step=(n)=>n+1n, observe=(n)=>n;`;
  const bad = `export const step=(n)=>n+2n, observe=(n)=>n+1n;`;
  await helper(good); await writeFile(alternate,bad);
  const plan = ()=>buildVerificationPlan({projectRoot:root});
  const verdicts = async()=> (await executeVerificationPlan({plan})).map(({result})=>result?.verdict);
  const states = async()=> (await readVerificationState(await plan())).map(({freshness})=>freshness);
  assert.deepEqual(await verdicts(),["passed","passed","passed"]);
  await helper(bad);
  assert.deepEqual(await states(),["stale","stale","current"]);
  assert.deepEqual(await verdicts(),["refuted","refuted","passed"]);
  await rm(path); await writeFile(join(root,"working.mts"),good); await symlink("working.mts",path);
  assert.deepEqual(await verdicts(),["passed","passed","passed"]);
  await rm(path); await symlink("alternate.mts",path);
  assert.deepEqual(await states(),["stale","stale","current"]);
  assert.deepEqual(await verdicts(),["refuted","refuted","passed"]);
  const lock=join(root,"unvibe-verification.lock.json"), before=await readFile(lock);
  await rm(path);
  await helper(`import {writeFileSync} from 'node:fs'; export const observe=(n)=>n;
    export const step=(n)=>{writeFileSync(${JSON.stringify(path)},${JSON.stringify(good)});return n+1n;};`);
  const [a] = await readVerificationState(await plan());
  await assert.rejects(executeVerificationPlan({plan,checkIds:[a.id]}),/changed during verification/);
  assert.deepEqual(await readFile(lock),before);
});

test("T06-02: mismatched re-export substitutions never produce empirical evidence",async(t)=>{
  const {root,run,edit} = await fixture(t);
  await edit(`export { step as good } from './step.mjs';`);
  await writeFile(join(root,"step.mts"),`export const step=(n)=>n+2n;`);
  for (const twin of [false,true]) {
    if (twin) await writeFile(join(root,"step.mjs"),`export const step=(n)=>n+1n;`);
    const result = await run("Inc","good",properties({runs:1,inputs:twin ? ["step.mjs"] : []}));
    assert.equal(result.verdict,"inconclusive"); assert.equal(result.basis,"none");
  }
});

test("T06-03: observable generation URLs are unsupported, including in helpers",async(t)=>{
  const {root,run,edit,helper} = await fixture(t);
  const file=join(root,"impl.mts");
  const direct = (query:string)=>execFileSync(process.execPath,["--input-type=module","-e",
    `const m=await import(${JSON.stringify(pathToFileURL(file).href+query)}); console.log(String(await m.good(1n)));`],{encoding:"utf8"}).trim();
  await edit(`export const good=(n)=>new URL(import.meta.url).search ? n+1n : n+2n;`);
  assert.equal(direct(""),"3");
  assert.equal((await run("Inc","good",properties({runs:1}))).verdict,"inconclusive");
  await edit(`export {step as good} from './helper.mts?application=yes';`);
  // Deliberate application queries reach the runtime intact, but URL-sensitive
  // helper code cannot give generated evidence under a generation URL.
  await helper(`export const step=(n)=>new URL(import.meta.url).searchParams.has('application') ? n+2n : n+1n;`);
  assert.equal(direct(""),"3");
  await edit(`export const good=async(n)=>(await import('./helper.mts?application=yes')).step(n);`);
  const check = properties({runs:1,inputs:["helper.mts"]});
  assert.equal((await run("Inc","good",check)).verdict,"inconclusive");
  await helper(`let count=0n; export const tick=()=>++count;`);
  await edit(`export const good=async(n)=>{const a=await import('./helper.mts?one'),b=await import('./helper.mts?two');return n+a.tick()+b.tick()-1n;}`);
  assert.equal(direct(""),"2");
  assert.equal((await run("Inc","good",check)).verdict,"passed");
});

test("T06-04: a state-dependent shrink is not reported as replayable",async(t)=>{
  const {root,run,edit} = await fixture(t);
  const log = join(root,"calls.txt");
  await edit(`import {appendFileSync} from 'node:fs'; let call=0;
    export function good(n){appendFileSync(${JSON.stringify(log)},String(n));call++;return n+((call===1&&n===1n)||(call===2&&n===0n)?2n:1n);}`);
  const options = {runs:1,seed:0,bounds:{min:0n,max:1n}};
  const result = await run("Inc","good",properties(options));
  assert.equal(await readFile(log,"utf8"),"100");
  assert.equal(result.verdict,"inconclusive"); assert.equal(result.basis,"none");
  assert.match(result.reason ?? "",/did not replay/);
});

test("T06-05: local CommonJS cannot supply stale generated evidence",async(t)=>{
  const {root,run,edit} = await fixture(t);
  const helper = join(root,"helper.cjs"), check = properties({runs:1,inputs:["helper.cjs"]});
  await edit(`export const good=async(n)=>(await import('./helper.cjs')).default(n);`);
  for (const increment of [1,2]) {
    await writeFile(helper,`module.exports=(n)=>n+${increment}n;`);
    assert.equal((await run("Inc","good",check)).verdict,"inconclusive");
  }
  await edit(`import {createRequire} from 'node:module'; const load=createRequire(${JSON.stringify(join(root,"impl.mts"))});
    export const good=(n)=>load('./helper.cjs')(n);`);
  assert.equal((await run("Inc","good",check)).verdict,"inconclusive");
});

test("T06-06: withdrawal admission, unsupported shape and idle model through public adapters",async(t)=>{
  const {root,run,edit} = await fixture(t);
  const log = join(root,"withdrawals.txt");
  await edit(`import {appendFileSync} from 'node:fs';
    const observe=(b,a)=>appendFileSync(${JSON.stringify(log)},String(b)+','+String(a)+String.fromCharCode(10));
    export function good(b,a){observe(b,a);return b-a;}
    export function wrong(b,a){observe(b,a);return b-a+1n;}
    export function unavailable(){appendFileSync(${JSON.stringify(log)},'unexpected');return 0n;}
    export function idle(){return {};}`);
  const options = {seed:0,runs:20,bounds:{min:-10n,max:10n}};
  const pass = await run("Withdraw","good",properties(options));
  assert.equal(pass.verdict,"passed"); assert.equal(pass.basis,"empirical");
  const first = await run("Withdraw","wrong",properties(options));
  assert.equal(first.verdict,"refuted");
  const detail = first.detail as {args:string[];seed:number;path:string;shrinks:number};
  const zero = '["unvibe-point-v1",["int","0"]]';
  assert.deepEqual(detail.args,[zero,zero]); assert.ok(detail.shrinks > 0);
  assert.match(first.reason ?? "",/result 1 differs from the specification's 0/);
  const again = await run("Withdraw","wrong",properties({...options,seed:detail.seed,path:detail.path}));
  assert.equal(again.verdict,"refuted"); assert.deepEqual((again.detail as typeof detail).args,detail.args);
  const calls = await readFile(log,"utf8");
  for (const pair of calls.trim().split("\n")) {
    const [balance,amount] = pair.split(",").map(BigInt);
    assert.ok(balance>=0n && amount>=0n && amount<=balance);
  }
  const shape = await run("Quoted","unavailable",properties(options));
  assert.equal(shape.verdict,"inconclusive"); assert.equal(shape.basis,"none");
  assert.equal(await readFile(log,"utf8"),calls);
  let commands = 0, polls = 0;
  const idle = await run("Idle","idle",modelBased((factory)=>({reset:()=>factory(),
    execute(){commands++;return {output:0n};},poll(){polls++;return undefined;},
  }),{runs:1}));
  assert.equal(idle.verdict,"inconclusive"); assert.equal(idle.basis,"none");
  assert.equal(commands,0); assert.ok(polls>0);
});

test("ambient generation settings do not inject cases and edited exports are reloaded",async(t)=>{
  const {run,edit} = await fixture(t);
  const options = {runs:1,seed:42,bounds:{min:0n,max:0n}};
  await edit(`export const good = (n:bigint) => n === 0n ? 1n : -1n;
    export function wallet(){let sum=0n; return (n:bigint)=>sum+=sum===0n ? n : n+1n;}`);
  fc.configureGlobal({examples:[[[7n]]]});
  try { assert.equal((await run("Inc","good",properties(options))).verdict,"passed"); }
  finally { fc.resetConfigureGlobal(); }
  fc.configureGlobal({examples:[[[0,0]]]});
  try {
    const driver = (impl:()=>unknown)=>({reset:()=>impl() as (n:bigint)=>bigint,execute(real:(n:bigint)=>bigint,{input}:{input:unknown}) {
      assert.equal(typeof input,"bigint");
      return {output:real(input)};
    }});
    assert.equal((await run("Wallet","wallet",modelBased(driver,{runs:1,seed:42,maxSteps:1}))).verdict,"passed");
  } finally { fc.resetConfigureGlobal(); }
  await edit(`export const good = (n:bigint) => n+2n;`);
  assert.equal((await run("Inc","good",properties(options))).verdict,"refuted");
});
