import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import { pluginApiVersion } from "../../src/refinement/plugin-runtime.ts";
import type { ModelTransitionGraph, VerificationPlugin } from "@archeonis/unvibe-plugin-api";
import { encodePoint, loadModel } from "@archeonis/unvibe-kernel";
import { runModelCheck } from "../../dist/refinement/model-check.js";
import { portableModelTrace, projectModelTrace } from "../../src/refinement/model-trace.ts";

const id = (name: string) => JSON.stringify(["Fixture", name]);

test("portable paths identify events independently of edge numbering and keep explicit self-loops", () => {
  const states = [encodePoint(0n),encodePoint(1n)];
  const event = {kind:"visible" as const,direction:"input" as const,
    label:encodePoint("first"),input:encodePoint(0n),output:encodePoint(1n)};
  const graph: ModelTransitionGraph = {states,initial:[0],terminal:[1],transitions:[
    {id:0,from:0,to:1,event},
    {id:1,from:0,to:1,event:{...event,label:encodePoint("second")}},
    {id:2,from:0,to:0,event:{kind:"silent"}},
  ]};
  const trace = portableModelTrace(graph,{kind:"trace",states,transitions:[0]});
  assert.ok(trace);
  const reordered = {...graph,transitions:graph.transitions.toReversed().map((edge,index)=>({...edge,id:index}))};
  assert.deepEqual(projectModelTrace(reordered,trace).transitions,[2]);
  const different = portableModelTrace(graph,{kind:"trace",states,transitions:[1]});
  assert.notDeepEqual(trace,different);
  assert.throws(() => projectModelTrace({...graph,transitions:graph.transitions.slice(1)},trace),/unique transition/);
  assert.throws(() => projectModelTrace(graph,{...trace,states:states.toReversed()}),/initial state/);
  assert.throws(() => projectModelTrace(graph,{...trace,loopStart:1}),/shape/);
  assert.throws(() => projectModelTrace(graph,trace,graph.transitions.length),/work limit/);
  const indistinguishable = {...graph,transitions:[...graph.transitions,{...graph.transitions[0],id:3}]};
  assert.equal(portableModelTrace(indistinguishable,{kind:"trace",states,transitions:[0]}),undefined);
  assert.throws(() => projectModelTrace(indistinguishable,trace),/unique transition/);
  assert.equal(portableModelTrace(graph,{kind:"trace",states:[states[0]],loopStart:0,transitions:[null]})?.transitions[0],null);
  const explicit = portableModelTrace(graph,{kind:"trace",states:[states[0]],loopStart:0,transitions:[2]});
  assert.equal(typeof explicit?.transitions[0],"string");
});

async function file(t: TestContext, spec: string) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-model-plugin-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "spec.uv"), spec);
  return { projectRoot, entry: "spec.uv" };
}

