import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import fc from "fast-check";
import { buildVerificationPlan, refinement, runVerifier, source, specification, type Verifier } from "@archeonis/unvibe-verification";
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
  const testFactory = properties({runs:1,seed:42});
  assert.equal((await run("Inc","good",testFactory,alias)).verdict,"passed");
  await helper(`export const step = (n:bigint)=>n+2n;`);
  assert.equal((await run("Inc","good",testFactory,alias)).verdict,"refuted");
});

test("deferred imports in a binding-defined model driver share execution scope",async(t)=>{
  const {root,helper} = await fixture(t);
  const api = import.meta.resolve("@archeonis/unvibe-verification"), modelApi = import.meta.resolve("@archeonis/unvibe-verification/model");
  await writeFile(join(root,"refinements/main.refinement.ts"),`import {refinement,specification,source} from ${JSON.stringify(api)};
    import {modelBased} from ${JSON.stringify(modelApi)};
    const driver = (factory) => ({reset(){return factory();},async execute(real,{input}){
      const {observe} = await import('../helper.mts'); return {output:observe(real(input))};
    }});
    export default {wallet:refinement(specification('../main.uv').claim('Demo.Wallet'),source('../impl.mts',{kind:'executable',export:'wallet'}),{
      verifiers:{model:modelBased(driver,{runs:10,seed:42,maxSteps:5,inputs:['helper.mts']})}})};
  `);
  const run = async()=>{
    const {obligations:[binding]} = await buildVerificationPlan({projectRoot:root});
    return runVerifier(binding,binding.verifiers[0],{projectRoot:root});
  };
  await helper(`export const observe = (n:bigint)=>n;`);
  assert.equal((await run()).verdict,"passed");
  await helper(`export const observe = (n:bigint)=>n+1n;`);
  assert.equal((await run()).verdict,"refuted");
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
