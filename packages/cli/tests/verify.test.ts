import { runEvidencePluginScenario, runExecutionBindingScenario } from "../../../scripts/runtime-plugin-scenarios.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { cp, mkdtemp, mkdir, writeFile, readFile, rename, rm, stat, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const cli=fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
const pkg="@archeonis/unvibe-kernel";
const api=(sub="")=>JSON.stringify(import.meta.resolve(pkg+sub));
const sha=(text:string)=>createHash("sha256").update(text).digest("hex");

test("default project validation does not expose retired obligation judgments",async()=>{
  const {loadModel,selectDeclaration}=await import("@archeonis/unvibe-language");
  const projectRoot=fileURLToPath(new URL("../../../",import.meta.url));
  const graph=spawnSync(process.execPath,[cli,"validate","--root",projectRoot,"--json"],{encoding:"utf8",timeout:10000});
  assert.equal(graph.status,0,graph.stderr);
  assert.ok(JSON.parse(graph.stdout).entries.includes("spec/check/obligations.uv"));
  const loaded=await loadModel({projectRoot,specification:"spec/check/obligations.uv"});
  assert.equal(loaded.status,"loaded");
  const model=loaded.model.specification;
  assert.ok(selectDeclaration(model,"Obligations.DeclaresObligation"));
  for(const name of ["DerivesReasonedObligation","AdmitsAnnotationTag"]) {
    assert.throws(()=>selectDeclaration(model,`Obligations.${name}`),/not visible/);
  }
});