test("a model plugin receives a quantified Alloy query with resolved expressions and exact bounds", async (t) => {
  const { projectRoot, entry } = await file(t, `module Fixture
    type Allowed = Restricted(Int, n=>n>=0 and n<=10) end type
    type Empty = Restricted(Int, n=>n<0 and n>=0) end type
    type Claim = forall value:Allowed where value<=9 end forall end type
  end module`);
  const loaded = await loadModel({ projectRoot, specification: entry });
  assert.equal(loaded.status, "loaded");
  const { model } = loaded;
  const bound = model.specification.symbols.find(({ name }) => name === "value")!.id;
  const scope = { kind: "finite", bounds: [{ binding: bound, minimum: "0", maximum: "10" }] } as const;
  const backend = {
    engine: { name: "Alloy contract fixture", version: "fixture" },
    run(invocation) {
      assert.equal(invocation.kind, "model-check");
      const { request, host } = invocation;
      assert.equal(request.model.digest, model.digest);
      assert.deepEqual(request.scope, scope);
      assert.ok(Object.isFrozen(request.scope.bounds![0]));
      assert.deepEqual(request.claim, { kind: "truth", declaration: id("Claim") });
      const claim = request.model.declarations.find(({ id: declaration }) => declaration === id("Claim"))!;
      assert.equal(claim.body.kind, "forall");
      const [binding] = claim.body.bindings;
      assert.equal(binding.kind, "domain-binding");
      assert.ok(request.model.references.some(({ targetId, span }) =>
        targetId === id("Allowed") && span.start.offset === binding.source.span.start.offset));
      assert.ok(request.model.lexicalReferences.some(({ bindingId }) => bindingId === bound));
      assert.equal(host.evaluateTruth(id("Claim"), []).status, "inconclusive");
      return { kind: "model-check", result: { status: "refuted", counterexample: { kind: "assignment", values: { [bound]: host.encodeValue(10n) } } } };
    },
  } satisfies VerificationPlugin;
  const result = await runModelCheck(model, { scope, claim: { kind: "truth", declaration: id("Claim") } }, backend);
  assert.deepEqual(result.result, { status: "refuted", counterexample: { kind: "assignment", values: { [bound]: encodePoint(10n) } } });
  assert.deepEqual(result.query.scope, scope);
  const counterexample = { kind:"assignment",values:{[bound]:encodePoint(10n)} } as const;
  const wrongTruth = await runModelCheck(model,result.query,{
    ...backend,run:() => ({kind:"model-check",result:{status:"verified",witness:counterexample}}),
  });
  assert.equal(wrongTruth.result.status,"invalid");
  const inhabitation = {scope:{kind:"finite"},claim:{kind:"inhabitation",declaration:id("Allowed")}} as const;
  const member = {kind:"assignment",values:{[id("Allowed")]:encodePoint(10n)}} as const;
  const wrongInhabitation = await runModelCheck(model,inhabitation,{
    ...backend,run:() => ({kind:"model-check",result:{status:"refuted",counterexample:member}}),
  });
  assert.equal(wrongInhabitation.result.status,"invalid");
  const missingInhabitation = await runModelCheck(model,inhabitation,{
    ...backend,run:() => ({kind:"model-check",result:{status:"verified"}}),
  });
  assert.equal(missingInhabitation.result.status,"invalid");
  const boundedReplay = await runModelCheck(model,{...result.query,scope:{kind:"depth",maxSteps:1}},backend,
    {assignmentReplay:counterexample});
  assert.equal(boundedReplay.result.status,"invalid");
  const unsupported = await runModelCheck(model, result.query, {
    ...backend, run: () => ({ kind: "model-check", result: { status: "unsupported", reason: "The required encoding is unavailable" } }),
  });
  assert.equal(unsupported.result.status, "unsupported");
  const invalid = await runModelCheck(model, { ...result.query, scope: { kind: "depth", maxSteps: -1 } }, {
    ...backend, run: () => assert.fail("Invalid scope reached the backend"),
  });
  assert.equal(invalid.result.status, "invalid");
  const noWitness = await runModelCheck(model, { scope: { kind: "finite" }, claim: { kind: "inhabitation", declaration: id("Empty") } }, {
    ...backend, run: () => ({ kind: "model-check", result: { status: "refuted", counterexample: { kind: "absence" } } }),
  });
  assert.deepEqual(noWitness.result, { status: "refuted", counterexample: { kind: "absence" } });
});

