import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { parseSync } from "oxc-parser";
import { loadModel } from "@archeonis/unvibe-language";
import { runVerifier, assessObligation, semanticVerifier, type Verifier, type PlannedObligation } from "@archeonis/unvibe-verification";

async function obligation(kind: PlannedObligation["kind"] = "implementation", name = "True"): Promise<PlannedObligation> {
  const loaded = await loadModel({roots:[{id:"fixture.uv",text:"module Fixture type True = 1=1 end type type False = 1=2 end type end module"}],
    resolver:{async byPath(){return undefined},async byModule(){return []}}});
  assert.equal(loaded.status,"loaded");
  return {id:"o",file:"fixture.refinement.ts",key:"fixture",kind,claim:{model:loaded.model,entry:"fixture.uv",declarationId:JSON.stringify(["Fixture",name])},
    ...(kind === "implementation" ? {subject:{kind:"executable",path:"fixture.ts",export:"run",files:["fixture.ts"]}} as const : {}),verifiers:[]};
}

const plugin = (verify: Verifier["verify"]): Verifier => ({
  descriptor:{id:"unknown-fixture",version:"1",capabilities:[{target:"executable",bases:["empirical","exhaustive"]}],inputs:[]},verify,
});

const check = (verifier: object, key = "a", required = true, requireBasis?: "exhaustive") => ({id:key,key,required,requireBasis,verifier});

test("unknown verifier produces normalized outcomes; unavailable and malformed execution fail closed",async()=>{
  const claim = await obligation();
  for (const verdict of ["passed","refuted","inconclusive","invalid","execution-fault"] as const) {
    const basis = verdict === "passed" || verdict === "refuted" ? "empirical" : "none";
    const result = await runVerifier(claim,check(plugin(async ()=>({verdict,basis}))));
    assert.deepEqual(result,{verdict,basis});
  }
  let calls = 0;
  const wrongTarget = await obligation("specification");
  assert.equal((await runVerifier(wrongTarget,check(plugin(async()=>{calls++;return {verdict:"passed",basis:"empirical"};})))).verdict,"inconclusive");
  const restricted = plugin(async()=>{calls++;return {verdict:"passed",basis:"empirical"};});
  assert.equal((await runVerifier(claim,check({...restricted,descriptor:{...restricted.descriptor,capabilities:[
    {target:"executable",bases:["empirical"],claims:['["Fixture","Other"]']},
  ]}}))).verdict,"inconclusive");
  assert.equal(calls,0);
  assert.equal((await runVerifier(claim,check(plugin(()=>{throw Error("tool failed");})))).verdict,"execution-fault");
  for (const value of [{verdict:"passed",basis:"qualitative"},{verdict:"passed",basis:"none"},null]) {
    assert.equal((await runVerifier(claim,check(plugin(async()=>value as never)))).verdict,"invalid");
  }
});

test("mandatory evidence and counterexamples govern acceptance without vacuous passes",async()=>{
  const claim = await obligation(), required = check({},"required",true,"exhaustive"), optional = check({},"optional",false);
  const plan = {...claim,verifiers:[required,optional]};
  const evidence = new Map<string,Awaited<ReturnType<typeof runVerifier>>>([[required.id,{verdict:"passed",basis:"empirical"}]]);
  assert.equal(assessObligation(claim,evidence),"open");
  assert.equal(assessObligation(plan,new Map()),"open");
  assert.equal(assessObligation(plan,evidence),"open");
  evidence.set(required.id,{verdict:"passed",basis:"qualitative"});
  assert.equal(assessObligation(plan,evidence),"open");
  evidence.set(required.id,{verdict:"passed",basis:"exhaustive"});
  assert.equal(assessObligation(plan,evidence),"accepted");
  evidence.set(optional.id,{verdict:"refuted",basis:"empirical"});
  assert.equal(assessObligation(plan,evidence),"refuted");
});

test("canonical evaluator checks a selected specification judgment only",async()=>{
  const selected = check(semanticVerifier({judgment:"truth"}));
  for (const [name,verdict] of [["True","passed"],["False","refuted"]] as const) {
    const result = await runVerifier(await obligation("specification",name),selected);
    assert.equal(result.verdict,verdict,JSON.stringify(result));
    assert.equal(result.basis,"selected-specification");
  }
  assert.equal((await runVerifier(await obligation(),selected)).verdict,"inconclusive");
});

test("runtime dependencies of kernel stay inside the tool-neutral boundary",async()=>{
  const seen = new Set<string>();
  async function visit(file: URL): Promise<void> {
    if (seen.has(file.href)) return;
    seen.add(file.href);
    const parsed = parseSync(file.pathname,await readFile(file,"utf8"));
    assert.equal(parsed.errors.length,0);
    assert.equal(parsed.module.dynamicImports.length,0);
    const imports = parsed.module.staticImports.filter(({entries})=>entries.some((entry)=>!entry.isType)).map(({moduleRequest})=>moduleRequest.value);
    const exports = parsed.module.staticExports.flatMap(({entries})=>entries.filter((entry)=>!entry.isType && entry.moduleRequest).map((entry)=>entry.moduleRequest!.value));
    for (const target of [...imports,...exports]) {
      if (target === "@archeonis/unvibe-language" || target === "node:util") continue;
      assert.match(target,/^\.\/(?:verifier-kernel|binding-data)\.ts$/u,`${file.pathname}: unexpected dependency ${target}`);
      await visit(new URL(target,file));
    }
  }
  await visit(new URL("../../src/refinement/verifier-kernel.ts",import.meta.url));
  await visit(new URL("../../src/refinement/semantic-verifier.ts",import.meta.url));
});
