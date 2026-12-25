import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { parseSync } from "oxc-parser";
import { compileDeclaration, loadModel, setPoint, unit, variantPoint, verifySelection } from "@archeonis/unvibe-language";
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

test("verifier methods retain their receiver and invalid tracked paths never run",async()=>{
  const claim = await obligation();
  const verifier = plugin(function(this: Verifier) {
    assert.equal(this.descriptor.version,"1");
    return {verdict:"passed",basis:"empirical"};
  });
  assert.equal((await runVerifier(claim,check(verifier))).verdict,"passed");
  class ClassVerifier implements Verifier {
    readonly descriptor = verifier.descriptor;
    verify() {
      assert.equal(this.descriptor.version,"1");
      return {verdict:"passed",basis:"empirical"} as const;
    }
  }
  assert.equal((await runVerifier(claim,check(new ClassVerifier()))).verdict,"passed");
  let calls = 0;
  for (const path of ["../outside.txt", "/tmp/fixture.json", "C:/outside.txt", "support/../input.json"]) {
    const result = await runVerifier(claim,check({...verifier,descriptor:{...verifier.descriptor,inputs:[path]},
      verify(){ calls++; return {verdict:"passed",basis:"empirical"}; }}));
    assert.equal(result.verdict,"invalid",path);
  }
  assert.equal(calls,0);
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

test("local quoted arguments and premises survive semantic normalization",async()=>{
  const loaded = await loadModel({roots:[{id:"fixture.uv",text:`module Fixture
    type Chain = recursive X . sum End:Unit, Next:X end sum end type
    type Count(xs:Chain):point Restricted(Int,i=>i>0) = match xs
        case End then 1 end case case Next(tail) then 1+Count(tail) end case end match end type
    type Capture(xs:Chain) = Quote(Restricted(Int,i=>i=Count(xs))) end type
    type Decoded(code:U₀,i:Int) = i belongs to El(code) end type
  end module`}],resolver:{async byPath(){return undefined},async byModule(){return []}}});
  assert.equal(loaded.status,"loaded");
  const target = '["Fixture","Decoded"]';
  const capture = compileDeclaration(loaded.model.specification,'["Fixture","Capture"]');
  assert.equal(capture.kind,"formed");
  const quote = capture.point([variantPoint("Next",variantPoint("End",unit))]);
  assert.equal(quote.kind,"point");
  const selection = {judgment:"truth" as const,args:[quote.value,2n],scope:{carrier:setPoint([1n,2n])}};
  const expected = verifySelection(loaded.model.specification,{...selection,target:["Fixture","Decoded"]});
  assert.equal(expected.status,"verified");
  assert.equal(expected.prerequisites?.length,1);
  const claim = {...await obligation("specification"),claim:{model:loaded.model,entry:"fixture.uv",declarationId:target}};
  const result = await runVerifier(claim,check(semanticVerifier(selection)));
  assert.equal(result.verdict,"passed");
  assert.deepEqual((result.detail as {prerequisites:unknown}).prerequisites,expected.prerequisites);
});

function runtimeImports(file: string, text: string) {
  const {module,errors} = parseSync(file,text);
  assert.equal(errors.length,0);
  assert.equal(module.dynamicImports.length,0);
  return [...module.staticImports.map(({moduleRequest})=>moduleRequest.value),
    ...module.staticExports.flatMap(({entries})=>entries.filter((entry)=>entry.moduleRequest).map((entry)=>entry.moduleRequest!.value))];
}

test("runtime dependencies of kernel stay inside the tool-neutral boundary",async()=>{
  const seen = new Set<string>();
  async function visit(file: URL, read: (file: URL)=>Promise<string>): Promise<void> {
    if (seen.has(file.href)) return;
    seen.add(file.href);
    for (const target of runtimeImports(file.pathname,await read(file))) {
      if (target === "@archeonis/unvibe-language" || target === "node:util") continue;
      assert.match(target,/^\.\/(?:verifier-kernel|binding-data)\.js$/u,`${file.pathname}: unexpected dependency ${target}`);
      await visit(new URL(target,file),read);
    }
  }
  // Check emitted modules; all imports surviving compilation count, including empty braces.
  assert.deepEqual(runtimeImports("fixture.js",`import "oxc-parser"; import {} from "fast-check";`),["oxc-parser","fast-check"]);
  const kernel = new URL("../../dist/refinement/verifier-kernel.js",import.meta.url);
  for (const text of [`import {} from "fast-check";`, `import "./binding-data.js";`]) {
    await assert.rejects(visit(kernel, async (file)=>file.href === kernel.href ? text : `import {} from "fast-check";`),/unexpected dependency fast-check/);
    seen.clear();
  }
  await visit(kernel,(file)=>readFile(file,"utf8"));
  await visit(new URL("../../dist/refinement/semantic-verifier.js",import.meta.url),(file)=>readFile(file,"utf8"));
});