test("a TLC plugin receives a projected behavior graph, temporal goal and lasso evidence contract", async (t) => {
  const source = await file(t, `import Behavior.*
module Fixture requires Behavior.* end requires
    type Model:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Unit)) =
      record nodes:set[0,1,2],initial:set[0],terminal:set[2],labels:set["Ack"],inputLabels:set[],
        edges:set[
          record source:0,target:1,observation:Variant("Tau",unit) end record,
          record source:1,target:1,observation:Variant("Tau",unit) end record,
          record source:1,target:2,observation:Variant("Visible",record label:"Ack",input:unit,output:unit end record) end record
        ] end record
    end type
    type Waiting(s:Int) = s=1 end type
    type Acknowledged(s:Int) = s=2 end type
end module`);
  const claim = {
    kind: "behavior", system: { kind: "behavior", declaration: id("Model") },
    property: { kind: "leads-to", trigger: id("Waiting"), response: id("Acknowledged") },
  } as const;
  const backend = {
    engine: { name: "TLC contract fixture", version: "fixture" },
    run(invocation) {
      assert.equal(invocation.kind, "model-check");
      const { request, host } = invocation;
      assert.deepEqual(request.claim, claim);
      const projection = host.readBehavior(id("Model"));
      assert.equal(projection.status, "available");
      const graph = projection.value;
      assert.deepEqual(graph.initial, [0]);
      assert.deepEqual(graph.terminal, [2]);
      assert.deepEqual(graph.states.map(host.decodeValue), [0n, 1n, 2n]);
      assert.deepEqual(host.evaluateTruth(id("Acknowledged"), [graph.states[1]]), { status: "available", value: false });
      const start = graph.transitions.find(({ from, to }) => from === 0 && to === 1)!;
      const loop = graph.transitions.find(({ from, to }) => from === 1 && to === 1)!;
      assert.deepEqual(loop.event, { kind: "silent" });
      assert.equal(graph.transitions.find(({ to }) => to === 2)?.event.kind, "visible");
      return { kind: "model-check", result: { status: "refuted", counterexample: {
        kind: "trace", states: [graph.states[0], graph.states[1]], transitions: [start.id, loop.id], loopStart: 1,
      } } };
    },
  } satisfies VerificationPlugin;
  const result = await runModelCheck(source, { scope: { kind: "finite" }, claim }, backend);
  assert.equal(result.result.status, "refuted");
  assert.equal(result.result.counterexample.kind, "trace");
  assert.deepEqual(result.result.counterexample.states, [encodePoint(0n), encodePoint(1n)]);
  assert.equal(result.result.counterexample.loopStart, 1);

  const search = {...claim,property:{kind:"reachability",target:id("Acknowledged")}} as const;
  const unchecked = await runModelCheck(source,{scope:{kind:"finite"},claim:search}, {
    ...backend,run:() => ({kind:"model-check",result:{status:"verified"}}),
  });
  assert.equal(unchecked.result.status,"invalid");
  const truncated = await runModelCheck(source,{scope:{kind:"depth",maxSteps:1},claim:search}, {
    ...backend,run:() => ({kind:"model-check",result:{status:"refuted",counterexample:{kind:"absence"}}}),
  });
  assert.equal(truncated.result.status,"invalid");
  const wrongTarget = await runModelCheck(source,{scope:{kind:"finite"},claim:search}, {
    ...backend,run:() => ({kind:"model-check",result:{status:"verified",witness:{
      kind:"trace",states:[encodePoint(0n)],transitions:[],
    }}}),
  });
  assert.equal(wrongTarget.result.status,"invalid");
});