test("retired commands and legacy artifacts cannot create or close obligations",async(t)=>{
  const root=await mkdtemp(join(tmpdir(),"uv-cli-cutover-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const run=(...args:string[])=>spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:"utf8",timeout:5000});
  const help=run("--help");
  assert.equal(help.status,0);
  assert.doesNotMatch(help.stdout,/\b(?:obligations|refinement) (?:list|register|verify|status|evaluate|scaffold|review)\b/u);
  for (const [command, actions] of [["refinement",["list","register","verify"]],["obligations",["list","status","evaluate","scaffold","review"]]] as const) {
    for (const action of actions) {
      const result=run(command,action);
      assert.equal(result.status,1);
      assert.match(result.stderr,/Unknown command:/u);
    }
  }
  await mkdir(join(root,"refinements"));
  await writeFile(join(root,"main.uv"),"module Demo type Inc(n:Int):point Int = n+1 end type end module");
  await writeFile(join(root,"implementation.ts"),"/** @unvibe-verifies Demo.Inc */ export const inc=(x:bigint)=>x+1n;");
  await writeFile(join(root,"unvibe.json"),JSON.stringify({specification:"main.uv",truthClaims:["Demo.Inc"],verification:true}));
  await writeFile(join(root,"obligations.config.mjs"),"throw new Error('Legacy config loaded');");
  const legacy=join(root,"unvibe-verification.lock.json"), lock=join(root,"proof-obligations.lock");
  const old=JSON.stringify({format:"unvibe-relation-lock-v3",records:{review:{outcome:"passed",reviewed:true}}});
  await writeFile(lock,old);
  for (const flags of [["--list"],[]]) {
    const result=run("verify",...flags,"--json");
    assert.equal(result.status,1);
    assert.match(JSON.parse(result.stdout).reason,/Invalid or unsupported verification state/u);
    assert.equal(await readFile(lock,"utf8"),old);
  }
  await rm(lock);
  await writeFile(legacy,old);
  const list=()=>{const result=run("verify","--list","--json");assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout).obligations;};
  assert.deepEqual(list(),[]);
  await writeFile(join(root,"refinements/main.refinement.ts"),`import {refinement,source,specification} from ${api()};
    export default {inc:refinement(specification('../main.uv').claim('Demo.Inc'),source('../implementation.ts',{kind:'executable',export:'inc'}))};`);
  const [bound]=list();
  assert.equal(bound.assessment,"open"); assert.deepEqual(bound.checks,[]);
  assert.equal(run("verify","--json").status,1);
  assert.equal(await readFile(legacy,"utf8"),old);
  assert.deepEqual(JSON.parse(await readFile(join(root,"unvibe.json"),"utf8")),{specification:"main.uv",truthClaims:["Demo.Inc"],verification:true});
  await assert.rejects(stat(lock),{code:"ENOENT"});
});

test("unified verify discovers real binding files, preserves evidence and selects checks",async(t)=>{
  const root=await mkdtemp(join(tmpdir(),"uv-cli-clean-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  async function put(file:string,text:string|Buffer){
    const path=join(root,file);await mkdir(dirname(path),{recursive:true});await writeFile(path,text);
  }
  function command(...args:string[]) {
    const run=spawnSync(process.execPath,[cli,"verify",...args],{cwd:root,encoding:"utf8",timeout:60_000});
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
  await installTypeScriptPlugin(root);
  await put("package.json",JSON.stringify({type:"module",unvibe:{plugins:["@archeonis/unvibe-plugin-typescript"]}}));
  await put("spec/static.uv", `import Ast.* import Dependency.*
module StaticChecks requires Ast.* Dependency.* end requires
  type Layer: point Dependency.Scope = record fromPattern:"src/ledger.ts",targetPattern:"src/http/**" end record end type
  type Allowed(edge: Dependency.ScopedEdge) = edge.targetMatches = false end type
  type Lint(node: Ast.Node) = node.kind != "DebuggerStatement" end type
  type Scope:point product kind:String,sources:String end product = record kind:"each",sources:"src/**/*.ts" end record end type
  refinement architecture abstract predicate StaticChecks.Allowed end abstract
    observation Dependency.ScopedEdge carrier StaticChecks.Layer scope StaticChecks.Scope end refinement
  refinement lint abstract predicate StaticChecks.Lint end abstract observation Ast.Node scope StaticChecks.Scope end refinement
end module`);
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
  type Criterion = product id:String,requirement:String end product end type
  type Rubric:point List(Criterion) = [record id:"behavior",requirement:"Describe rejection." end record] end type
  type Abstract = Int end type type Concrete = Int end type type Observations = Set(Int) end type
end module`);
  await put("refinements/core.refinement.ts",`import {refinement,source,specification,specificationObligation,semanticVerifier} from ${api()};
import {examples} from ${api("/examples")}; import {properties} from ${api("/property")}; import {modelBased} from ${api("/model")};
const claim=(name)=>specification('../main.uv').claim('Demo.'+name);
const exec=(name)=>source('../src/ledger.ts',{kind:'executable',export:name});
const driver=(factory)=>({reset:()=>factory(),execute:(real,{input})=>({output:real(input)})});
const marker = async(file)=> (await import('node:fs/promises')).appendFile(file,'x');
const judge = {
  descriptor:{id:"qualitative-fixture",version:"1",inputs:[],capabilities:[{target:"specification",bases:["qualitative"]}]},
  async verify(){ await marker("judge.calls"); return {verdict:"passed",basis:"qualitative"}; },
  async snapshotInputs(){ return "fixture"; },
};
export default {
  inc:refinement(claim('Inc'),exec('inc'),{verifiers:{examples:examples([[2n]],{inputs:['src/domain/value.ts']}),property:properties({runs:3,seed:10,inputs:['src/domain/value.ts']})}}),
  model:refinement(claim('Protocol'),exec('make'),{verifiers:{model:modelBased(driver,{runs:3,seed:10,maxSteps:3,inputs:['src/domain/value.ts']})}}),
  logical:specificationObligation(claim('Inc'),{verifiers:{evaluate:semanticVerifier({judgment:'point-contract',args:[2n]})}}),
  qualitative:specificationObligation(claim('Rubric'),{verifiers:{judge:{...judge,async snapshotInputs(request){
    await marker('snapshot.calls');return judge.snapshotInputs(request);}}}}),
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
  const lock=join(root,"proof-obligations.lock");
  const before=json(0,"--list");
  assert.equal(before.obligations.length,7);
  assert.ok(before.obligations.every((o)=>o.checks.every((c)=>c.freshness === "not-run" && !c.result)));
  await assert.rejects(stat(lock),{code:"ENOENT"});
  await assert.rejects(stat(join(root,"judge.calls")),{code:"ENOENT"});
  await assert.rejects(stat(join(root,"snapshot.calls")),{code:"ENOENT"});
  const all=json(0);
  assert.equal(all.status,"accepted");
  const results=Object.fromEntries(all.obligations.map((o)=>[o.key,o]));
  assert.deepEqual(Object.values(results).flatMap((o)=>o.checks.map((c)=>c.result.basis)).sort(),
    ["empirical","empirical","empirical","exhaustive","qualitative","selected-specification","static","static"]);
  assert.equal(results.logical.kind,"specification"); assert.equal(results.inc.kind,"implementation");
  assert.equal(results.pinned.checks[0].result.detail.evidence.receipts.length,1);
  assert.equal(await readFile(join(root,"judge.calls"),"utf8"),"x");
  const saved=await readFile(lock);
  const previousName=join(root,"unvibe-verification.lock.json");
  await assert.rejects(stat(previousName),{code:"ENOENT"});
  await rename(lock,previousName);
  assert.ok(json(0,"--list").obligations.every((o)=>o.checks.every((c)=>c.freshness === "not-run")));
  assert.deepEqual(await readFile(previousName),saved);
  await rename(previousName,lock);
  const snapshotCalls=await readFile(join(root,"snapshot.calls"),"utf8");
  assert.ok(snapshotCalls.length>0);
  const listedAfterRun=json(0,"--list");
  const needsSnapshot=new Set(["pinned","qualitative"]);
  assert.deepEqual(listedAfterRun,{...all,status:"unmet",obligations:all.obligations.map((obligation)=>needsSnapshot.has(obligation.key) ? {
    ...obligation,assessment:"open",checks:obligation.checks.map((check)=>({...check,freshness:"stale"})),
  } : obligation)});
  assert.deepEqual(await readFile(lock),saved);
  assert.equal(await readFile(join(root,"judge.calls"),"utf8"),"x");
  assert.equal(await readFile(join(root,"snapshot.calls"),"utf8"),snapshotCalls);
  const explicit=json(0,"--binding","refinements/core.refinement.ts","--list");
  assert.equal(explicit.obligations.length,4);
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

test("T11-01–04: example dependencies, JSON logs and independent selection",async(t)=>{
  const root=await mkdtemp(join(tmpdir(),"uv-cli-selection-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const cwd=join(root,"outside-project"), project=join(root,"project");
  await mkdir(cwd); await mkdir(project); await mkdir(join(project,"refinements"));
  const put=(name:string,text:string)=>writeFile(join(project,name),text);
  await put("main.uv",`module Demo type Inc(n:Int):point Int = n+1 end type end module`);
  await put("helper.ts","export const amount=1n;");
  await put("entry.ts",`import {amount} from './helper.ts'; export function inc(n:bigint){console.log('example executed');return n+amount;}`);
  const imports=`import {refinement,source,specification,specificationObligation,semanticVerifier} from ${api()};
    const claim=specification('../main.uv').claim('Demo.Inc');`;
  const first="refinements/first.refinement.ts", second="refinements/second.refinement.mts", fault="refinements/fault.refinement.ts";
  await put(first,`${imports} import {examples} from ${api('/examples')}; import {amount} from '../helper.ts'; console.log('binding loaded');
    if (typeof amount !== 'bigint') throw Error('Invalid example fixture');
    const example=refinement(claim,source('../entry.ts',{kind:'executable',export:'inc'}),{verifiers:{run:examples([[2n]])}});
    export default {duplicate:example,example};`);
  await put(second,`${imports} const base=semanticVerifier({judgment:'point-contract',args:[2n]});
    const logical=specificationObligation(claim,{verifiers:{run:{...base,verify(request){console.log('logical executed');return base.verify(request);}}}});
    export default {duplicate:logical,logical};`);
  await put(fault,`${imports} export default {fault:specificationObligation(claim,{verifiers:{run:{
    descriptor:{id:'fixture',version:'1',inputs:[],capabilities:[{target:'specification',bases:['selected-specification']}]},
    snapshotInputs(){console.log('fault snapshot');throw Error('optional report unavailable');},
    verify(){console.log('fault verifier');throw Error('unexpected dispatch');}}}})};`);
  const lock=join(project,"proof-obligations.lock");
  const bindings=["--binding",first,"--binding",second];
  function invoke(code:number,...args:string[]) {
    const {status,stdout,stderr,error}=spawnSync(process.execPath,[cli,"verify","--root",project,"--json",...args],{cwd,encoding:"utf8",timeout:15000});
    assert.ifError(error); assert.equal(status,code,stdout+stderr);
    return {report:JSON.parse(stdout),stderr};
  }
  const inventory=invoke(0,...bindings,"--list");
  assert.deepEqual(inventory.report.obligations.map((o)=>o.key),["duplicate","example","duplicate","logical"]);
  assert.match(inventory.stderr,/binding loaded/); assert.doesNotMatch(inventory.stderr,/executed/);
  const selected=["--obligation","example","--obligation","logical","--obligation","example"];
  const filtered=invoke(0,"--list",...selected);
  assert.deepEqual(filtered.report.obligations.map((o)=>o.key),["example","logical"]);
  assert.doesNotMatch(filtered.stderr,/fault snapshot|fault verifier|executed/);
  await assert.rejects(stat(lock),{code:"ENOENT"});
  const executed=invoke(0,...bindings,...selected);
  assert.equal(executed.report.status,"accepted");
  assert.equal(executed.stderr.match(/example executed/g)?.length,1);
  assert.equal(executed.stderr.match(/logical executed/g)?.length,1);
  const independent=invoke(0,...selected);
  assert.equal(independent.report.status,"accepted");
  assert.doesNotMatch(independent.stderr,/fault snapshot|fault verifier/);
  const saved=await readFile(lock);
  const ids=executed.report.obligations.flatMap((o)=>o.checks.map((c)=>c.id)).sort();
  assert.deepEqual(Object.keys(JSON.parse(saved.toString()).records).sort(),ids);
  for(const args of [["--binding",first,"--binding",`./${first}`],[...bindings,"--obligation","duplicate"],
    [...bindings,"--obligation","missing"],["--obligation","fault"]]) {
    const error=invoke(1,...args);
    assert.equal(error.report.status,"error");
    assert.doesNotMatch(error.stderr,/fault verifier|example executed|logical executed/);
    await assert.deepEqual(await readFile(lock),saved);
  }
  const listedFault=invoke(0,"--list","--obligation","fault");
  assert.doesNotMatch(listedFault.stderr,/fault snapshot|fault verifier/);
  assert.equal(listedFault.report.obligations[0].checks[0].freshness,"not-run");
  assert.deepEqual(await readFile(lock),saved);
  await put("helper.ts","export const amount=2n;");
  const stale=invoke(0,"--list","--obligation","example").report.obligations[0];
  assert.equal(stale.assessment,"open"); assert.equal(stale.checks[0].freshness,"stale");
  assert.deepEqual(await readFile(lock),saved);
  const failed=invoke(1,"--obligation","example");
  const result=failed.report.obligations[0].checks[0].result;
  assert.match(failed.stderr,/example executed/);
  assert.deepEqual([result.verdict,result.basis],["refuted","empirical"]);
  const point=(n:string)=>JSON.stringify(["unvibe-point-v1",["int",n]]);
  assert.deepEqual([result.detail.expected,result.detail.actual],[point("3"),point("4")]);
  assert.deepEqual(JSON.parse(await readFile(lock,"utf8")).records[stale.checks[0].id].result,result);
  const exact=inventory.report.obligations.find((o)=>o.file === second && o.key === "duplicate").id;
  const disambiguated=invoke(0,...bindings,"--obligation",exact);
  assert.deepEqual(disambiguated.report.obligations.map((o)=>o.id),[exact]);
  assert.doesNotMatch(disambiguated.stderr,/example executed/);
});

test("coverage evidence and generator freshness round-trip through the public CLI", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "uv-cli-sampling-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const plugin = join(root, "node_modules/fixture-sampler");
  await mkdir(plugin, { recursive: true });
  await writeFile(join(root, "package.json"), JSON.stringify({ type: "module", unvibe: { plugins: ["fixture-sampler"] } }));
  await writeFile(join(plugin, "package.json"), JSON.stringify({
    name: "fixture-sampler", version: "1.0.0", exports: { "./unvibe-plugin.json": "./unvibe-plugin.json" },
  }));
  await writeFile(join(plugin, "unvibe-plugin.json"), JSON.stringify({
    apiVersion: 4, entry: "plugin.mjs",
    capabilities: [{ kind: "sampling", id: "fixture", protocol: "fast-check", families: ["pbt", "mbt"] }],
  }));
  const backend = new URL("../../../plugins/plugin-fast-check/sample.mjs", import.meta.url).href;
  await writeFile(join(plugin, "plugin.mjs"), `
import { appendFileSync } from "node:fs";
import fastCheck from ${JSON.stringify(backend)};
export default { run(invocation) {
  appendFileSync("sampler.calls", invocation.family + String.fromCharCode(10));
  return fastCheck.run({ ...invocation, capability: "fast-check" });
}};
`);
  let sawFirstInventory = false;
  const { runSamplingScenario } = await import("../../../scripts/sampling-scenario.mjs");
  const stdlib = fileURLToPath(new URL("../../language/stdlib/", import.meta.url));
  runSamplingScenario({
    root, stdlib, packagePath: (subpath: string) => import.meta.resolve(pkg + subpath),
    verify: (...args: string[]) => {
      const result = spawnSync(process.execPath, [cli, "verify", "--json", ...args], { cwd: root, encoding: "utf8", timeout: 60_000 });
      assert.ifError(result.error);
      if (!sawFirstInventory && args.includes("--list")) {
        sawFirstInventory = true;
        assert.throws(() => readFileSync(join(root, "sampler.calls")), { code: "ENOENT" });
      }
      return result;
    },
  });
  assert.ok(sawFirstInventory);
  const families = new Set((await readFile(join(root, "sampler.calls"), "utf8")).trim().split("\n"));
  assert.deepEqual(families, new Set(["pbt", "mbt"]));
});

test("installed TypeScript observation plugin applies a new .uv-only AST rule", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "uv-cli-static-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const { runStaticPluginScenario } = await import("../../../scripts/static-plugin-scenario.mjs");
  await installTypeScriptPlugin(root);
  runStaticPluginScenario({ root, verify: (...args: string[]) => spawnSync(process.execPath, [cli, "verify", "--json", ...args], {
    cwd: root, encoding: "utf8", timeout: 60_000,
  }) });
});

test("TypeScript replaces lint rules, architecture scopes, and exact rule fixtures", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "uv-cli-typescript-policy-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const { runTypeScriptPolicyScenario } = await import("../../../scripts/typescript-policy-scenario.mjs");
  await installTypeScriptPlugin(root);
  runTypeScriptPolicyScenario({ root, verify: (...args: string[]) => spawnSync(process.execPath, [cli, "verify", "--json", ...args], {
    cwd: root, encoding:"utf8", timeout:60_000,
  }) });
});

test("observers are listed without import and incomplete or wrong-type evidence cannot pass", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "uv-cli-observation-contract-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const plugin = join(root, "node_modules/fixture-observer");
  await mkdir(plugin, { recursive: true });
  await mkdir(join(root, "spec"));
  await writeFile(join(root, "subject.ts"), "const value = 1;");
  await writeFile(join(root,"package.json"),JSON.stringify({unvibe:{plugins:["fixture-observer"]}}));
  await writeFile(join(plugin, "package.json"), '{"name":"fixture-observer","version":"1.0.0","exports":{"./unvibe-plugin.json":"./unvibe-plugin.json"}}');
  const manifest = (apiVersion: number, ids = ["fixture.values"]) => writeFile(join(plugin, "unvibe-plugin.json"), JSON.stringify({
    apiVersion, entry: "plugin.mjs", capabilities: ids.map(id=>({kind:"observation",id,type:"Facts.Value"})),
  }));
  await writeFile(join(root,"spec/facts.uv"),"module Facts type Value = Int end type provides Value end provides end module");
  await writeFile(join(root,"spec/static.uv"),`import "./facts.uv"
module StaticChecks requires Facts.* end requires
  type Accept(n: Facts.Value) = n = 1 end type
  type Scope:point product kind:String,sources:String end product = record kind:"each",sources:"subject.ts" end record end type
  refinement facts abstract predicate StaticChecks.Accept end abstract observation Facts.Value scope StaticChecks.Scope end refinement
end module`);
  const marker = join(root, "loaded");
  const body = (result: unknown) => writeFile(join(plugin, "plugin.mjs"), `import { appendFileSync } from "node:fs";
appendFileSync(${JSON.stringify(marker)}, "x");
export default { run({kind}) { return { kind, batch: ${JSON.stringify(result)} }; } };`);
  const run = (status: number, ...args: string[]) => {
    const child = spawnSync(process.execPath, [cli, "verify", "--json", ...args], { cwd: root, encoding: "utf8", timeout: 15_000 });
    assert.ifError(child.error);
    assert.equal(child.status, status, child.stdout + child.stderr);
    return JSON.parse(child.stdout);
  };
  const result = () => run(1).obligations[0].checks[0].result;
  await manifest(3);
  await body({ status: "complete", rows: [] });
  assert.match(run(1, "--list").reason, /Incompatible plugin API/u);
  await assert.rejects(stat(marker), { code: "ENOENT" });
  await manifest(4);
  assert.equal(run(0, "--list").obligations[0].checks[0].freshness, "not-run");
  await assert.rejects(stat(marker), { code: "ENOENT" });
  assert.equal(run(0).obligations[0].checks[0].result.detail.observed, 0);
  assert.equal(await readFile(marker, "utf8"), "x");
  await manifest(4,["fixture.values","fixture.second"]);
  const ambiguous = run(0,"--list").obligations[0].checks[0];
  assert.equal(ambiguous.selection.key,"open");
  assert.match(ambiguous.selection.reason,/Multiple registered providers/u);
  assert.equal(await readFile(marker,"utf8"),"x");
  await manifest(4);
  await body({ status: "incomplete", reason: "fixture omitted an input" });
  assert.equal(run(0, "--list").obligations[0].checks[0].freshness, "stale");
  assert.equal(await readFile(marker, "utf8"), "x");
  assert.equal(result().verdict, "inconclusive");
  await body({ status: "complete", rows: [{ value: JSON.stringify(["unvibe-point-v1", ["string", "wrong"]]) }] });
  assert.equal(result().verdict, "execution-fault");
  await body({ status: "complete", rows: [{ value: JSON.stringify(["unvibe-point-v1", ["int", "2"]]) }] });
  assert.equal(result().verdict, "refuted");
  await body({ status: "complete", rows: [{ value: JSON.stringify(["unvibe-point-v1", ["int", "2"]]),
    location: { file: "unselected.ts", line: 1, column: 1 } }] });
  assert.equal(result().verdict, "execution-fault");
});


async function installWorkspacePlugins(root: string, plugins: readonly string[]) {
  const { symlink } = await import("node:fs/promises");
  const scope = join(root, "node_modules/@archeonis");
  await mkdir(scope, { recursive: true });
  for (const plugin of plugins) {
    await symlink(fileURLToPath(new URL(`../../../plugins/plugin-${plugin}`, import.meta.url)), join(scope, `unvibe-plugin-${plugin}`), "dir");
  }
}

async function installTypeScriptPlugin(root: string) {
  const { createRequire } = await import("node:module");
  const { symlink } = await import("node:fs/promises");
  const require = createRequire(new URL("../../../plugins/plugin-typescript/package.json", import.meta.url));
  await installWorkspacePlugins(root, ["typescript"]);
  await symlink(dirname(require.resolve("typescript/package.json")), join(root, "node_modules/typescript"), "dir");
}

test("CLI SUT and derived examples use the same canonical application contracts", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "uv-cli-runtime-plugins-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await runExecutionBindingScenario(root,cli,(suffix = "")=>import.meta.resolve("@archeonis/unvibe-kernel"+suffix));
});

test("installed TypeScript and Pi plugins expose typed diagnostics and cited qualitative evidence", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "uv-cli-evidence-plugins-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await installTypeScriptPlugin(root);
  await installWorkspacePlugins(root, ["pi-judge"]);
  await runEvidencePluginScenario(root, cli);
});

test("changed verification reruns only new, stale and technically failed checks", async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-changed-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"refinements"));
  await writeFile(join(root,"spec.uv"),"module Spec type Claim = 1=1 end type end module");
  await writeFile(join(root,"outcome"),"refuted");
  await writeFile(join(root,"refinements/changed.refinement.ts"),`
    import {appendFileSync,readFileSync} from "node:fs";
    import {specification,specificationObligation} from ${api()};
    const claim=specification("../spec.uv").claim("Spec.Claim");
    const verifier=(id,inputs,verify)=>({descriptor:{id,version:"1",inputs,
      capabilities:[{target:"specification",bases:["selected-specification"]}]},verify});
    export default {
      stable:specificationObligation(claim,{verifiers:{stable:verifier("stable",[],()=>{
        appendFileSync("calls","stable\\n"); return {verdict:"passed",basis:"selected-specification"};
      })}}),
      material:specificationObligation(claim,{verifiers:{material:verifier("material",["outcome"],()=>{
        appendFileSync("calls","material\\n");
        const verdict=readFileSync("outcome","utf8");
        if (verdict==="fault") throw new Error("temporary fixture fault");
        return {verdict,basis:"selected-specification"};
      })}}),
    };
  `);
  function verify(...options:string[]) {
    const run = spawnSync(process.execPath,[cli,"verify","--changed","--json",...options],{cwd:root,encoding:"utf8",timeout:60_000});
    assert.ifError(run.error);
    const report = JSON.parse(run.stdout);
    assert.ok(report.obligations,JSON.stringify(report));
    return {status:run.status,checks:Object.fromEntries(report.obligations.map(item=>[item.key,item.checks[0]]))};
  }
  const first = verify();
  assert.equal(first.status,1);
  assert.equal(first.checks.stable.execution,"ran");
  assert.equal(first.checks.material.execution,"ran");
  assert.equal(first.checks.material.executionReason,"new");
  const lock = await readFile(join(root,"proof-obligations.lock"),"utf8");
  const second = verify();
  assert.equal(second.status,1);
  assert.equal(second.checks.material.execution,"reused");
  assert.equal(second.checks.material.result.verdict,"refuted");
  assert.equal(second.checks.stable.execution,"reused");
  assert.equal(await readFile(join(root,"proof-obligations.lock"),"utf8"),lock);
  assert.deepEqual((await readFile(join(root,"calls"),"utf8")).trim().split("\n").sort(),["material","stable"]);
  await writeFile(join(root,"outcome"),"fault");
  assert.equal(verify().checks.material.result.verdict,"execution-fault");
  assert.equal(verify().checks.material.executionReason,"execution-fault");
  await writeFile(join(root,"outcome"),"inconclusive");
  assert.equal(verify().checks.material.execution,"ran");
  assert.equal(verify().checks.material.execution,"reused");
  await writeFile(join(root,"outcome"),"passed");
  const fixed = verify();
  assert.equal(fixed.status,0);
  assert.equal(fixed.checks.stable.execution,"reused");
  assert.equal(fixed.checks.material.execution,"ran");
  assert.equal(fixed.checks.material.executionReason,"stale");
  await rm(join(root,"outcome"));
  const absent = verify();
  assert.equal(absent.status,1);
  assert.equal(absent.checks.material.execution,"unavailable");
  assert.equal(absent.checks.material.freshness,"stale");
});

