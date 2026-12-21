import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, writeFile, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const cli=fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
const pkg="@archeonis/unvibe-verification";
const api=(sub="")=>JSON.stringify(import.meta.resolve(pkg+sub));
const oxlint=fileURLToPath(new URL("../../../node_modules/.bin/oxlint",import.meta.url));
const sha=(text:string)=>createHash("sha256").update(text).digest("hex");

test("unified verify discovers real binding files, preserves evidence and selects checks",async(t)=>{
  const root=await mkdtemp(join(tmpdir(),"uv-cli-clean-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  async function put(file:string,text:string|Buffer){
    const path=join(root,file);await mkdir(dirname(path),{recursive:true});await writeFile(path,text);
  }
  function command(...args:string[]) {
    const run=spawnSync(process.execPath,[cli,"verify",...args],{cwd:root,encoding:"utf8",timeout:15000});
    assert.ifError(run.error); assert.equal(run.signal,null);
    return run;
  }
  function json(code:number,...args:string[]) {
    const run=command("--json",...args);
    assert.equal(run.status,code,run.stderr+run.stdout);
    assert.equal(run.stderr,"");
    return JSON.parse(run.stdout);
  }
  const working=`import { amount } from "./domain/value.ts";
export const inc=(n:bigint)=>n+amount;
export const make=()=> (value:bigint)=>value;
`;
  await put("src/ledger.ts",working);
  await put("src/domain/value.ts","export const amount=1n;");
  await put("notes.md","Reports rejection.");
  const pinnedSource="export function invoke(x:bigint):bigint {return x;}";
  const pinnedOutput="export function invoke(x){return x;}";
  await put("pinned.ts",pinnedSource); await put("pinned.mjs",pinnedOutput);
  for(const name of ["refinement","relation","collection","behavior","operation","graph"]) {
    await put(`${name}.uv`,await readFile(new URL(import.meta.resolve(`@archeonis/unvibe-language/stdlib/${name}.uv`))));
  }
  await put("main.uv",`import "./behavior.uv" import "./refinement.uv"
module Demo requires Behavior.ValidLTS Refinement.* end requires
  type Inc(n:Int):point Int = n+1 end type
  type Protocol:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Int),Quote(Int)) = record
    nodes:set[0,1], initial:set[0], terminal:set[1], labels:set["go"],inputLabels:set["go"],
    edges:set[record source:0,target:1,observation:Variant("Visible",record label:"go",input:1,output:1 end record) end record] end record end type
  type Architecture:point product kind:String,from:String,forbidden:String end product =
    record kind:"forbid-dependency",from:"src/ledger.ts",forbidden:"src/http/**" end record end type
  type Lint:point product kind:String,construct:String end product = record kind:"forbid-construct",construct:"debugger" end record end type
  type Criterion = product id:String,requirement:String end product end type
  type Rubric:point List(Criterion) = [record id:"behavior",requirement:"Describe rejection." end record] end type
  type Abstract = Int end type type Concrete = Int end type type Observations = Set(Int) end type
end module`);
  await put("refinements/core.refinement.ts",`import {refinement,source,specification,specificationObligation,semanticVerifier} from ${api()};
import {examples} from ${api("/examples")}; import {properties} from ${api("/property")}; import {modelBased} from ${api("/model")};
import {archunit} from ${api("/archunit")}; import {oxlint} from ${api("/oxlint")}; import {llmJudge} from ${api("/judge")};
const claim=(name)=>specification('../main.uv').claim('Demo.'+name);
const exec=(name)=>source('../src/ledger.ts',{kind:'executable',export:name});
const driver=(factory)=>({reset:()=>factory(),execute:(real,{input})=>({output:real(input)})});
const marker = async()=> (await import('node:fs/promises')).appendFile('judge.calls','x');
export default {
  inc:refinement(claim('Inc'),exec('inc'),{verifiers:{examples:examples([[2n]]),property:properties({runs:3,seed:10,inputs:['src/domain/value.ts']})}}),
  model:refinement(claim('Protocol'),exec('make'),{verifiers:{model:modelBased(driver,{runs:3,seed:10,maxSteps:3,inputs:['src/domain/value.ts']})}}),
  architecture:refinement(claim('Architecture'),source('../src/**/*.ts'),{verifiers:{graph:archunit()}}),
  lint:refinement(claim('Lint'),source('../src/ledger.ts'),{verifiers:{lint:oxlint({executable:${JSON.stringify(oxlint)}})}}),
  logical:specificationObligation(claim('Inc'),{verifiers:{evaluate:semanticVerifier({judgment:'point-contract',args:[2n]})}}),
  qualitative:specificationObligation(claim('Rubric'),{verifiers:{judge:llmJudge({materials:['notes.md'],provider:{identity:{id:'fixture',model:'offline',version:'1'},async judge(){
    await marker();return {status:'accepted',criteria:[{id:'behavior',verdict:'met',reason:'The report addresses rejection.',references:[{material:'notes.md',quote:'Reports rejection.'}]}]};}}})}}),
};`);
  await put("refinements/pinned.refinement.ts",`import {createUnvibe,refinement,source,specification,pinnedArtifact,nodeBuildDigest,setPoint} from ${api()};
const manifest={source:[{path:'pinned.ts',digest:${JSON.stringify(sha(pinnedSource))}}],output:[{path:'pinned.mjs',digest:${JSON.stringify(sha(pinnedOutput))}}],targets:{invoke:'pinned.mjs'}};
const artifact={locator:'pinned.ts',revision:'fixture',contentDigest:nodeBuildDigest(manifest)};
const adapter={id:'fixture',digest:'fixture-v1',target:'invoke',arguments:(input)=>[input],observe:(_input,result)=>result.value};
const policy={digest:'fixture-policy',verifierId:'fixture',verifierDigest:'v1',acceptedArtifactAdapters:[adapter],requiredCoverage:'complete',allowScopedProof:true};
const runtime=createUnvibe({node:{mode:'trusted-local',builds:[{root:process.cwd(),artifact,...manifest}],adapters:[adapter]},policies:[{policy,coverage:{id:'fixture-domain',digest:'v1',analyze(){return {inputs:[1n],outcomes:{kind:'deterministic'},justification:'Single scalar fixture'};}}}]});
const {model}=await runtime.load({projectRoot:process.cwd(),specification:'main.uv'});
const ref=(name)=>({model:model.digest,symbol:{module:'Demo',name},arguments:[]});
const registration=runtime.refinement({id:'fixture',abstract:{kind:'model',descriptor:ref('Abstract')},concrete:{kind:'artifact',descriptor:ref('Concrete'),artifact,adapter},
claim:{model:model.digest,family:{module:'Refinement',name:'ActualIncluded'},arguments:[{kind:'quote',endpoint:'abstract'},{kind:'quote',endpoint:'concrete'},{kind:'evidence-point',slot:'actual'}]},
evidenceSlots:[{name:'actual',type:ref('Observations'),origin:'observation'}]});
export default {pinned:refinement(specification('../main.uv').claim('Refinement.ActualIncluded'),source('../pinned.ts',{kind:'pinned',export:'invoke'}),{
verifiers:{run:pinnedArtifact({runtime,registration,request:{policy,plan:{kind:'complete-finite',inputs:[1n],scope:{carrier:setPoint([1n]),provenance:'Fixture'}}}})}})};`);
  const lock=join(root,"unvibe-verification.lock.json");
  const before=json(0,"--list");
  assert.equal(before.obligations.length,7);
  assert.ok(before.obligations.every((o)=>o.checks.every((c)=>c.freshness === "not-run" && !c.result)));
  await assert.rejects(stat(lock),{code:"ENOENT"});
  await assert.rejects(stat(join(root,"judge.calls")),{code:"ENOENT"});
  const all=json(0);
  assert.equal(all.status,"accepted");
  const results=Object.fromEntries(all.obligations.map((o)=>[o.key,o]));
  assert.deepEqual(Object.values(results).flatMap((o)=>o.checks.map((c)=>c.result.basis)).sort(),
    ["empirical","empirical","empirical","exhaustive","qualitative","selected-specification","static","static"]);
  assert.equal(results.logical.kind,"specification"); assert.equal(results.inc.kind,"implementation");
  assert.equal(results.pinned.checks[0].result.detail.evidence.receipts.length,1);
  assert.equal(await readFile(join(root,"judge.calls"),"utf8"),"x");
  const saved=await readFile(lock);
  assert.deepEqual(json(0,"--list"),all); assert.deepEqual(await readFile(lock),saved);
  assert.equal(await readFile(join(root,"judge.calls"),"utf8"),"x");
  const explicit=json(0,"--binding","refinements/core.refinement.ts","--list");
  assert.equal(explicit.obligations.length,6);
  assert.equal(json(1,"--obligation","missing").status,"error");
  assert.deepEqual(await readFile(lock),saved);
  await put("src/ledger.ts",working.replace("n+amount","n+amount+1n"));
  const listed=json(0,"--list");
  assert.equal(listed.obligations.find((o)=>o.key === "inc").checks[0].freshness,"stale");
  const bad=json(1,"--obligation",results.inc.id);
  assert.equal(bad.obligations[0].assessment,"refuted");
  assert.ok(bad.obligations[0].checks.every((c)=>c.result.verdict === "refuted"));
  const previous=JSON.parse(saved.toString()).records,current=JSON.parse(await readFile(lock,"utf8")).records;
  for(const [id,record] of Object.entries(previous)) if (!bad.obligations[0].checks.some((c)=>c.id === id)) assert.deepEqual(current[id],record);
  await put("request.json",JSON.stringify({target:"Demo.Inc",judgment:"point-contract",args:[["unvibe-point-v1",["int","2"]]]}));
  const semantic=command("--entry","main.uv","--request","request.json");
  assert.equal(semantic.status,0,semantic.stderr); assert.equal(JSON.parse(semantic.stdout).status,"verified");
  assert.equal(command("--entry","main.uv","--request","request.json","--list").status,1);
  await put("refinements/failures.refinement.ts",`import {specification,specificationObligation} from ${api()};
const descriptor={id:'fixture',version:'1',inputs:[],capabilities:[{target:'specification',bases:['selected-specification']}]};
const declare=()=>specification('../main.uv').claim('Demo.Inc');
const bind=(verify)=>specificationObligation(declare(),{verifiers:{check:{descriptor,verify}}});
export default {empty:specificationObligation(declare()), invalid:bind(()=>({verdict:'invalid',basis:'none'})),
 fault:bind(()=>{throw Error('fixture');}), unknown:bind(()=>({verdict:'inconclusive',basis:'none'}))};`);
  for (const [key,verdict] of [["empty",undefined],["invalid","invalid"],["fault","execution-fault"],["unknown","inconclusive"]]) {
    const result=json(1,"--obligation",key!).obligations[0];
    assert.equal(result.assessment,"open"); assert.equal(result.checks[0]?.result.verdict,verdict);
  }
});