test("the CLI discovers one plugin for observations, truth and depth-limited safety", async (t) => {
  const { projectRoot } = await file(t, "");
  const put = (path: string, value: string) => writeFile(join(projectRoot, path), value);
  await mkdir(join(projectRoot, "spec"));
  await mkdir(join(projectRoot, "node_modules/mixed-fixture"), { recursive: true });
  await put("package.json", JSON.stringify({ unvibe: { plugins: [{ package: "mixed-fixture", setup: "setup.mjs" }] } }));
  await put("setup.mjs", "export default { enable: true };");
  await put("subject.txt", "real subject");
  await put("node_modules/mixed-fixture/package.json", JSON.stringify({
    name: "mixed-fixture", version: "1.0.0", exports: { "./unvibe-plugin.json": "./unvibe-plugin.json" },
  }));
  await put("node_modules/mixed-fixture/unvibe-plugin.json", JSON.stringify({
    apiVersion: pluginApiVersion, entry: "plugin.mjs",
    capabilities: [
      { kind: "model-check", id: "finite", claims: ["truth", "invariant"], scopes: ["finite"] },
      { kind: "observation", id: "facts", type: "Fixture.Fact" },
      { kind: "model-check", id: "depth", claims: ["invariant"], scopes: ["depth"] },
    ],
  }));
  await put("node_modules/mixed-fixture/plugin.mjs", `
    import assert from "node:assert/strict";
    import { appendFileSync, readFileSync } from "node:fs";
    appendFileSync("loaded", "loaded\\n");
    export function createPlugin(settings) {
      assert.equal(settings.enable, true);
      appendFileSync("loaded", "setup\\n");
      return {
        engine: { name: "mixed fixture", version: "1" },
        run({ kind, capability, request, host }) {
          appendFileSync("loaded", kind + ":" + (capability ?? request.capability) + "\\n");
          if (kind === "observation") {
            assert.equal(request.capability, "facts");
            const text = readFileSync(request.files[0], "utf8");
            return { kind, batch: { status: "complete", rows: [{ value: host.encodeValue(text) }] } };
          }
          if (capability === "finite") {
            assert.equal(request.claim.kind, "truth");
            assert.equal(host.evaluateTruth(request.claim.declaration, []).value, true);
            return { kind, result: { status: "verified" } };
          }
          assert.equal(capability, "depth");
          assert.deepEqual(request.scope, { kind: "depth", maxSteps: 1 });
          assert.equal(request.claim.property.kind, "invariant");
          assert.equal(host.readBehavior(request.claim.system.declaration).status, "available");
          return { kind, result: { status: "unsupported", reason: "Mixed fixture has no depth-search implementation" } };
        }
      };
    }
  `);
  await put("spec/fixture.uv", `import Behavior.*
module Fixture requires Behavior.* end requires
    type Fact = String end type
    type Read(value:Fact) = value="real subject" end type
    type Claim = Unit end type
    type Model:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Unit)) =
      record nodes:set[0],initial:set[0],terminal:set[0],labels:set[],inputLabels:set[],edges:set[] end record
    end type
    type Safe(s:Int) = s=0 end type
    type Files:point product kind:String,sources:String end product = record kind:"each",sources:"subject.txt" end record end type
    type Depth:point product kind:String,maxSteps:Int end product = record kind:"depth",maxSteps:1 end record end type
    refinement Observation abstract predicate Fixture.Read end abstract observation Fixture.Fact scope Fixture.Files end refinement
    refinement Truth abstract truth Fixture.Claim end abstract end refinement
    refinement Safety abstract safety Fixture.Model end abstract scope Fixture.Depth invariant Fixture.Safe end refinement
end module`);
  const cli = fileURLToPath(new URL("../../../cli/bin/unvibe.mjs", import.meta.url));
  function run(expected: number, ...args: string[]) {
    const child = spawnSync(process.execPath, [cli, "verify", "--json", ...args], { cwd: projectRoot, encoding: "utf8", timeout: 30_000 });
    assert.ifError(child.error);
    assert.equal(child.status, expected, child.stdout + child.stderr);
    return Object.fromEntries(JSON.parse(child.stdout).obligations.map((obligation) => [obligation.key, obligation.checks[0]]));
  }
  const listed = run(0, "--list");
  assert.deepEqual(listed["Fixture.Observation"].selection.observations, ["Fixture.Fact"]);
  assert.equal(listed["Fixture.Truth"].selection.key, "semantic");
  assert.equal(listed["Fixture.Safety"].selection.key, "safety");
  const mentionsBackend = /"(?:plugin|capability|engine)"|mixed fixture/iu;
  assert.doesNotMatch(JSON.stringify(listed), mentionsBackend);
  await assert.rejects(readFile(join(projectRoot, "loaded")), { code: "ENOENT" });

  const executed = run(1);
  assert.equal(executed["Fixture.Observation"].result.verdict, "passed");
  assert.equal(executed["Fixture.Truth"].result.basis, "selected-specification");
  assert.equal(executed["Fixture.Truth"].result.verdict, "passed");
  assert.equal(executed["Fixture.Safety"].result.verdict, "inconclusive");
  assert.equal(executed["Fixture.Safety"].result.reason, "The model checker has no depth-search implementation");
  assert.doesNotMatch(JSON.stringify(executed), mentionsBackend);
  const marker = (await readFile(join(projectRoot, "loaded"), "utf8")).trim().split("\n");
  assert.deepEqual(marker.sort(), ["loaded", "model-check:depth", "model-check:finite", "observation:facts", "setup"]);
  const statePath = join(projectRoot, "proof-obligations.lock");
  const state = JSON.parse(await readFile(statePath, "utf8"));
  const saved = state.records[executed["Fixture.Safety"].id].result;
  const oldBackend = {plugin:"unvibe-fixture",capability:"depth",engine:{name:"mixed fixture",version:"1"}};
  saved.detail = {...saved.detail,...oldBackend,prerequisites:[{
    engine:oldBackend.engine,result:{status:"verified",evidence:"Mixed fixture confirmed the prerequisite"},
  }]};
  saved.reason = saved.detail.result.reason = "Mixed fixture has no depth-search implementation";
  const oldState = JSON.stringify(state);
  await writeFile(statePath,oldState);
  const displayed = run(0,"--list")["Fixture.Safety"].result;
  assert.doesNotMatch(JSON.stringify(displayed),mentionsBackend);
  assert.equal(displayed.reason,executed["Fixture.Safety"].result.reason);
  assert.equal(displayed.detail.prerequisites[0].result.evidence,"The model checker confirmed the prerequisite");
  assert.equal(await readFile(statePath,"utf8"),oldState);
  await put("setup.mjs", "export default { enable: false };");
  assert.ok(Object.values(run(0, "--list")).every((check) => check.freshness === "stale"));
});