test("intent text and JSON preserve decision IDs, scoped evidence and independently reviewed mismatches",async(t)=>{
  const root=await mkdtemp(join(tmpdir(),"uv-cli-intent-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"spec"));
  const invoke=(...args:string[])=>spawnSync(process.execPath,[cli,...args,"--root",root],{encoding:"utf8",timeout:20_000});
  const run=(...args:string[])=>{
    const checked=invoke(...args);
    assert.ifError(checked.error);
    assert.equal(checked.status,0,checked.stderr+checked.stdout);
    return checked.stdout;
  };
  const entry="spec/permit.uv";
  const setModel=(result:boolean)=>writeFile(join(root,entry),`module Permit
    type MayUseRevoked:point Bool = ${result} end type
    type DeclaredRule = MayUseRevoked=${result} end type
    type Scope:point product kind:String end product = record kind:"finite" end record end type
    refinement Check abstract truth Permit.DeclaredRule end abstract end refinement
    refinement ScopedCheck abstract truth Permit.DeclaredRule end abstract scope Permit.Scope end refinement
  end module`);
  const modelFile=[
    {id:"permit.revoked",state:"confirmed",source:"permit decision 1",approval:{by:"permit owner",evidence:"transcript/1"},
      links:[{entry,declaration:["Permit","DeclaredRule"]}]},
    {id:"permit.missing",state:"confirmed",source:"permit decision 2",approval:{by:"permit owner",evidence:"transcript/2"},links:[]},
  ];
  async function save(review?:{by:string;outcome:string;rationale:string;fingerprint:string}) {
    await writeFile(join(root,"intent.json"),JSON.stringify({version:1,decisions:[{...modelFile[0],review},modelFile[1]]}));
  }
  const get=()=>JSON.parse(run("intent","--json"));
  await setModel(false);
  await save();
  run("verify","--obligation","Permit.Check");
  const correct=get();
  assert.equal(correct.version,1);
  assert.equal(correct.decisions[0].semanticReview.status,"absent");
  const obligations=correct.decisions[0].links[0].obligations;
  const check=obligations.find(({key})=>key==="Permit.ScopedCheck").checks[0];
  const executed=obligations.find(({key})=>key==="Permit.Check").checks[0];
  assert.equal(executed.result.basis,"selected-specification");
  const text=run("intent");
  assert.ok(text.includes(correct.decisions[0].id) && text.includes(correct.decisions[1].id));
  assert.ok(text.includes(`scope ${check.scope}`));
  assert.ok(text.includes(`planned ${check.plannedBasis}`));
  assert.ok(text.includes(`current · passed/${executed.result.basis}`));
  assert.ok(text.includes("unlinked") && correct.decisions[1].issues[0].code==="unlinked");

  const independentInput=join(root,"approved-query.json");
  const approvedUseAfterRevocation = "false";
  await writeFile(independentInput,JSON.stringify({target:"Permit.MayUseRevoked",judgment:"point-contract"}));
  const observe=()=>JSON.parse(run("verify","--entry",entry,"--request",independentInput));
  assert.equal(observe().observation,approvedUseAfterRevocation);
  const review={by:"permit assessor",outcome:"aligned",rationale:"The owner disallows use after revocation.",
    fingerprint:correct.decisions[0].semanticReview.fingerprint};
  await save(review);
  assert.equal(get().decisions[0].semanticReview.status,"current");

  await setModel(true);
  run("verify","--obligation","Permit.Check");
  assert.equal(observe().status,"verified");
  assert.notEqual(observe().observation,approvedUseAfterRevocation);
  const changed=get().decisions[0];
  assert.equal(changed.links[0].status,"resolved");
  assert.equal(changed.semanticReview.status,"stale");
  await save({...review,outcome:"misaligned",rationale:"The linked rule allows using the revoked permit.",
    fingerprint:changed.semanticReview.fingerprint});
  const lock=join(root,"proof-obligations.lock");
  const saved=await readFile(lock,"utf8");
  const verified=get().decisions[0];
  assert.equal(verified.semanticReview.status,"current");
  assert.equal(verified.semanticReview.record.outcome,"misaligned");
  assert.ok(verified.issues.some(({code})=>code==="semantic-review-misaligned"));
  assert.match(run("intent"),/semantic review: current \(misaligned by permit assessor\)/u);
  assert.equal(await readFile(lock,"utf8"),saved);
});

test("the frozen permit example distinguishes authorized traces and reports a removed rule",async(t)=>{
  const { CollectionPoint, createPointOracle, decodePoint, RecordPoint, VariantPoint } = await import("@archeonis/unvibe-kernel");
  const source=fileURLToPath(new URL("../../../examples/permit-intent/",import.meta.url));
  const root=await mkdtemp(join(tmpdir(),"uv-permit-evidence-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await cp(source,root,{recursive:true,filter:path=>!path.endsWith("proof-obligations.lock")});
  const scope=join(root,"node_modules/@archeonis");
  await mkdir(scope,{recursive:true});
  await symlink(dirname(fileURLToPath(import.meta.resolve("@archeonis/unvibe-sut-api"))),join(scope,"unvibe-sut-api"),"dir");
  const history=JSON.parse(await readFile(join(root,"decision-history.json"),"utf8"))["permit.revoked-on-denial"];
  async function traces(projectRoot:string, declaration:string, commands:string[]) {
    const oracle=await createPointOracle({projectRoot,specification:"spec/permit.uv",declaration});
    const graph=oracle.expected([]);
    assert.ok(graph instanceof RecordPoint);
    const { initial, edges }=graph.fields;
    assert.ok(initial instanceof CollectionPoint && edges instanceof CollectionPoint);
    let paths=initial.items.map(state=>({state,observations:[] as string[]}));
    for (const command of commands) {
      paths=paths.flatMap(path=>edges.items.flatMap(edge=>{
        assert.ok(edge instanceof RecordPoint);
        const { source,target,observation }=edge.fields;
        assert.ok(observation instanceof VariantPoint && observation.tag==="Visible" && observation.payload instanceof RecordPoint);
        const {label,output}=observation.payload.fields;
        assert.equal(typeof output,"string");
        return source===path.state && label===command ? [{state:target,observations:[...path.observations,String(output)]}] : [];
      }));
    }
    return paths.map(({observations})=>observations.join(",")).sort();
  }
  assert.deepEqual(await traces(join(root,"fixtures/underspecified"),"PermitBeforeDecision.Model",history.before.commands),
    history.before.modelAlternatives.map((output:string)=>"recorded,"+output).sort());
  assert.deepEqual(await traces(root,"Permit.Model",history.after.commands),["recorded,"+history.after.approvedObservation]);

  function run(code:number,...args:string[]) {
    const child=spawnSync(process.execPath,[cli,...args,"--root",root,"--json"],{encoding:"utf8",timeout:60_000});
    assert.ifError(child.error);
    assert.equal(child.status,code,child.stderr+child.stdout);
    return JSON.parse(child.stdout);
  }
  assert.equal(run(0,"verify","--obligation","Permit.RevocationRule").status,"accepted");
  const conformance=run(1,"verify","--obligation","Permit.Conforms").obligations[0];
  assert.ok(conformance.checks.some(check=>check.key==="mbt" && check.result.basis==="empirical" && check.result.verdict==="inconclusive"));
  assert.deepEqual(run(0,"intent").decisions[0].issues,[]);

  const implementationFile=join(root,"permit.mjs");
  const implementation=await readFile(implementationFile,"utf8");
  const mutant=implementation.replace('return "rejected";', 'return "allowed";');
  assert.notEqual(mutant,implementation);
  await writeFile(implementationFile,mutant);
  assert.equal(run(0,"verify","--obligation","Permit.RevocationRule").status,"accepted");
  const broken=run(1,"verify","--obligation","Permit.Conforms").obligations[0].checks.find(check=>check.key==="mbt").result;
  assert.equal(broken.verdict,"refuted");
  assert.equal(broken.detail.replayed,true);
  assert.deepEqual(broken.detail.trace.map((wire:string)=>{
    const command=decodePoint(wire);
    assert.ok(command instanceof VariantPoint);
    return command.tag;
  }),history.after.commands);
  assert.equal(decodePoint(broken.detail.observed),"allowed");
  await writeFile(implementationFile,implementation);

  const file=join(root,"spec/permit.uv");
  const active=await readFile(file,"utf8");
  await writeFile(file,active.replace(/^    type DeniedReviewRevokes.*\n|^    refinement RevocationRule.*\n/gmu,""));
  assert.equal(run(0,"verify","--obligation","Permit.InitialState").status,"accepted");
  const impacted=run(0,"intent").decisions[0];
  assert.equal(impacted.id,"permit.revoked-on-denial");
  assert.deepEqual(impacted.issues.map(({code})=>code),["dangling"]);
});

test("challenge presents both permit traces and leaves user approval untouched",async(t)=>{
  const fixture=fileURLToPath(new URL("../../../examples/permit-intent/fixtures/underspecified/",import.meta.url));
  const root=await mkdtemp(join(tmpdir(),"uv-cli-challenge-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await cp(fixture,root,{recursive:true});
  const intentPath=join(root,"intent.json");
  const pending=await readFile(intentPath,"utf8");
  function run(code:number,...args:string[]) {
    const child=spawnSync(process.execPath,[cli,"challenge","--root",root,"--request","challenge.json",...args],
      {encoding:"utf8",timeout:60_000});
    assert.ifError(child.error);
    assert.equal(child.status,code,child.stderr+child.stdout);
    return child.stdout;
  }
  const text=run(0);
  assert.match(text,/Decision permit\.revoked-on-denial: open/u);
  assert.match(text,/Trace 1[\s\S]+DenyReview[\s\S]+Use[\s\S]+Trace 2[\s\S]+DenyReview[\s\S]+Use/u);
  assert.match(text,/Distinct results: ("rejected"; "allowed"|"allowed"; "rejected")/u);
  const found=JSON.parse(run(0,"--json","--save","pair.json"));
  assert.equal(found.version,1);
  assert.equal(found.status,"pair-found");
  assert.deepEqual(JSON.parse(await readFile(join(root,"pair.json"),"utf8")),found.witnesses);
  assert.equal(JSON.parse(run(0,"--json","--replay","pair.json")).status,"rechecked");
  assert.equal(await readFile(intentPath,"utf8"),pending);

  const alternative=JSON.parse(pending);
  const {note:_question,...decision}=alternative.decisions[0];
  const evidence="rationale/temporary-permits";
  const deliberate={...decision,state:"confirmed",approval:{by:"example permit owner",evidence}};
  await mkdir(join(root,"rationale"));
  await writeFile(join(root,evidence),"Both results are permitted until the independent authority completes review.\n");
  const approved=JSON.stringify({...alternative,decisions:[deliberate]});
  await writeFile(intentPath,approved);
  const stillBoth=JSON.parse(run(0,"--json"));
  assert.equal(stillBoth.status,"pair-found");
  assert.equal(stillBoth.decision.approval.evidence,evidence);
  assert.equal(await readFile(intentPath,"utf8"),approved);
  const before=await readFile(join(root,"pair.json"),"utf8");
  assert.equal(JSON.parse(run(1,"--json","--save","pair.json")).status,"execution-fault");
  assert.equal(await readFile(join(root,"pair.json"),"utf8"),before);

  const approvedExample=fileURLToPath(new URL("../../../examples/permit-intent/",import.meta.url));
  const confirmedRevocation=JSON.parse(await readFile(join(approvedExample,"intent.json"),"utf8")).decisions[0];
  const history=JSON.parse(await readFile(join(approvedExample,"decision-history.json"),"utf8"));
  assert.equal(confirmedRevocation.id,stillBoth.decision.id);
  assert.equal(confirmedRevocation.state,"confirmed");
  assert.notEqual(confirmedRevocation.approval.evidence,stillBoth.decision.approval.evidence);
  assert.equal(history[confirmedRevocation.id].after.approvedObservation,"rejected");

  const timed=JSON.parse(run(1,"--json","--timeout","0"));
  assert.equal(timed.status,"open");
  assert.equal(timed.reason,"timeout");
  const queryPath=join(root,"challenge.json");
  const query=JSON.parse(await readFile(queryPath,"utf8"));
  query.scope.maxSteps=1;
  await writeFile(queryPath,JSON.stringify(query));
  const bounded=JSON.parse(run(0,"--json"));
  assert.equal(bounded.status,"no-pair");
  assert.equal(bounded.scope.maxSteps,1);
  assert.equal(JSON.parse(run(1,"--json","--replay","pair.json")).status,"stale");
  await writeFile(join(root,"malformed.json"),'{"version":1,"version":1}');
  assert.equal(JSON.parse(run(1,"--json","--replay","malformed.json")).status,"invalid");
});

test("challenge CLI compares a pinned pair against the clarified permit model",async(t)=>{
  const corrected=fileURLToPath(new URL("../../../examples/permit-intent/",import.meta.url));
  const original=join(corrected,"fixtures/underspecified");
  const output=await mkdtemp(join(tmpdir(),"uv-challenge-comparison-"));
  t.after(()=>rm(output,{recursive:true,force:true}));
  const pair=join(output,"pair.json");
  const run=(...args:string[])=>spawnSync(process.execPath,[cli,"challenge","--root",original,
    "--request","challenge.json",...args],{encoding:"utf8",timeout:60_000});
  const found=run("--save",pair,"--json");
  assert.equal(found.status,0,found.stderr+found.stdout);
  const compared=run("--replay",pair,"--compare-root",corrected,"--compare-entry","spec/permit.uv",
    "--compare-target","Permit.Model","--json");
  assert.equal(compared.status,0,compared.stderr+compared.stdout);
  const record=JSON.parse(compared.stdout);
  assert.equal(record.status,"compared");
  const observable=record.observations.map(row=>[JSON.parse(row.observation)[1][1],row.status]);
  assert.deepEqual(Object.fromEntries(observable),{allowed:"rejected",rejected:"admitted"});
});
