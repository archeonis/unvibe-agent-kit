import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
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
    export function wallet() { let total=0n; return (amount:bigint)=>total+=amount; }
    export function brokenWallet() { let total=0n; return (amount:bigint)=>total+=total===0n ? amount : amount+1n; }`);
  await writeFile(join(root,"main.uv"),`import "stdlib/behavior.uv"
    module Demo requires Behavior.ValidLTS end requires
    type Inc(n:Int):point Int = n+1 end type
    type Inadmissible(n:Restricted(Int,n=>n<0 and n>=0)):point Int = n end type
    type Wallet:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Int),Quote(Int)) = record
      nodes:set[0,1,2], initial:set[0], terminal:set[2], labels:set["deposit"],inputLabels:set["deposit"],
      edges:set[
        record source:0,target:1,observation:Variant("Visible",record label:"deposit",input:1,output:1 end record) end record,
        record source:1,target:2,observation:Variant("Visible",record label:"deposit",input:1,output:2 end record) end record
      ] end record end type
    end module`);
  return async (name:string,impl:string,verifier:Verifier)=>{
    const {obligations:[binding]} = await buildVerificationPlan({projectRoot:root,loadBindings:async()=>({
      check:refinement(specification("../main.uv").claim(`Demo.${name}`),source("../impl.mts",{kind:"executable",export:impl}),{verifiers:{run:verifier}}),
    })});
    return runVerifier(binding,binding.verifiers[0],{projectRoot:root});
  };
}

test("property verifier reports a replayable shrunk generated counterexample",async(t)=>{
  const run = await fixture(t), options = {runs:15,seed:42};
  const passed = await run("Inc","good",properties(options));
  assert.equal(passed.verdict,"passed"); assert.equal(passed.basis,"empirical");
  const first = await run("Inc","wrong",properties(options));
  assert.equal(first.verdict,"refuted");
  const detail = first.detail as {seed:number;path:string;args:string[]};
  assert.ok(detail.args.length && detail.path);
  const replay = await run("Inc","wrong",properties({...options,seed:detail.seed,path:detail.path}));
  assert.equal(replay.verdict,"refuted");
  assert.deepEqual((replay.detail as typeof detail).args,detail.args);
  const absent = await run("Inadmissible","good",properties({...options,samples:30}));
  assert.equal(absent.verdict,"inconclusive");
});

test("model verifier drives a real multi-step implementation and replays with a fresh reset",async(t)=>{
  const run = await fixture(t), options = {runs:15,seed:19,maxSteps:8};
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
  const detail = first.detail as {seed:number;path:string;trace:string[]};
  assert.equal(detail.trace.length,2);
  const before = resets;
  const replay = await run("Wallet","brokenWallet",modelBased(driver(),{...options,seed:detail.seed,path:detail.path}));
  assert.equal(replay.verdict,"refuted");
  assert.deepEqual((replay.detail as typeof detail).trace,detail.trace);
  assert.ok(resets > before);
  assert.equal((await run("Wallet","wallet",modelBased(driver(true),options))).verdict,"inconclusive");
});