test("scalar queries distinguish trusted UNSAT, native SAT counterexamples and solver uncertainty",async t=>{
  const source = await file(t,`module Fixture
    type Positive = Restricted(Int, n=>n>0) end type
    type Nonnegative = Restricted(Int, n=>n>=0) end type
    type Empty = Restricted(Int, n=>n>0 and n<0) end type
    type Included : Positive = Nonnegative end type
    type Global : Never = Restricted(Int, x=>forall y:Int where y=x end forall) end type
    type ExactPoint : Never = 3 end type
    type Claim = forall value:Int where value<900719925474099300001 end forall end type
    type Safe = forall value:Int where value+1>value end forall end type
    type Negated = not ([0][1]=0) end type
    type Conjoined = Never and [0][1]=0 end type
    type Disjoined = Unit or [0][1]=0 end type
    type UnknownAnd = Unit and [0][1]=0 end type
    type UnknownOr = Never or [0][1]=0 end type
  end module`);
  const model = await loadModel({projectRoot:source.projectRoot,specification:source.entry});
  assert.equal(model.status,"loaded");
  const bound = model.model.specification.symbols.find(({name,kind})=>name === "value" && kind === "binding")!.id;
  const scope = {kind:"unbounded" as const};
  const query = (kind:"truth"|"inclusion"|"inhabitation",name:string)=>({scope,claim:{kind,declaration:id(name)}});
  const engine = {name:"Diagnostic fixture",version:"0.0.1"};
  const solve = (result: import("@archeonis/unvibe-plugin-api").ModelCheckResult): VerificationPlugin => ({
    engine,run(){return {kind:"model-check",result};},
  });
  const solver = {conclusion:"unsat",translationRevision:"linear-v1"} as const;
  const assignment = (key:string,value:bigint)=>({kind:"assignment" as const,values:{[key]:encodePoint(value)}});
  const answer = await runModelCheck(source,query("truth","Safe"),solve({status:"verified",solver}));
  assert.equal(answer.result.status,"verified");
  assert.equal(answer.solverEvidence?.replayable,false);
  assert.match(answer.solverEvidence?.backendFingerprint ?? "",/^[0-9a-f]{64}$/u);
  assert.equal(answer.solverEvidence?.translationRevision,"linear-v1");
  assert.equal(answer.solverEvidence?.backendVersion,engine.version);
  assert.doesNotMatch(JSON.stringify(answer),/Diagnostic fixture/u);
  const witness = assignment(bound,900719925474099300001n);
  const included = assignment(id("Included"),0n);
  const expected = [
    [query("truth","Safe"),{status:"verified"},"invalid"],
    [query("truth","Safe"),{status:"verified",witness:{kind:"closed",states:[0]}},"invalid"],
    [query("truth","Claim"),{status:"refuted",counterexample:witness},"refuted"],
    [query("truth","Claim"),{status:"refuted",counterexample:assignment(bound,1n)},"invalid"],
    [query("inclusion","Included"),{status:"refuted",counterexample:included},"refuted"],
    [query("inclusion","Included"),{status:"refuted",counterexample:assignment(id("Included"),5n)},"invalid"],
    [query("inhabitation","Positive"),{status:"verified",witness:assignment(id("Positive"),2n)},"verified"],
    [query("inhabitation","Empty"),{status:"refuted",counterexample:{kind:"absence"},solver},"refuted"],
    [query("truth","Safe"),{status:"inconclusive",diagnostic:"solver-unknown",reason:"Solver returned unknown"},"inconclusive"],
    [query("truth","Safe"),{status:"inconclusive",diagnostic:"timeout",reason:"Solver timed out"},"inconclusive"],
    [query("truth","Safe"),{status:"unsupported",reason:"Nonlinear expression"},"unsupported"],
  ] as const;
  for (const [request,result,verdict] of expected) {
    const report = await runModelCheck(source,request,solve(result));
    assert.equal(report.result.status,verdict,JSON.stringify(report));
  }
  assert.equal((await runModelCheck(source,query("inclusion","Included"),solve({status:"inconclusive",reason:"Unused"}),
    {assignmentReplay:included})).result.status,"refuted");
  const finiteInclusion = {...query("inclusion","Included"),scope:{kind:"finite" as const}};
  for (const result of [{status:"verified"},{status:"verified",witness:{kind:"closed",states:[0]}}] as const) {
    assert.equal((await runModelCheck(source,finiteInclusion,solve(result))).result.status,"invalid");
  }
  for (const request of [{...query("truth","Safe"),scope:{...scope,maxSteps:3}},query("inclusion","Positive")]) {
    assert.equal((await runModelCheck(source,request,solve({status:"verified",solver}))).result.status,"invalid");
  }
  for (const invalidSolver of [null,{conclusion:"unsat",translationRevision:7}]) {
    const result = {status:"verified",solver:invalidSolver} as unknown as import("@archeonis/unvibe-plugin-api").ModelCheckResult;
    assert.equal((await runModelCheck(source,query("truth","Safe"),solve(result))).result.status,"invalid");
  }
  const global = assignment(id("Global"),1n);
  const proposed = solve({status:"refuted",counterexample:global});
  const finite = {kind:"finite",carrier:{values:[encodePoint(1n),encodePoint(2n)],provenance:"authored pair"}} as const;
  const excludes = await runModelCheck(source,{...query("inclusion","Global"),scope:finite},proposed);
  assert.equal(excludes.result.status,"invalid");
  const exact = solve({status:"refuted",counterexample:assignment(id("ExactPoint"),3n)});
  const outside = await runModelCheck(source,{...query("inclusion","ExactPoint"),scope:finite},exact);
  assert.equal(outside.result.status,"refuted");
  const domainOutside = await runModelCheck(source,{...query("inclusion","Included"),scope:finite},solve({status:"refuted",counterexample:included}));
  assert.equal(domainOutside.result.status,"invalid");
  const missing = await runModelCheck(source,query("inclusion","Global"),proposed);
  assert.equal(missing.result.status,"inconclusive");
  const observe: VerificationPlugin = {engine,run(invocation) {
    assert.equal(invocation.kind,"model-check");
    assert.deepEqual(invocation.host.evaluateTruth(id("Conjoined"),[]),{status:"available",value:false});
    assert.deepEqual(invocation.host.evaluateTruth(id("Disjoined"),[]),{status:"available",value:true});
    for (const name of ["Negated","UnknownAnd","UnknownOr"]) {
      assert.equal(invocation.host.evaluateTruth(id(name),[]).status,"inconclusive",name);
    }
    return {kind:"model-check",result:{status:"inconclusive",reason:"Native truth table observed"}};
  }};
  assert.equal((await runModelCheck(source,query("truth","Safe"),observe)).result.status,"inconclusive");
});

test("version 6 scalar dispatch preserves finite and depth routes and rejects mixed settings",async t=>{
  const root = await mkdtemp(join(tmpdir(),"unvibe-scalar-plan-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const pkg = "fixture-route", installed = join(root,"node_modules",pkg);
  await mkdir(installed,{recursive:true});
  await mkdir(join(root,"spec"));
  const packageFile = join(installed,"unvibe-plugin.json");
  const capability = (id:string,claims:string[],scopes:string[])=>({id,claims,scopes,kind:"model-check"});
  const manifest = (apiVersion:number)=>JSON.stringify({apiVersion,entry:"check.mjs",capabilities:[
    capability("unbounded",["inclusion","truth","inhabitation","constructive"],["unbounded"]),
    capability("finite",["inhabitation"],["finite"]),
    capability("depth",["reachability"],["depth"]),
  ]});
  await writeFile(join(installed,"check.mjs"),`const handler = {
    engine:{name:"Routing fixture",version:"0.1.0"},
    check(request) { return {status:"inconclusive", diagnostic:request.scope.kind, reason:"Observed dispatched scope"}; },
  };
  export default {modelChecks:{finite:handler,unbounded:handler,depth:handler}};`);
  await writeFile(join(installed,"package.json"),JSON.stringify({name:pkg,version:"0.1.0",
    exports:{"./unvibe-plugin.json":"./unvibe-plugin.json"}}));
  const spec = `import Behavior.*
module Fixture requires Behavior.* end requires
    type Steps:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Int)) =
      record nodes:set[0],initial:set[0],terminal:set[0],labels:set[],inputLabels:set[],edges:set[] end record
    end type
    type Reached(state:Int) = state=0 end type
    type ScopeValues:point Set(Int) = set[0] end type
    type Domain = Restricted(Int,n=>n>=0) end type
    type Included : Int = Domain end type
    type Symbolic:point product kind:String end product = record kind:"unbounded" end record end type
    type Finite:point product kind:String end product = record kind:"finite" end record end type
    type Depth:point product kind:String,maxSteps:Int end product = record kind:"depth",maxSteps:1 end record end type
    refinement Unbounded abstract inclusion Fixture.Included end abstract scope Fixture.Symbolic end refinement
    refinement FiniteClaim abstract inhabitation Fixture.Domain end abstract scope Fixture.Finite carrier Fixture.ScopeValues end refinement
    refinement Bounded abstract reachability Fixture.Steps Fixture.Reached end abstract scope Fixture.Depth end refinement
  end module`;
  const source = join(root,"spec","route.uv");
  await writeFile(source,spec);
  await writeFile(join(root,"package.json"),JSON.stringify({unvibe:{plugins:[pkg]}}));
  const {verify} = await import("@archeonis/unvibe-kernel");
  await writeFile(packageFile,manifest(5));
  await assert.rejects(verify({projectRoot:root,list:true}),/Invalid model-check capability/u);
  await writeFile(packageFile,manifest(6));
  const results = await verify({projectRoot:root,persist:false});
  assert.deepEqual(Object.fromEntries(results.obligations.map(({key,checks})=>[key,checks[0].result?.reason])),{
    "Fixture.Unbounded":"Observed dispatched scope","Fixture.FiniteClaim":"Observed dispatched scope","Fixture.Bounded":"Observed dispatched scope",
  });
  assert.deepEqual(Object.fromEntries(results.obligations.map(({key,checks})=>[key,checks[0].result?.detail?.result?.diagnostic])),{
    "Fixture.Unbounded":"unbounded","Fixture.FiniteClaim":"finite","Fixture.Bounded":"depth",
  });
  await writeFile(source,spec.replace("scope Fixture.Symbolic end refinement","scope Fixture.Symbolic carrier Fixture.ScopeValues end refinement"));
  await assert.rejects(verify({projectRoot:root,list:true}),/cannot select a finite carrier/u);
});
