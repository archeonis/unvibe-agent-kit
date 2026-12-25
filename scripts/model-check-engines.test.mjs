import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, rm, symlink, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { finiteSimulationFixture, runFiniteCounter, runFiniteHandshake, runFiniteSimulation } from "./finite-model-scenario.mjs";

const consumer = process.env.UNVIBE_MODEL_PLUGIN_CONSUMER;
const cli = consumer ? resolve(consumer, "node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs")
  : fileURLToPath(new URL("../packages/cli/bin/unvibe.mjs", import.meta.url));
const workspace = fileURLToPath(new URL("../",import.meta.url));
const packageRoot = (name) => consumer ? join(consumer,"node_modules/@archeonis/unvibe-"+name) : join(workspace,name.startsWith("plugin-") ? "plugins" : "packages",name);
const { loadModel } = await import(join(packageRoot("language"),"dist/index.js"));
const { runModelCheck } = await import(join(packageRoot("kernel"),"dist/refinement/model-check.js"));
const { encodePoint, recordPoint } = await import(join(packageRoot("language"),"dist/index.js"));
const { pluginRegistry } = await import(join(packageRoot("kernel"),"dist/refinement/plugin-registry.js"));
const { createPlugin:alloy } = await import(join(packageRoot("plugin-alloy"),"check.mjs"));
const { createPlugin:tlc } = await import(join(packageRoot("plugin-tlc"),"check.mjs"));
const id = (name) => JSON.stringify(["Fixture", name]);
const model = (name, terminal, edges) => `type ${name}:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Unit)) =
  record nodes:set[0,1,2,3],initial:set[0],terminal:${terminal},labels:set["Ack"],inputLabels:set[],
      edges:set[${edges.join(",")}] end record end type`;
const edge = (from, to) => `record source:${from},target:${to},observation:Variant("Tau",unit) end record`;
const visible = (from,to) => `record source:${from},target:${to},observation:Variant("Visible",
  record label:"Ack",input:unit,output:unit end record) end record`;
const specification = `import Behavior.*
module Fixture requires Behavior.* end requires
    type Interval = Restricted(Int, value=>value>=0 and value<=10) end type
    type Bad = forall value:Interval where value<=9 end forall end type
    type Good = forall value:Interval where value<=10 end forall end type
    type Empty = Restricted(Int, n=>n<0 and n>=0) end type
    type Unbounded = forall value:Int where value<=10 end forall end type
    type Signed = Restricted(Int, value=>value>=-4 and value<=-2) end type
    type SignedClaim = forall value:Signed where value>-4 end forall end type
    ${model("Graph", "set[2]", [edge(0, 1), edge(1, 1), edge(1, 2)])}
    ${model("Stuck", "set[2]", [edge(0, 1)])}
    ${model("Intermittent", "set[2]", [edge(0,1),edge(1,3),edge(3,1),edge(1,2)])}
    ${model("VisibleCycle", "set[2]", [edge(0,1),visible(1,1)])}
    type Safe(s:Int) = s<=2 end type
    type Unsafe(s:Int) = s<2 end type
    type Pending(s:Int) = s=1 or s=3 end type
    type Acked(s:Int) = s=2 end type
    type Ack(prior:Int,following:Int) = prior=1 and following=2 end type
    type Cases:point Set(product n:Int end product) = set[record n:1 end record,record n:2 end record] end type
    type Construct(n:Interval):point Restricted(Int,x=>x=n) = n end type
    type NoConstruction(n:Empty):point Int = n end type
    type Undefined(n:Interval):point Int = (map 0->0 end map)[n] end type
    type BadConstruction(n:Interval):point Restricted(Int,x=>x=n) = 0 end type
    type Finite:point product kind:String end product = record kind:"finite" end record end type
    type Depth:point product kind:String,maxSteps:Int end product = record kind:"depth",maxSteps:1 end record end type
    type Fair:point product kind:String,fairness:List(product kind:String,action:String end product) end product =
      record kind:"finite",fairness:[record kind:"weak",action:"Fixture.Ack" end record] end record
    end type
    refinement InitialPossible abstract inhabitation Fixture.Signed end abstract scope Fixture.Finite end refinement
    refinement InitialImpossible abstract inhabitation Fixture.Empty end abstract scope Fixture.Finite end refinement
    refinement Constructs abstract constructive Fixture.Construct end abstract scope Fixture.Finite cases Fixture.Cases end refinement
    refinement EmptyConstruction abstract constructive Fixture.NoConstruction end abstract scope Fixture.Finite cases Fixture.Cases end refinement
    refinement UndefinedConstruction abstract constructive Fixture.Undefined end abstract scope Fixture.Finite cases Fixture.Cases end refinement
    refinement OutsideConstruction abstract constructive Fixture.BadConstruction end abstract scope Fixture.Finite cases Fixture.Cases end refinement
    refinement CheckBad abstract truth Fixture.Bad end abstract end refinement
    refinement CheckGood abstract truth Fixture.Good end abstract end refinement
    refinement CheckUnbounded abstract truth Fixture.Unbounded end abstract end refinement
    refinement CheckSafety abstract safety Fixture.Graph end abstract scope Fixture.Finite invariant Fixture.Safe end refinement
    refinement CheckDepth abstract safety Fixture.Graph end abstract scope Fixture.Depth invariant Fixture.Unsafe end refinement
    refinement CheckUnsafe abstract safety Fixture.Graph end abstract scope Fixture.Finite invariant Fixture.Unsafe end refinement
    refinement CheckDeadlock abstract deadlock Fixture.Stuck end abstract scope Fixture.Finite end refinement
    refinement CheckTerminal abstract deadlock Fixture.Graph end abstract scope Fixture.Finite end refinement
    refinement CheckLiveness abstract leadsTo Fixture.Graph Fixture.Pending Fixture.Acked end abstract scope Fixture.Finite end refinement
    refinement CheckFair abstract leadsTo Fixture.Graph Fixture.Pending Fixture.Acked end abstract scope Fixture.Fair end refinement
    refinement CheckBoundedTemporal abstract leadsTo Fixture.Graph Fixture.Pending Fixture.Acked end abstract scope Fixture.Depth end refinement
end module`;

async function inputs(t) {
  const versions = { alloy: "6.2.0", tlc: "1.8.0" };
  const names = { alloy: "UNVIBE_ALLOY_JAR", tlc: "UNVIBE_TLC_JAR" };
  const root = await mkdtemp(join(tmpdir(), "unvibe-model-engines-"));
  t.after(() => rm(root, { force: true, recursive: true }));
  await mkdir(join(root, "spec"));
  await writeFile(join(root, "spec", "fixture.uv"), specification);
  const registrations = [];
  const settings = {};
  await mkdir(join(root, "node_modules", "@archeonis"), { recursive: true });
  for (const [kind, variable] of Object.entries(names)) {
    assert.ok(process.env[variable], variable + " must point to a compatible JAR");
    const jar = resolve(process.env[variable]);
    const sha256 = createHash("sha256").update(await readFile(jar)).digest("hex");
    settings[kind] = { jar, sha256, version: versions[kind] };
    const name = "@archeonis/unvibe-plugin-" + kind;
    registrations.push({ package: name, setup: kind + ".mjs" });
    await writeFile(join(root, kind + ".mjs"), "export default " + JSON.stringify(settings[kind]));
    await symlink(packageRoot("plugin-"+kind), join(root, "node_modules", name), "dir");
  }
  await writeFile(join(root, "package.json"), JSON.stringify({ type: "module", unvibe: { plugins: registrations } }));
  return { root, settings };
}

async function loadFixture(projectRoot) {
  const result = await loadModel({projectRoot,specification:"spec/fixture.uv"});
  assert.equal(result.status,"loaded",result.reason);
  return result.model;
}

test("installed plugin manifests dispatch finite truth and scoped safety to real Alloy and TLC", async (t) => {
  const { root } = await inputs(t);
  const verify = (...args) => {
    const child = spawnSync(process.execPath, [cli, "verify", "--json", ...args], { cwd: root, encoding: "utf8", timeout: 180_000 });
    assert.ifError(child.error);
    const report = JSON.parse(child.stdout);
    assert.ok(report.obligations, child.stdout + child.stderr);
    return Object.fromEntries(report.obligations.map((obligation) => [obligation.key.split(".")[1], obligation.checks[0]]));
  };
  const list = verify("--list");
  assert.equal(list.CheckBad.selection.key, "semantic");
  assert.equal(list.CheckSafety.selection.key, "safety");
  assert.equal(list.CheckDeadlock.selection.key, "deadlock");
  assert.equal(list.CheckLiveness.selection.key, "leadsTo");
  assert.equal(list.InitialPossible.selection.key,"inhabitation");
  assert.equal(list.Constructs.selection.key,"constructive");
  assert.match(list.CheckBoundedTemporal.selection.reason,/No model checker supports/u);
  assert.doesNotMatch(JSON.stringify(list),/"(?:plugin|capability|engine)"|\b(?:Alloy|TLC)\b/u);
  await assert.rejects(readFile(join(root,"proof-obligations.lock")),{code:"ENOENT"});
  const checks = verify();
  assert.doesNotMatch(JSON.stringify(checks),/"(?:plugin|capability|engine)"|\b(?:Alloy|TLC)\b/u);
  for (const key of ["CheckGood", "CheckSafety", "CheckDepth","CheckTerminal","CheckFair","InitialPossible","Constructs"]) {
    assert.equal(checks[key].result.verdict, "passed", JSON.stringify(checks[key]));
  }
  assert.equal(checks.CheckUnbounded.result.verdict, "inconclusive");
  assert.match(checks.CheckUnbounded.result.reason, /finite bounds/);
  const alloy = checks.CheckBad.result;
  assert.equal(alloy.verdict, "refuted", JSON.stringify(alloy));
  assert.deepEqual(Object.values(alloy.detail.result.counterexample.values), ['["unvibe-point-v1",["int","10"]]']);
  assert.equal(alloy.detail.evidence.version,3);
  await writeFile(join(root,"spec/assignment.json"),JSON.stringify(alloy.detail.evidence));
  const assignment = verify("--obligation","Fixture.CheckBad","--model-replay","spec/assignment.json").CheckBad.result;
  assert.equal(assignment.verdict,"refuted");
  assert.deepEqual(assignment.detail.evidence,alloy.detail.evidence);
  const forged = structuredClone(alloy.detail.evidence);
  const binder = Object.keys(forged.proof.values)[0];
  forged.proof.values[binder] = '["unvibe-point-v1",["int","9"]]';
  await writeFile(join(root,"spec/assignment.json"),JSON.stringify(forged));
  assert.equal(verify("--obligation","Fixture.CheckBad","--model-replay","spec/assignment.json").CheckBad.result.verdict,"invalid");
  const tlc = checks.CheckUnsafe.result;
  assert.equal(tlc.verdict, "refuted", JSON.stringify(tlc));
  assert.deepEqual(tlc.detail.path,["0","1","2"]);
  assert.deepEqual(checks.CheckDeadlock.result.detail.path,["0","1"]);
  assert.equal(checks.CheckLiveness.result.verdict,"refuted");
  assert.equal(checks.CheckBoundedTemporal.result.verdict,"inconclusive");
  const initial = Object.values(checks.InitialPossible.result.detail.result.witness.values);
  assert.match(initial[0],/"-([234])"/u);
  assert.equal(checks.InitialImpossible.result.detail.result.counterexample.kind,"absence");
  for (const [key,diagnostic] of [
    ["EmptyConstruction","empty-input-domain"],
    ["UndefinedConstruction","undefined-result"],
    ["OutsideConstruction","inadmissible-result"],
  ]) {
    assert.equal(checks[key].result.verdict,"refuted",JSON.stringify(checks[key]));
    assert.equal(checks[key].result.detail.result.diagnostic,diagnostic);
  }
  assert.match(checks.OutsideConstruction.result.detail.result.counterexample.values.outcome,/"0"/u);
  const explicitConstruction = checks.OutsideConstruction.result.detail.evidence;
  await writeFile(join(root,"spec/explicit-construction.json"),JSON.stringify(explicitConstruction));
  const explicitReplay = verify("--obligation","Fixture.OutsideConstruction","--model-replay","spec/explicit-construction.json").OutsideConstruction.result;
  assert.equal(explicitReplay.verdict,"refuted");
  assert.deepEqual(explicitReplay.detail.evidence,explicitConstruction);
  const outsideCases = structuredClone(explicitConstruction);
  outsideCases.proof.values["0"] = encodePoint(3n);
  await writeFile(join(root,"spec/explicit-construction.json"),JSON.stringify(outsideCases));
  assert.equal(verify("--obligation","Fixture.OutsideConstruction","--model-replay","spec/explicit-construction.json").OutsideConstruction.result.verdict,"invalid");
  await writeFile(join(root,"spec/saved.json"),JSON.stringify(checks.CheckLiveness.result.detail.evidence));
  const replay = verify("--obligation","Fixture.CheckLiveness","--model-replay","spec/saved.json").CheckLiveness.result;
  assert.equal(replay.verdict,"refuted",JSON.stringify(replay));
  assert.equal(replay.detail.mode,"replay");
  assert.deepEqual(replay.detail.evidence,checks.CheckLiveness.result.detail.evidence);

  // Recreate the v2 envelope using its original wire ordering and backend pin.
  const legacyQuery = {kind:"behavior",system:{kind:"behavior",declaration:id("Graph")},
    property:{kind:"leads-to",trigger:id("Pending"),response:id("Acked")}};
  const selected = await pluginRegistry(root).modelCheck("leads-to","finite");
  assert.ok(selected);
  const {engine} = await selected.load();
  const original = checks.CheckLiveness.result.detail;
  const identity = createHash("sha256").update(JSON.stringify([2,original.model,id("CheckLiveness"),
    [[selected.identity,legacyQuery,{kind:"finite"},engine]],
  ])).digest("hex");
  const legacy = {version:2,identity,step:0,proof:original.result.counterexample};
  await writeFile(join(root,"spec/legacy.json"),JSON.stringify(legacy));
  const legacyReplay = verify("--obligation","Fixture.CheckLiveness","--model-replay","spec/legacy.json").CheckLiveness.result;
  assert.equal(legacyReplay.verdict,"refuted",JSON.stringify(legacyReplay));
  assert.deepEqual(legacyReplay.detail.evidence,legacy);
});

test("real backends classify scoped inhabitation, deadlock, liveness and fairness", async (t) => {
  const { root, settings } = await inputs(t);
  const source = { projectRoot: root, entry: "spec/fixture.uv" };
  const scope = { kind: "finite" };
  for (const [declaration, result] of [["Empty", "refuted"], ["Interval", "verified"]]) {
    const report = await runModelCheck(source, { scope, claim: { kind: "inhabitation", declaration: id(declaration) } }, alloy(settings.alloy), { capability: "alloy" });
    assert.equal(report.result.status, result, JSON.stringify(report.result));
  }
  const signed = await runModelCheck(source, { scope, claim: { kind: "truth", declaration: id("SignedClaim") } },
    alloy(settings.alloy), { capability: "alloy" });
  assert.equal(signed.result.status, "refuted", JSON.stringify(signed.result));
  assert.deepEqual(Object.values(signed.result.counterexample.values), ['["unvibe-point-v1",["int","-4"]]']);
  const withoutTool = await runModelCheck(source, { scope, claim: { kind: "truth", declaration: id("Good") } },
    alloy({ ...settings.alloy, sha256: "0".repeat(64) }), { capability: "alloy" });
  assert.equal(withoutTool.result.status, "inconclusive");
  assert.match(withoutTool.result.reason, /SHA-256/);
  const plugin = tlc(settings.tlc);
  const check = (name, property, fairness) => runModelCheck(source, {
    scope, claim: { kind: "behavior", system: { kind: "behavior", declaration: id(name) }, property, fairness },
  }, plugin, { capability: "tlc" });
  const stuck = await check("Stuck", { kind: "deadlock-free" });
  assert.equal(stuck.result.status, "refuted", JSON.stringify(stuck.result));
  assert.equal(stuck.result.counterexample.states.length, 2);
  const property = { kind: "leads-to", trigger: id("Pending"), response: id("Acked") };
  const lasso = await check("Graph", property);
  assert.equal(lasso.result.status, "refuted", JSON.stringify(lasso.result));
  assert.equal(typeof lasso.result.counterexample.loopStart, "number");
  const fair = await check("Graph", property, [{ kind: "weak", action: id("Ack") }]);
  assert.equal(fair.result.status, "verified", JSON.stringify(fair.result));
  const weak = await check("Intermittent",property,[{kind:"weak",action:id("Ack")}]);
  assert.equal(weak.result.status,"refuted",JSON.stringify(weak.result));
  const trace = weak.result.counterexample;
  assert.equal(trace.transitions.length,trace.states.length);
  assert.ok(trace.states.some(state=>state.includes('"3"')));
  const strong = await check("Intermittent",property,[{kind:"strong",action:id("Ack")}]);
  assert.equal(strong.result.status,"verified",JSON.stringify(strong.result));
  for (const [name,kind,status] of [
    ["Graph","no-silent-divergence","refuted"],
    ["VisibleCycle","no-silent-divergence","verified"],
    ["VisibleCycle","no-preterminal-cycles","refuted"],
  ]) {
    const result = await check(name,{kind});
    assert.equal(result.result.status,status,JSON.stringify(result.result));
  }

});

test("the finite relational fragment searches set-valued assignments and rechecks them as Unvibe points", async (t) => {
  const {root} = await inputs(t);
  await writeFile(join(root,"spec/fixture.uv"),`module Fixture
    type Bits = Union(0,1) end type
    type Pairs = Union(record first:0,second:1 end record,record first:1,second:0 end record) end type
    type UnionLaw = forall a:Set(Bits), b:Set(Bits) where (a union b)=(b union a) end forall end type
    type BadUnion = forall a:Set(Bits) where a=(a union set[0]) end forall end type
    type Copy = forall r:Set(Pairs) where r=(collect set p in r yield record first:p.first,second:p.second end record end collect) end forall end type
    type Swap = forall r:Set(Pairs) where r=(collect set p in r yield record first:p.second,second:p.first end record end collect) end forall end type
    type CountEmpty = forall a:Set(Set(Never)) where set[set[]] != set[] end forall end type
    type SameFalse = (0=1)=(1=2) end type
    type DifferentFalse = (0=1)!=(1=2) end type
    type NamedTruth = 0=0 end type
    type AliasTrap = NamedTruth and (0=1) end type
    type Scope:point product kind:String end product = record kind:"finite" end record end type
    type EmptyOnly:point Set(Set(Int)) = set[set[]] end type
    type FiniteSets = Set(Bits) end type
    refinement CheckUnion abstract truth Fixture.UnionLaw end abstract end refinement
    refinement CheckBadUnion abstract truth Fixture.BadUnion end abstract end refinement
    refinement CheckCopy abstract truth Fixture.Copy end abstract end refinement
    refinement CheckSwap abstract truth Fixture.Swap end abstract end refinement
    refinement CheckNested abstract truth Fixture.CountEmpty end abstract end refinement
    refinement CheckSameFalse abstract truth Fixture.SameFalse end abstract end refinement
    refinement CheckDifferentFalse abstract truth Fixture.DifferentFalse end abstract end refinement
    refinement CheckAliasTrap abstract truth Fixture.AliasTrap end abstract end refinement
    refinement CheckExact abstract truth Fixture.Copy end abstract scope Fixture.Scope carrier Fixture.EmptyOnly end refinement
    refinement FindSet abstract inhabitation Fixture.FiniteSets end abstract scope Fixture.Scope carrier Fixture.EmptyOnly end refinement
end module`);
  const run = (...args) => {
    const child = spawnSync(process.execPath,[cli,"verify","--json",...args],{cwd:root,encoding:"utf8",timeout:180_000});
    assert.ifError(child.error);
    const report = JSON.parse(child.stdout);
    assert.ok(report.obligations,child.stdout+child.stderr);
    return Object.fromEntries(report.obligations.map(({key,checks})=>[key.split(".")[1],checks[0].result]));
  };
  const results = run();
  for (const key of ["CheckUnion","CheckCopy","CheckNested","CheckSameFalse","CheckExact"]) assert.equal(results[key].verdict,"passed",JSON.stringify(results[key]));
  assert.equal(results.CheckDifferentFalse.verdict,"refuted",JSON.stringify(results.CheckDifferentFalse));
  assert.equal(results.CheckAliasTrap.verdict,"refuted",JSON.stringify(results.CheckAliasTrap));
  const found = results.FindSet;
  assert.equal(found.verdict,"passed",JSON.stringify(found));
  assert.equal(found.detail.evidence.version,3);
  assert.deepEqual(JSON.parse(Object.values(found.detail.evidence.proof.values)[0])[1],["set",[]]);
  await writeFile(join(root,"evidence.json"),JSON.stringify(found.detail.evidence));
  assert.deepEqual(run("--obligation","Fixture.FindSet","--model-replay","evidence.json").FindSet.detail.evidence,found.detail.evidence);
  for (const key of ["CheckBadUnion","CheckSwap"]) {
    const result = results[key];
    assert.equal(result.verdict,"refuted",JSON.stringify(result));
    assert.equal(result.detail.evidence.version,3);
    const [wire] = Object.values(result.detail.evidence.proof.values);
    assert.equal(JSON.parse(wire)[1][0],"set");
    await writeFile(join(root,"evidence.json"),JSON.stringify(result.detail.evidence));
    const replay = run("--obligation",`Fixture.${key}`,"--model-replay","evidence.json")[key];
    assert.equal(replay.verdict,"refuted");
    assert.deepEqual(replay.detail.evidence,result.detail.evidence);
  }
});

test("the finite relational fragment follows stdlib bodies and detects a mutated closure", async (t) => {
  const {root} = await inputs(t);
  const directory = join(root,"spec");
  for (const name of ["collection","relation","graph"]) {
    await writeFile(join(directory,name+".uv"),await readFile(join(packageRoot("language"),"stdlib",name+".uv")));
  }
  await writeFile(join(directory,"fixture.uv"),`import "./collection.uv"
  import "./relation.uv"
  import "./graph.uv"
  module Fixture requires Collection.* Relation.* Graph.* end requires
    type Vertices = Union(0,1,2) end type
    type LinkedRelation = Relation.Value(Quote(Vertices),Quote(Vertices)) end type
    type CollectionLaw = Collection.Count(Quote(Vertices),[0,0,1],0)=2 and
      Collection.ToSet(Quote(Vertices),[0,0,1])=set[0,1] end type
    type StableOrder = (collect list x in set[1,0] yield x end collect)=[0,1] end type
    type BrokenOrder = (collect list x in set[1,0] yield x end collect)=[1,0] end type
    type Constant(A:U₀) = 0 end type
    type WrongRank = Constant(Quote(U₀))=0 end type
    type BadDomain(n:Never) = Never end type
    type UndefinedTruth = forall x:BadDomain(0) where 0=1 end forall end type
    type UndefinedType = BadDomain(0) end type
    type OpenRecord = forall r:product first:Vertices end product where r=record first:r.first end record end forall end type
    type Scope:point product kind:String end product = record kind:"finite" end record end type
    type RelationLaw = forall r:LinkedRelation where
      Relation.Converse(Quote(Vertices),Quote(Vertices),Relation.Converse(Quote(Vertices),Quote(Vertices),r))=r
    end forall end type
    type GraphLaw = forall r:LinkedRelation where
      record first:0,second:1 end record in r and record first:1,second:2 end record in r implies
      record first:0,second:2 end record in Graph.PositiveClosure(Quote(Vertices),record nodes:set[0,1,2],edges:r end record)
    end forall end type
    refinement CheckCollection abstract truth Fixture.CollectionLaw end abstract end refinement
    refinement CheckStableOrder abstract truth Fixture.StableOrder end abstract end refinement
    refinement CheckBrokenOrder abstract truth Fixture.BrokenOrder end abstract end refinement
    refinement CheckWrongRank abstract truth Fixture.WrongRank end abstract end refinement
    refinement CheckUndefinedTruth abstract truth Fixture.UndefinedTruth end abstract end refinement
    refinement CheckUndefinedType abstract inhabitation Fixture.UndefinedType end abstract scope Fixture.Scope end refinement
    refinement CheckOpenRecord abstract truth Fixture.OpenRecord end abstract end refinement
    refinement CheckRelation abstract truth Fixture.RelationLaw end abstract end refinement
    refinement CheckGraph abstract truth Fixture.GraphLaw end abstract end refinement
  end module`);
  function run(only) {
    const child = spawnSync(process.execPath,[cli,"verify","--json",...(only ? ["--obligation",`Fixture.${only}`] : [])],
      {cwd:root,encoding:"utf8",timeout:180_000});
    assert.ifError(child.error);
    const report = JSON.parse(child.stdout);
    assert.ok(report.obligations,child.stdout+child.stderr);
    return Object.fromEntries(report.obligations.map(({key,checks})=>[key.split(".")[1],checks[0].result]));
  }
  const good = run();
  for (const check of ["CheckCollection","CheckStableOrder","CheckRelation","CheckGraph"]) {
    assert.equal(good[check].verdict,"passed",JSON.stringify(good[check]));
  }
  assert.equal(good.CheckBrokenOrder.verdict,"refuted",JSON.stringify(good.CheckBrokenOrder));
  for (const check of ["CheckWrongRank","CheckUndefinedTruth","CheckUndefinedType","CheckOpenRecord"]) {
    assert.equal(good[check].verdict,"inconclusive",JSON.stringify(good[check]));
  }
  const graphPath = join(directory,"graph.uv");
  const source = await readFile(graphPath,"utf8");
  const mutant = source.replace("repeat(cardinality(g.nodes)*cardinality(g.nodes)","repeat(0");
  assert.notEqual(mutant,source);
  await writeFile(graphPath,mutant);
  const {CheckGraph:failure} = run("CheckGraph");
  assert.equal(failure.verdict,"refuted",JSON.stringify(failure));
  assert.equal(failure.detail.evidence.version,3);
});

test("constructivity can check a declared finite signature without an authored tuple table", async (t) => {
  const {root} = await inputs(t);
  await writeFile(join(root,"spec/fixture.uv"),`import Refinement.*
  module Fixture requires Refinement.* end requires
    type Bits = Union(0,1) end type
    type Wider = Union(0,1,2) end type
    type Points:point Set(Int) = set[0,1,2] end type
    type Includes = Refinement.Included(Quote(Wider),Quote(Bits)) end type
    type FailsInclusion = Refinement.Included(Quote(Bits),Quote(Wider)) end type
    type InitiallyReady = Restricted(Set(Bits),xs=>cardinality(xs)=1 and 1 in xs) end type
    type Scope:point product kind:String end product = record kind:"finite" end record end type
    type Good(n:Bits):point Bits = 1-n end type
    type Outside(n:Bits):point Bits = n+1 end type
    type Partial(n:Bits):point Bits = (map 0->0 end map)[n] end type
    type Empty(n:Never):point Int = n end type
    type MalformedDomain(n:(map 0->0,0->0 end map)[0],absent:Never):point Int = 0 end type
    type Infinite(n:Int):point Int = n end type
    refinement CheckGood abstract constructive Fixture.Good end abstract scope Fixture.Scope end refinement
    refinement CheckOutside abstract constructive Fixture.Outside end abstract scope Fixture.Scope end refinement
    refinement CheckPartial abstract constructive Fixture.Partial end abstract scope Fixture.Scope end refinement
    refinement CheckEmpty abstract constructive Fixture.Empty end abstract scope Fixture.Scope end refinement
    refinement CheckMalformed abstract constructive Fixture.MalformedDomain end abstract scope Fixture.Scope end refinement
    refinement CheckInfinite abstract constructive Fixture.Infinite end abstract scope Fixture.Scope end refinement
    refinement CheckInclusion abstract truth Fixture.Includes end abstract scope Fixture.Scope carrier Fixture.Points end refinement
    refinement CheckFailsInclusion abstract truth Fixture.FailsInclusion end abstract scope Fixture.Scope carrier Fixture.Points end refinement
    refinement FindWitness abstract inhabitation Fixture.InitiallyReady end abstract scope Fixture.Scope end refinement
  end module`);
  function run(...args) {
    const child = spawnSync(process.execPath,[cli,"verify","--json",...args],{cwd:root,encoding:"utf8",timeout:180_000});
    assert.ifError(child.error);
    const report = JSON.parse(child.stdout);
    assert.ok(report.obligations,child.stdout+child.stderr);
    return Object.fromEntries(report.obligations.map(({key,checks})=>[key.split(".")[1],checks[0].result]));
  }
  const results = run();
  assert.equal(results.CheckGood.verdict,"passed",JSON.stringify(results.CheckGood));
  assert.equal(results.CheckInfinite.verdict,"inconclusive",JSON.stringify(results.CheckInfinite));
  assert.equal(results.CheckMalformed.verdict,"inconclusive",JSON.stringify(results.CheckMalformed));
  assert.equal(results.CheckInclusion.verdict,"passed",JSON.stringify(results.CheckInclusion));
  assert.equal(results.CheckFailsInclusion.verdict,"refuted",JSON.stringify(results.CheckFailsInclusion));
  assert.equal(results.FindWitness.verdict,"passed",JSON.stringify(results.FindWitness));
  assert.deepEqual(JSON.parse(Object.values(results.FindWitness.detail.evidence.proof.values)[0])[1],["set",[["int","1"]]]);
  assert.equal(results.CheckEmpty.verdict,"refuted",JSON.stringify(results.CheckEmpty));
  assert.equal(results.CheckEmpty.detail.result.diagnostic,"empty-input-domain");
  for (const [key,diagnostic] of [["CheckOutside","inadmissible-result"],["CheckPartial","undefined-result"]]) {
    const failure = results[key];
    assert.equal(failure.verdict,"refuted",JSON.stringify(failure));
    assert.equal(failure.detail.result.diagnostic,diagnostic);
    assert.equal(failure.detail.evidence.version,3);
    await writeFile(join(root,"construction.json"),JSON.stringify(failure.detail.evidence));
    const replay = run("--obligation",`Fixture.${key}`,"--model-replay","construction.json")[key];
    assert.equal(replay.verdict,"refuted");
    assert.equal(replay.detail.result.diagnostic,diagnostic);
    assert.deepEqual(replay.detail.evidence,failure.detail.evidence);
  }
});

test("the symbolic state relation drives TLC without projecting a transition graph", async (t) => {
  const {root,settings} = await inputs(t);
  const entry = join(root,"spec/fixture.uv");
  await writeFile(entry,`import Behavior.*
  module Fixture requires Behavior.* end requires
    type State = product n:Int end product end type
    type Reference:point Behavior.ValidLTS(Quote(State),Quote(String),Quote(Unit),Quote(Unit)) =
      record nodes:set[record n:0 end record,record n:1 end record,record n:2 end record],
        initial:set[record n:0 end record],terminal:set[record n:2 end record],labels:set[],inputLabels:set[],edges:set[
          record source:record n:0 end record,target:record n:1 end record,observation:Variant("Tau",unit) end record,
          record source:record n:1 end record,target:record n:2 end record,observation:Variant("Tau",unit) end record
        ] end record
    end type
    type Initial(s:State) = s.n=0 end type
    type Next(s:State,t:State) = t.n=s.n+1 end type
    type IsTwo(s:State) = s.n=2 end type
    type LessThanTwo(s:State) = s.n<2 end type
    type Terminal(s:State) = s.n=2 end type
    type BoolPoint(s:State) = true end type
    type MixedEquality(s:State) = (0=1)=false end type
    type NamedTruth = 0=0 end type
    type AliasTrap(s:State) = NamedTruth and s.n<0 end type
    type BigIntermediate(s:State) = s.n*(1048576*1048576)>=0 end type
    type Carrier:point Set(State) = set[record n:0 end record,record n:1 end record,record n:2 end record] end type
    type Scope:point product kind:String end product = record kind:"finite" end record end type
    refinement Authored
      abstract reachability Fixture.State Fixture.IsTwo end abstract scope Fixture.Scope carrier Fixture.Carrier
      initial Fixture.Initial next Fixture.Next terminal Fixture.Terminal
    end refinement
  end module`);
  const base = tlc(settings.tlc);
  const plugin = {...base,run(invocation) {
    return base.run({...invocation,host:{...invocation.host,
      readBehavior:()=>assert.fail("The symbolic backend requested a projected graph"),
    }});
  }};
  const states = [0n,1n,2n].map(n=>encodePoint(recordPoint({n})));
  const linked = await loadFixture(root);
  const scope = {kind:"finite",carrier:{values:states,provenance:"Independent three-state carrier"}};
  const system = {kind:"symbolic",state:id("State"),initial:id("Initial"),next:id("Next"),terminal:id("Terminal")};
  const query = property=>({scope,claim:{kind:"behavior",system,property}});
  const check = (request,extra) => runModelCheck(linked,request,plugin,{capability:"tlc",...extra});
  const projected = (request) => runModelCheck(linked,{...request,claim:{...request.claim,
    system:{kind:"behavior",declaration:id("Reference")}}},base,{capability:"tlc",traceEvidence:true});

  const goal = query({kind:"reachability",target:id("IsTwo")});
  const reached = await check(goal,{traceEvidence:true});
  assert.equal(reached.result.status,"verified",JSON.stringify(reached));
  assert.deepEqual(reached.trace.states,states);
  assert.deepEqual((await projected(goal)).trace.states,reached.trace.states);
  assert.equal(reached.trace.transitions.length,2);
  const replay = await check(goal,{portableReplay:reached.trace});
  assert.deepEqual(replay.trace,reached.trace);
  const forged = {...reached.trace,states:[states[0],states[2],states[2]]};
  assert.equal((await check(goal,{portableReplay:forged})).result.status,"invalid");
  const depth = {...goal,scope:{...scope,kind:"depth",maxSteps:1}};
  assert.equal((await check(depth)).result.status,"inconclusive");
  assert.equal((await projected(depth)).result.status,"inconclusive");
  const unsafe = await check(query({kind:"invariant",predicate:id("LessThanTwo")}),{traceEvidence:true});
  assert.equal(unsafe.result.status,"refuted",JSON.stringify(unsafe));
  assert.deepEqual(unsafe.trace.states,states);
  const referenceFailure = await projected(query({kind:"invariant",predicate:id("LessThanTwo")}));
  assert.equal(referenceFailure.result.status,unsafe.result.status);
  assert.deepEqual(referenceFailure.trace.states,unsafe.trace.states);
  assert.equal((await check(query({kind:"deadlock-free"}))).result.status,"verified");
  const broken = {...query({kind:"deadlock-free"}),claim:{kind:"behavior",system:{...system,terminal:undefined},property:{kind:"deadlock-free"}}};
  assert.equal((await check(broken)).result.status,"refuted");
  assert.equal((await check(query({kind:"invariant",predicate:id("MixedEquality")}))).result.status,"refuted");
  assert.equal((await check(query({kind:"invariant",predicate:id("AliasTrap")}))).result.status,"refuted");
  assert.equal((await check(query({kind:"invariant",predicate:id("BoolPoint")}))).result.status,"invalid");
  assert.equal((await check(query({kind:"invariant",predicate:id("BigIntermediate")}))).result.status,"unsupported");
  assert.equal((await check({...goal,claim:{...goal.claim,fairness:[{kind:"weak",action:id("Next")}]}},
    {portableReplay:reached.trace})).result.status,"unsupported");

  const command = (...args) => {
    const child = spawnSync(process.execPath,[cli,"verify","--json","--obligation","Fixture.Authored",...args],
      {cwd:root,encoding:"utf8",timeout:180_000});
    assert.ifError(child.error);
    assert.equal(child.status,0,child.stdout+child.stderr);
    return JSON.parse(child.stdout).obligations[0].checks[0].result;
  };
  const authored = command();
  assert.equal(authored.verdict,"passed");
  assert.equal(authored.detail.evidence.version,3);
  await writeFile(join(root,"symbolic.json"),JSON.stringify(authored.detail.evidence));
  const replayed = command("--model-replay","symbolic.json");
  assert.deepEqual(replayed.detail.evidence,authored.detail.evidence);
});

test("symbolic parallel delivery checks recovery and fairness without projecting a graph", async (t) => {
  const {root,settings} = await inputs(t);
  const entry = join(root,"spec/fixture.uv");
  const fixture = `module Fixture
    type State = product left:Bool,right:Bool,loss:Bool end product end type
    type Initial(s:State) = s.left=false and s.right=false and s.loss=false end type
    type Pending(s:State) = s.left=false or s.right=false end type
    type Done(s:State) = s.left=true and s.right=true end type
    type Work(s:State,t:State) = s!=t end type
    type Next(s:State,t:State) = s=t or
      (s.left=false and s.loss=false and t.left=false and t.loss=true and t.right=s.right) or
      (s.left=false and s.loss=true and t.left=true and t.loss=true and t.right=s.right) or
      (s.right=false and t.right=true and t.left=s.left and t.loss=s.loss)
    end type
    type States:point Set(State) = collect set l in set[false,true], r in set[false,true], d in set[false,true]
      yield record left:l,right:r,loss:d end record end collect end type
    type Fair:point product kind:String,fairness:List(product kind:String,action:String end product) end product =
      record kind:"finite",fairness:[record kind:"weak",action:"Fixture.Work" end record] end record end type
    refinement Recovery
      abstract leadsTo Fixture.State Fixture.Pending Fixture.Done end abstract
      scope Fixture.Fair carrier Fixture.States initial Fixture.Initial next Fixture.Next terminal Fixture.Done
    end refinement
  end module`;
  await writeFile(entry,fixture);
  const plugin = tlc(settings.tlc);
  const states = [false,true].flatMap(left=>[false,true].flatMap(right=>[false,true].map(loss=>encodePoint(recordPoint({left,right,loss})))));
  const scope = {kind:"finite",carrier:{values:states,provenance:"Independent boolean state product"}};
  const system = {kind:"symbolic",state:id("State"),initial:id("Initial"),next:id("Next"),terminal:id("Done")};
  const claim = {kind:"behavior",system,property:{kind:"leads-to",trigger:id("Pending"),response:id("Done")}};
  const fair = {...claim,fairness:[{kind:"weak",action:id("Work")}]};
  const query = (claim) => ({scope,claim});
  const check = (claim,replay) => runModelCheck({projectRoot:root,entry},query(claim),{
    ...plugin,run(invocation) {
      return plugin.run({...invocation,host:{...invocation.host,readBehavior:()=>assert.fail("The checker requested a projected graph")}});
    },
  },{capability:"tlc",traceEvidence:true,portableReplay:replay});
  const unfair = await check(claim);
  assert.equal(unfair.result.status,"refuted",JSON.stringify(unfair));
  assert.equal(typeof unfair.trace.loopStart,"number");
  assert.equal((await check(claim,unfair.trace)).result.status,"refuted");
  assert.equal((await check(claim,{...unfair.trace,loopStart:unfair.trace.states.length})).result.status,"invalid");
  assert.equal((await check(claim,{...unfair.trace,states:[states[0],states[1]],transitions:[null,null],loopStart:1})).result.status,"invalid");
  const sparse = {kind:"trace",states:[states[0]],transitions:new Array(1),loopStart:0};
  assert.equal((await check(claim,sparse)).result.status,"invalid");
  const fabricated = await runModelCheck({projectRoot:root,entry},query(claim),{
    ...plugin,run:()=>({kind:"model-check",result:{status:"refuted",counterexample:sparse}}),
  },{capability:"tlc",traceEvidence:true});
  assert.equal(fabricated.result.status,"invalid",JSON.stringify(fabricated));
  assert.equal((await check(fair,unfair.trace)).result.status,"invalid");
  const good = await check(fair);
  assert.equal(good.result.status,"verified",JSON.stringify(good));

  const faulty = fixture.replace("(s.left=false and s.loss=true and t.left=true and t.loss=true and t.right=s.right) or","");
  assert.notEqual(faulty,fixture);
  await writeFile(entry,faulty);
  const broken = await check(fair);
  assert.equal(broken.result.status,"refuted",JSON.stringify(broken));
  assert.equal((await check(fair,broken.trace)).result.status,"refuted");
  const child = spawnSync(process.execPath,[cli,"verify","--json","--obligation","Fixture.Recovery"],
    {cwd:root,encoding:"utf8",timeout:180_000});
  assert.ifError(child.error);
  assert.equal(child.status,1,child.stdout+child.stderr);
  assert.equal(JSON.parse(child.stdout).obligations[0].checks[0].result.verdict,"refuted");
});

test("a bounded FIFO survives one restart and detects reordered delivery", async (t) => {
  const {root,settings} = await inputs(t);
  const entry = join(root,"spec/fixture.uv");
  const fixture = `module Fixture
    type State = product sent:Int,front:Int,back:Int,delivered:Int,first:Int,faults:Int,up:Bool end product end type
    type Initial(s:State) = s.sent=0 and s.front=0 and s.back=0 and s.delivered=0 and s.first=0 and s.faults=0 and s.up=true end type
    type Done(s:State) = s.delivered=2 and s.first=1 end type
    type Pending(s:State) = s.delivered<2 end type
    type Order(s:State) = s.first=0 or s.first=1 end type
    type DownWithQueue(s:State) = s.up=false and s.front=1 and s.back=2 end type
    type Work(s:State,t:State) = s!=t end type
    type Next(s:State,t:State) = s=t or
      (s.sent<2 and s.back=0 and s.up=true and t=record
        sent:s.sent+1,front:if s.front=0 then s.sent+1 else s.front,
        back:if s.front=0 then 0 else s.sent+1,
        delivered:s.delivered,first:s.first,faults:s.faults,up:s.up end record) or
      (s.front>0 and s.up=true and t=record
        sent:s.sent,front:s.back,back:0,delivered:s.front,
        first:if s.first=0 then s.front else s.first,faults:s.faults,up:s.up end record) or
      (s.delivered<2 and s.faults=0 and s.up=true and t=record
        sent:s.sent,front:s.front,back:s.back,delivered:s.delivered,first:s.first,faults:1,up:false end record) or
      (s.up=false and t=record
        sent:s.sent,front:s.front,back:s.back,delivered:s.delivered,first:s.first,faults:s.faults,up:true end record)
    end type
  end module`;
  const baseline = {sent:0n,front:0n,back:0n,delivered:0n,first:0n,faults:0n,up:true};
  // Enumerate the finite storage shapes, including corruption in the mutation.
  const shapes = [[0n,0n,0n,0n,0n],[1n,1n,0n,0n,0n],[1n,0n,0n,1n,1n],
    [2n,1n,2n,0n,0n],[2n,2n,0n,1n,1n],[2n,0n,0n,2n,1n],[2n,1n,0n,2n,2n],[2n,0n,0n,1n,2n]];
  const carriers = shapes.flatMap(([sent,front,back,delivered,first])=>[[0n,true],[1n,true],[1n,false]].map(([faults,up])=>
    encodePoint(recordPoint({sent,front,back,delivered,first,faults,up}))));
  assert.ok(carriers.includes(encodePoint(recordPoint(baseline))));
  await writeFile(entry,fixture);
  const scope = {kind:"finite",carrier:{values:carriers,provenance:"Independent two-slot FIFO and one-fault carrier"}};
  const system = {kind:"symbolic",state:id("State"),initial:id("Initial"),next:id("Next"),terminal:id("Done")};
  const engine = tlc(settings.tlc);
  let linked = await loadFixture(root);
  const check = (property,options = {}) => runModelCheck(linked,{scope,claim:{kind:"behavior",system,property,...options}},
    engine,{capability:"tlc",traceEvidence:true});
  const invariant = {kind:"invariant",predicate:id("Order")};
  const safe = await check(invariant);
  assert.equal(safe.result.status,"verified",JSON.stringify(safe.result));
  const fault = await check({kind:"reachability",target:id("DownWithQueue")});
  assert.equal(fault.result.status,"verified",JSON.stringify(fault.result));
  const recovery = {kind:"leads-to",trigger:id("Pending"),response:id("Done")};
  assert.equal((await check(recovery)).result.status,"refuted");
  const delivery = await check(recovery,
    {fairness:[{kind:"weak",action:id("Work")}]});
  assert.equal(delivery.result.status,"verified",JSON.stringify(delivery.result));
  const mutant = fixture.replace("sent:s.sent,front:s.back,back:0,delivered:s.front,",
    "sent:s.sent,front:if s.back>0 then s.front else s.back,back:0,delivered:if s.back>0 then s.back else s.front,")
    .replace("then s.front else s.first", "then (if s.back>0 then s.back else s.front) else s.first");
  assert.notEqual(mutant,fixture);
  await writeFile(entry,mutant);
  linked = await loadFixture(root);
  const broken = await check(invariant);
  assert.equal(broken.result.status,"refuted",JSON.stringify(broken.result));
  assert.ok(broken.trace.states.length >= 4);
  assert.match(broken.trace.states.at(-1),/"first",\["int","2"\]/u);
});

test("a rechecked model path supplies executable handshake inputs", async (t) => {
  const {root} = await inputs(t);
  await writeFile(join(root,"spec/fixture.uv"),`import Behavior.*
  module Fixture requires Behavior.* end requires
    type Wire = Union(7,8) end type
    type Reply = Union(8,9) end type
    type Deliver(w:Wire):point Reply = w+1 end type
    type FirstWire = Restricted(Wire,n=>n=7) end type
    type SecondWire = Restricted(Wire,n=>n=8) end type
    type DeliverSecond(w:SecondWire):point Reply = w+1 end type
    type State = Int end type
    type States:point Set(State) = set[0,1,2,3] end type
    type Initial(s:State) = s=0 end type
    type Next(s:State,t:State) = s=0 and (t=1 or t=3) or s=1 and t=2 end type
    type Model:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Int),Quote(Int)) =
      record nodes:set[0,1,2,3],initial:set[0],terminal:set[2,3],labels:set["Offer","Ack","Idle"],inputLabels:set["Offer","Ack"],edges:set[
        record source:0,target:1,observation:Variant("Visible",record label:"Offer",input:7,output:Deliver(7) end record) end record,
        record source:1,target:2,observation:Variant("Visible",record label:"Ack",input:8,output:Deliver(8) end record) end record,
        record source:0,target:3,observation:Variant("Visible",record label:"Offer",input:7,output:18 end record) end record,
        record source:0,target:0,observation:Variant("Visible",record label:"Idle",input:0,output:0 end record) end record
      ] end record
    end type
    type Done(s:State) = s=2 end type
    type Gluing(s:Int,t:Int) = s=t end type
    type Scope:point product kind:String end product = record kind:"finite" end record end type
    type ConcreteStates:point product concreteStates:Set(Int) end product = record concreteStates:set[0,1,2,3] end record end type
    type TraceScope:point product kind:String,maxSteps:Int end product = record kind:"traces",maxSteps:2 end record end type
    type Wires:point Set(Int) = set[7,8] end type
    type InputScope:point product kind:String end product = record kind:"inputs" end record end type
    refinement Path abstract reachability Fixture.Model Fixture.Done end abstract scope Fixture.Scope end refinement
    refinement SymbolicPath abstract reachability Fixture.State Fixture.Done end abstract scope Fixture.Scope
      carrier Fixture.States initial Fixture.Initial next Fixture.Next end refinement
    refinement Construction abstract constructive Fixture.Deliver end abstract scope Fixture.Scope end refinement
    refinement Witness abstract inhabitation Fixture.FirstWire end abstract scope Fixture.Scope end refinement
    refinement Callable abstract operation Fixture.Deliver end abstract concrete "../deliver.mjs"
      scope Fixture.InputScope carrier Fixture.Wires end refinement
    refinement OtherCallable abstract operation Fixture.DeliverSecond end abstract concrete "../other.mjs"
      scope Fixture.InputScope carrier Fixture.Wires end refinement
    refinement Implementation abstract behavior Fixture.Model end abstract concrete "../sut.mjs" gluing Fixture.Gluing
      scope Fixture.TraceScope carrier Fixture.ConcreteStates end refinement
  end module`);
  await symlink(packageRoot("sut-api"),join(root,"node_modules","@archeonis","unvibe-sut-api"),"dir");
  const setup = join(root,"package.json");
  const config = JSON.parse(await readFile(setup,"utf8"));
  config.unvibe.plugins.push({package:"@archeonis/unvibe-plugin-fast-check"});
  await symlink(packageRoot("plugin-fast-check"),join(root,"node_modules","@archeonis","unvibe-plugin-fast-check"),"dir");
  await writeFile(setup,JSON.stringify(config));
  const operation = join(root,"deliver.mjs");
  await writeFile(operation,"export default wire => wire+1n;\n");
  const unexpectedImport = join(root,"other-imported");
  await writeFile(join(root,"other.mjs"),`import {writeFileSync} from "node:fs";
writeFileSync(${JSON.stringify(unexpectedImport)},"imported");
export default wire => wire+1n;`);
  const artifact = join(root,"sut.mjs");
  const marker = join(root,"called");
  const implementation = `import { observeState } from "@archeonis/unvibe-sut-api";
import { writeFileSync } from "node:fs";
writeFileSync(${JSON.stringify(marker)},"imported");
export default function make() {
  let state = 0n;
  return { [observeState]:()=>state,poll:()=>undefined,step:({tag,payload})=>{
    if (tag === "Offer" && payload === 7n && state === 0n) { state = 1n; return 8n; }
    if (tag === "Ack" && payload === 8n && state === 1n) { state = 2n; return 9n; }
    throw new Error("Unexpected handshake input");
  }};
}`;
  await writeFile(artifact,implementation);
  function run(obligation,...args) {
    const child = spawnSync(process.execPath,[cli,"verify","--json","--obligation",`Fixture.${obligation}`,...args],
      {cwd:root,encoding:"utf8",timeout:180_000});
    assert.ifError(child.error);
    return JSON.parse(child.stdout);
  }
  assert.equal(run("Construction").obligations[0].checks[0].result.verdict,"passed");
  const witness = run("Witness").obligations[0].checks[0].result.detail.evidence;
  await writeFile(join(root,"wire.json"),JSON.stringify(witness));
  const pointArgs = ["--model-case-from","Fixture.Witness","--model-replay","wire.json"];
  const applied = run("Callable",...pointArgs).obligations[0].checks[0];
  assert.equal(applied.selection.key,"pbt");
  assert.equal(applied.result.verdict,"passed",JSON.stringify(applied));
  assert.equal(applied.result.detail.case,"model-witness");
  const inadmissible = run("OtherCallable",...pointArgs).obligations[0].checks[0].result;
  assert.equal(inadmissible.verdict,"invalid",JSON.stringify(inadmissible));
  await assert.rejects(readFile(unexpectedImport),{code:"ENOENT"});
  await writeFile(operation,"export default wire => wire+2n;\n");
  const wrongWire = run("Callable",...pointArgs).obligations[0].checks[0].result;
  assert.equal(wrongWire.verdict,"refuted",JSON.stringify(wrongWire));
  assert.equal(wrongWire.detail.replayed,true);
  const proof = run("Path").obligations[0].checks[0].result.detail.evidence;
  const saved = join(root,"saved.json");
  const args = ["--model-case-from","Fixture.Path","--model-replay","saved.json"];
  assert.equal(run("Implementation",...args).status,"error");
  const forged = {...proof,proof:{...proof.proof,transitions:["0".repeat(64),...proof.proof.transitions.slice(1)]}};
  await writeFile(saved,JSON.stringify(forged));
  const invalid = run("Implementation",...args).obligations[0].checks[0].result;
  assert.equal(invalid.verdict,"invalid",JSON.stringify(invalid));
  await assert.rejects(readFile(marker),{code:"ENOENT"});

  await writeFile(saved,JSON.stringify(proof));
  const accepted = run("Implementation",...args).obligations[0].checks[0].result;
  assert.equal(accepted.verdict,"passed",JSON.stringify(accepted));
  assert.equal(accepted.basis,"empirical");
  assert.equal(accepted.detail.attempts,1);
  assert.equal(accepted.detail.trace.length,2);
  assert.doesNotMatch(JSON.stringify(accepted),/"(?:plugin|capability|engine)"|\b(?:Alloy|TLC)\b/u);
  const symbolic = run("SymbolicPath").obligations[0].checks[0].result.detail.evidence;
  await writeFile(join(root,"symbolic.json"),JSON.stringify(symbolic));
  const symbolicCase = run("Implementation","--model-case-from","Fixture.SymbolicPath","--model-replay","symbolic.json").obligations[0].checks[0].result;
  assert.equal(symbolicCase.verdict,"passed",JSON.stringify(symbolicCase));
  assert.deepEqual(symbolicCase.detail.trace,accepted.detail.trace);
  await writeFile(artifact,implementation.replace("return 9n","return 10n"));
  const rejected = run("Implementation",...args).obligations[0].checks[0].result;
  assert.equal(rejected.verdict,"refuted",JSON.stringify(rejected));
  assert.equal(rejected.detail.failure,"output");
  assert.equal(rejected.detail.index,1);
  assert.equal(rejected.detail.replayed,true);
  await writeFile(artifact,implementation.replace("state = 1n; return 8n","state = 3n; return 18n"));
  const different = run("Implementation",...args).obligations[0].checks[0].result;
  assert.equal(different.verdict,"inconclusive",JSON.stringify(different));
  await writeFile(artifact,implementation.replace("let state = 0n;","let state = 0n, pending = true;")
    .replace("poll:()=>undefined","poll:()=>pending ? (pending=false,{label:'Idle',input:0n,output:0n}) : undefined"));
  const extraEvent = run("Implementation",...args).obligations[0].checks[0].result;
  assert.equal(extraEvent.verdict,"inconclusive",JSON.stringify(extraEvent));
  const requireFromCli = createRequire(cli);
  const {Client} = requireFromCli("@modelcontextprotocol/sdk/client/index.js");
  const {StdioClientTransport} = requireFromCli("@modelcontextprotocol/sdk/client/stdio.js");
  const client = new Client({name:"unvibe-handshake-case",version:"1.0.0"});
  try {
    await client.connect(new StdioClientTransport({command:process.execPath,args:[cli,"mcp","--enable-obligations"],cwd:root}));
    const report = await client.callTool({name:"unvibe_obligations_status",arguments:{}});
    assert.ok(report.structuredContent.obligations.some(({key})=>key === "Fixture.Path"));
    assert.doesNotMatch(JSON.stringify(report.structuredContent),/"(?:plugin|capability|engine)"|\b(?:Alloy|TLC)\b/u);
  } finally { await client.close(); }
});

test("reachability distinguishes target paths, exhaustive absence and bounded open searches", async (t) => {
  const {root} = await inputs(t);
  const path = join(root,"spec/fixture.uv");
  const fixture = specification.replace("end module",`
    type Start(s:Int) = s=0 end type
    type Finish(s:Int) = s=2 end type
    type Outside(s:Int) = s=3 end type
    refinement AtStart abstract reachability Fixture.Graph Fixture.Start end abstract scope Fixture.Depth end refinement
    refinement AtFinish abstract reachability Fixture.Graph Fixture.Finish end abstract scope Fixture.Finite end refinement
    refinement TooShort abstract reachability Fixture.Graph Fixture.Finish end abstract scope Fixture.Depth end refinement
    refinement Absent abstract reachability Fixture.Graph Fixture.Outside end abstract scope Fixture.Finite end refinement
end module`);
  await writeFile(path,fixture);
  const run = (key,status,...options) => {
    const child = spawnSync(process.execPath,[cli,"verify","--json","--obligation",`Fixture.${key}`,...options],
      {cwd:root,encoding:"utf8",timeout:180_000});
    assert.ifError(child.error);
    assert.equal(child.status,status,child.stdout+child.stderr);
    const report = JSON.parse(child.stdout);
    const value = report.obligations.find(({key:selected}) => selected === `Fixture.${key}`).checks[0];
    assert.equal(value.selection.key,"reachability");
    assert.doesNotMatch(JSON.stringify(value),/"(?:plugin|capability|engine)"/u);
    return value.result;
  };
  assert.deepEqual(run("AtStart",0).detail.path,["0"]);
  const found = run("AtFinish",0);
  assert.equal(found.verdict,"passed");
  assert.deepEqual(found.detail.path,["0","1","2"]);
  assert.equal(found.detail.evidence.version,3);
  assert.match(found.detail.evidence.proof.transitions[0],/^[a-f0-9]{64}$/u);
  await writeFile(join(root,"saved.json"),JSON.stringify(found.detail.evidence));
  const replay = run("AtFinish",0,"--model-replay","saved.json");
  assert.equal(replay.detail.mode,"replay");
  assert.deepEqual(replay.detail.evidence,found.detail.evidence);
  assert.equal(run("TooShort",1).verdict,"inconclusive");
  const absent = run("Absent",1);
  assert.equal(absent.verdict,"refuted");
  assert.equal(absent.detail.result.counterexample.kind,"absence");
});

test("event monitors retain distinct histories at the same state and replay visible self-loops", async (t) => {
  const {root} = await inputs(t);
  const link = (from,to,label) => `record source:${from},target:${to},observation:Variant("Visible",
    record label:${JSON.stringify(label)},input:unit,output:unit end record) end record`;
  const observed = (name,edges) => model(name,"set[2]",edges).replace('labels:set["Ack"]','labels:set["Request","Ack","AckB","Noise","Cancel"]');
  const request = link(0,1,"Request"), reply = link(1,2,"Ack");
  await writeFile(join(root,"spec/fixture.uv"),`import Behavior.*
module Protocol requires Behavior.* end requires
  ${observed("Good",[request,reply])}
  ${observed("AmbiguousHistory",[request,link(0,1,"Noise"),reply])}
  ${observed("Cancelled",[link(0,1,"Cancel"),reply])}
  ${observed("Repeated",[request,link(1,1,"Ack"),reply])}
  ${observed("WrongKey",[request,link(1,2,"AckB")])}
  ${observed("Distinct",[link(0,1,"Ack"),link(1,2,"AckB")])}
  type Event = product direction:String,label:String,input:Unit,output:Unit end product end type
  type Request(event:Event) = event.label="Request" end type
  type Reply(event:Event) = event.label="Ack" or event.label="AckB" end type
  type Cancel(event:Event) = event.label="Cancel" end type
  type Key(event:Event):point String = if event.label="AckB" then "B" else "A" end type
  type Finite:point product kind:String end product = record kind:"finite" end record end type
  refinement GoodOrder abstract precedence Protocol.Good Protocol.Request Protocol.Reply end abstract
    key Protocol.Key scope Protocol.Finite end refinement
  refinement BadOrder abstract precedence Protocol.AmbiguousHistory Protocol.Request Protocol.Reply end abstract
    key Protocol.Key scope Protocol.Finite end refinement
  refinement AfterCancel abstract neverAfter Protocol.Cancelled Protocol.Cancel Protocol.Reply end abstract
    key Protocol.Key scope Protocol.Finite end refinement
  refinement Duplicate abstract atMostOnce Protocol.Repeated Protocol.Reply end abstract
    key Protocol.Key scope Protocol.Finite end refinement
  refinement WrongId abstract precedence Protocol.WrongKey Protocol.Request Protocol.Reply end abstract
    key Protocol.Key scope Protocol.Finite end refinement
  refinement DistinctIds abstract atMostOnce Protocol.Distinct Protocol.Reply end abstract
    key Protocol.Key scope Protocol.Finite end refinement
  refinement NotEarlier abstract precedence Protocol.Distinct Protocol.Reply Protocol.Reply end abstract
    key Protocol.Key scope Protocol.Finite end refinement
  refinement NotLater abstract neverAfter Protocol.Distinct Protocol.Reply Protocol.Reply end abstract
    key Protocol.Key scope Protocol.Finite end refinement
end module`);
  const run = (key,status,...options) => {
    const child = spawnSync(process.execPath,[cli,"verify","--json","--obligation",`Protocol.${key}`,...options],
      {cwd:root,encoding:"utf8",timeout:180_000});
    assert.ifError(child.error);
    assert.equal(child.status,status,child.stdout+child.stderr);
    const report = JSON.parse(child.stdout);
    return report.obligations.find(({key:selected}) => selected === `Protocol.${key}`).checks[0].result;
  };
  assert.equal(run("GoodOrder",0).verdict,"passed");
  assert.equal(run("DistinctIds",0).verdict,"passed");
  assert.equal(run("NotLater",0).verdict,"passed");
  assert.equal(run("WrongId",1).verdict,"refuted");
  assert.equal(run("NotEarlier",1).verdict,"refuted");
  for (const key of ["BadOrder","AfterCancel","Duplicate"]) {
    const broken = run(key,1);
    assert.equal(broken.verdict,"refuted");
    assert.equal(broken.detail.path[0],"0");
    assert.equal(broken.detail.evidence.version,3);
    if (key === "Duplicate") assert.ok(broken.detail.path.some((state,index) => state === broken.detail.path[index+1]));
    await writeFile(join(root,"trace.json"),JSON.stringify(broken.detail.evidence));
    const replay = run(key,1,"--model-replay","trace.json");
    assert.equal(replay.verdict,"refuted");
    assert.deepEqual(replay.detail.evidence,broken.detail.evidence);
  }
});

for (const name of ["counter","handshake","simulation"]) test(`installed model plugins verify and replay the ${name} scenario`, async (t) => {
  const {root} = await inputs(t);
  await rm(join(root,"spec"),{recursive:true});
  const verify = (cwd,...args) => spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd,encoding:"utf8",timeout:180_000});
  if (name === "counter") runFiniteCounter(root,verify,{extended:true});
  if (name === "handshake") runFiniteHandshake(root,verify,join(packageRoot("language"),"examples/handshake.uv"));
  if (name === "simulation") runFiniteSimulation(root,verify,{extended:true});
});

test("derived Behavior obligations reuse engine-backed reachability, liveness and simulation", async t => {
  const { root } = await inputs(t);
  const { inspectIntentEvidence, verify } = await import(join(packageRoot("kernel"),"dist/index.js"));
  const file = "spec/derived.uv";
  const mapping = (name, broken, divergent=false)=>finiteSimulationFixture()
    .replaceAll("RefinementExample",name)
    .replace(/^ +refinement Simulation[^\n]*\n/mu,"")
    .replace("gluing:Good",broken ? "gluing:NoTarget" : "gluing:Good")
    .replace("edges:set[record source:0,target:1,",divergent ? `edges:set[${edge(0,0)},record source:0,target:1,` : "edges:set[record source:0,target:1,");
  const goodMapping = "spec/good-mapping.uv", badMapping = "spec/bad-mapping.uv", divergentMapping = "spec/divergent-mapping.uv";
  await writeFile(join(root,goodMapping),mapping("GoodMapping",false));
  await writeFile(join(root,badMapping),mapping("BadMapping",true));
  await writeFile(join(root,divergentMapping),mapping("DivergentMapping",false,true));
  await writeFile(join(root,file),`import Behavior.*
module Derived requires Behavior.* end requires
    ${model("Progress","set[2]",[edge(0,1),edge(1,1),edge(1,2)])}
    ${model("Stuck","set[2]",[edge(0,1)])}
    type Waiting(s:Int) = s=1 end type
    type Acked(s:Int) = s=2 end type
    type Ack(prior:Int,following:Int) = prior=1 and following=2 end type
end module`);
  const linked = n=>["Derived",n];
  const finite = {complete:true,workLimit:10000};
  const fair = {...finite,environment:"The graph enumerates permitted acknowledgement transitions",
    fairness:"weak",fairnessAction:linked("Ack")};
  const surface = (id,kind,declaration,scope,details={})=>({id,decision:id,entry:file,
    kind,declaration:linked(declaration),scope,...details});
  const behavior = (id,name,scope,trigger) => surface(id,"behavior",name,scope,{
    target:linked("Acked"),...(trigger ? {trigger:linked(trigger)} : {}),
  });
  const preservation = (id,scope,broken=false)=>({id,decision:id,entry:broken ? badMapping : goodMapping,
    kind:"preservation",declaration:[broken ? "BadMapping" : "GoodMapping","Mapping"],scope});
  const surfaces = [
    behavior("reachable","Progress",fair,"Waiting"),
    behavior("unreachable","Stuck",fair,"Waiting"),
    behavior("unfair","Progress",{...finite,environment:fair.environment,fairness:"none"},"Waiting"),
    behavior("fair-reworded","Progress",{...fair,environment:"Acknowledgement graph"},"Waiting"),
    behavior("partial","Stuck",{...finite,complete:false}),
    behavior("bounded","Progress",{...finite,maxSteps:0}),
    behavior("liveness-open","Progress",finite,"Waiting"),
    behavior("draft-behavior","Progress",fair,"Waiting"),
    preservation("preserves",finite),
    preservation("bad-gluing",finite,true),
    {...preservation("divergent",finite),entry:divergentMapping,declaration:["DivergentMapping","Mapping"]},
    preservation("preservation-open",{...finite,complete:false}),
    preservation("draft-preservation",finite),
  ];
  const decisions = surfaces.map(({id,entry,declaration})=>({
    id,state:id.startsWith("draft") ? "open" : "confirmed",source:"fixture",
    ...(id.startsWith("draft") ? {note:"Pending approval"} : {approval:{by:"fixture owner",evidence:"review/1"}}),
    links:[{entry,declaration}],
  }));
  await writeFile(join(root,"intent.json"),JSON.stringify({version:1,decisions}));
  await writeFile(join(root,"obligation-surfaces.json"),JSON.stringify({version:1,surfaces,waivers:[]}));
  const criteria = [
    ["reachable","reachability","passed"],["unreachable","reachability","refuted"],
    ["partial","reachability","inconclusive"],["bounded","reachability","inconclusive"],
    ["reachable","liveness","passed"],["unreachable","liveness","refuted"],["liveness-open","liveness","inconclusive"],
    ["unfair","liveness","refuted"],["fair-reworded","liveness","passed"],
    ["preserves","preservation","passed"],["bad-gluing","preservation","refuted"],["preservation-open","preservation","inconclusive"],
    ["divergent","preservation","refuted"],
  ];
  const key = (id,judgment)=>[id,id,judgment].join(":");
  const report = await verify({projectRoot:root,obligations:criteria.map(([id,judgment])=>key(id,judgment))});
  const checks = new Map(report.obligations.map(obligation=>[obligation.key,obligation.checks[0]]));
  for (const [id,judgment,expected] of criteria) {
    const check = checks.get(key(id,judgment));
    assert.equal(check?.result.verdict,expected,JSON.stringify(check));
  }
  assert.equal(checks.get(key("reachable","reachability")).result.detail.evidence.proof.kind,"trace");
  assert.equal(checks.get(key("preserves","preservation")).result.detail.prerequisites[0].query.claim.property.kind,"no-silent-divergence");
  assert.deepEqual(checks.get(key("reachable","liveness")).result.detail.assumptions,
    {graphEnvironmentDescription:fair.environment,graph:linked("Progress"),fairness:"weak",action:linked("Ack")});
  assert.deepEqual(checks.get(key("reachable","liveness")).result.detail.evidence.query,
    checks.get(key("fair-reworded","liveness")).result.detail.evidence.query);
  assert.equal(checks.get(key("divergent","preservation")).result.detail.query.claim.property.kind,"no-silent-divergence");
  const intent = await inspectIntentEvidence({projectRoot:root});
  for (const [id,judgment,expected] of criteria) {
    if (expected !== "refuted") continue;
    const candidate = report.derived.find(item=>item.surface === id && item.judgment === judgment);
    const decision = intent.decisions.find(decision=>decision.id === id);
    assert.ok(decision.issues.some(({code,obligation})=>code === "refuted-obligation" && obligation === candidate.id),id);
  }
  assert.equal(report.derived.filter(({disposition})=>disposition === "inapplicable").length,3);
  assert.doesNotMatch(JSON.stringify(report),/"(?:plugin|capability|engine)"|\b(?:Alloy|TLC)\b/u);
});

test("installed scalar solver checks mathematical integers and replays checked witnesses",async t=>{
  const root = await mkdtemp(join(tmpdir(),"unvibe-z3-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const pkg = "@archeonis/unvibe-plugin-z3";
  const entry = "spec/scalar.uv";
  await mkdir(join(root,"spec"));
  await mkdir(join(root,"node_modules/@archeonis"),{recursive:true});
  await symlink(packageRoot("plugin-z3"),join(root,"node_modules",pkg),"dir");
  await writeFile(join(root,"package.json"),JSON.stringify({unvibe:{plugins:[pkg]}}));
  await writeFile(join(root,entry),`module Scalar
    type Unbounded:point product kind:String end product = record kind:"unbounded" end record end type
    type Finite:point product kind:String end product = record kind:"finite" end record end type
    type Budget:point product kind:String,workLimit:Int end product = record kind:"unbounded",workLimit:1 end record end type
    type Small:point Set(Int) = set[0,1] end type
    type NoValues:point Set(Int) = set[] end type
    type Args:point Set(product x:Int end product) = set[record x:1 end record] end type
    type MixedArgs:point Set(product x:Int,b:Bool end product) = set[record x:0,b:true end record] end type
    type Line = forall value:Int where 2*value+1>2*value end forall end type
    type Large = forall value:Int where value<900719925474099300001 end forall end type
    type Nonlinear = forall value:Int where value*value>=0 end forall end type
    type Quantified = forall value:Int where exists another:Int where another>value end exists end forall end type
    type Lower = Restricted(Int, x=>x>900719925474099300000) end type
    type Empty = Restricted(Int, x=>x>0 and x<0) end type
    type NoMember = Restricted(Int, x=>forall y:Int where y=x end forall) end type
    type Nonnegative = Restricted(Int, x=>x>=0) end type
    type Included : Int = Nonnegative end type
    type Excluded : Positive = Nonnegative end type
    type UndefinedInclusion : Int = [0][1] end type
    type Positive = Restricted(Int, x=>x>0) end type
    type Good(x:Int):point Int = x+1 end type
    type Defective(x:Int):point Positive = x end type
    type Mixed(x:([0][1]),b:Int):point Int = 0 end type
    type Undefined(x:Int):point Int = [0][1] end type
    type KnownFalse = Never and [0][1]=0 end type
    type KnownTrue = Unit or [0][1]=0 end type
    type Unknown = not ([0][1]=0) end type
    type Enumerated = forall n:Int where forall x in set[1,2] where n+x>n end forall end forall end type
    type Boolean = forall b:Bool where b=true or b=false end forall end type
    type ExactPoint = 3 end type
    type Unclear = Restricted(Int, n=>[0][1]=0) end type
    type MaybeIncluded : Int = Unclear end type
    type IncompletePrefix = forall n:Unclear,flag:Bool where Unit end forall end type
    type Membership = forall n:Int where (n in set[1,2] union set[3]) iff (n>=1 and n<=3) end forall end type
    type StrictSet = 1 in (set[1] union set[[0][1]]) end type
    type StrictLet = let unused=[0][1] in Unit end type
    type UndefinedBinder = forall n:([0][1]) where Unit end forall end type
    type UndefinedLet(x:Int):point Int = let unused=[0][1] in x end type
    refinement VerifyLine abstract truth Scalar.Line end abstract scope Scalar.Unbounded end refinement
    refinement TooLarge abstract truth Scalar.Large end abstract scope Scalar.Unbounded end refinement
    refinement OnCarrier abstract truth Scalar.Large end abstract scope Scalar.Finite carrier Scalar.Small end refinement
    refinement NewMember abstract inhabitation Scalar.Lower end abstract scope Scalar.Unbounded end refinement
    refinement Absent abstract inhabitation Scalar.Empty end abstract scope Scalar.Unbounded end refinement
    refinement Inclusion abstract inclusion Scalar.Included end abstract scope Scalar.Unbounded end refinement
    refinement Exclusion abstract inclusion Scalar.Excluded end abstract scope Scalar.Unbounded end refinement
    refinement UnclearInclusion abstract inclusion Scalar.UndefinedInclusion end abstract scope Scalar.Unbounded end refinement
    refinement Construct abstract constructive Scalar.Good end abstract scope Scalar.Unbounded end refinement
    refinement RefuteConstruction abstract constructive Scalar.Defective end abstract scope Scalar.Unbounded end refinement
    refinement PartialConstruction abstract constructive Scalar.Defective end abstract scope Scalar.Finite cases Scalar.Args end refinement
    refinement MixedConstruction abstract constructive Scalar.Mixed end abstract scope Scalar.Finite cases Scalar.MixedArgs end refinement
    refinement RefuteUndefined abstract constructive Scalar.Undefined end abstract scope Scalar.Unbounded end refinement
    refinement FalseKleene abstract truth Scalar.KnownFalse end abstract scope Scalar.Unbounded end refinement
    refinement TrueKleene abstract truth Scalar.KnownTrue end abstract scope Scalar.Unbounded end refinement
    refinement UnknownKleene abstract truth Scalar.Unknown end abstract scope Scalar.Unbounded end refinement
    refinement Enumerate abstract truth Scalar.Enumerated end abstract scope Scalar.Unbounded end refinement
    refinement BooleanCheck abstract truth Scalar.Boolean end abstract scope Scalar.Unbounded end refinement
    refinement OutsideCarrier abstract inhabitation Scalar.ExactPoint end abstract scope Scalar.Finite carrier Scalar.Small end refinement
    refinement UnclearMembership abstract inclusion Scalar.MaybeIncluded end abstract scope Scalar.Finite carrier Scalar.Small end refinement
    refinement UnclearPrefix abstract truth Scalar.IncompletePrefix end abstract scope Scalar.Finite carrier Scalar.Small end refinement
    refinement MemberCheck abstract truth Scalar.Membership end abstract scope Scalar.Unbounded end refinement
    refinement StrictSetCheck abstract truth Scalar.StrictSet end abstract scope Scalar.Unbounded end refinement
    refinement MissingCarrierValue abstract truth Scalar.UndefinedBinder end abstract scope Scalar.Finite carrier Scalar.NoValues end refinement
    refinement StrictLetCheck abstract truth Scalar.StrictLet end abstract scope Scalar.Unbounded end refinement
    refinement StrictLetConstruction abstract constructive Scalar.UndefinedLet end abstract scope Scalar.Unbounded end refinement
    refinement OpenNonlinear abstract truth Scalar.Nonlinear end abstract scope Scalar.Unbounded end refinement
    refinement OpenQuantified abstract truth Scalar.Quantified end abstract scope Scalar.Unbounded end refinement
    refinement OpenDomain abstract inhabitation Scalar.NoMember end abstract scope Scalar.Unbounded end refinement
    refinement Limited abstract truth Scalar.Line end abstract scope Scalar.Budget end refinement
  end module`);
  const {verify} = await import(join(packageRoot("kernel"),"dist/index.js"));
  const report = await verify({projectRoot:root,persist:false});
  const checks = new Map(report.obligations.map(row=>[row.key.split(".")[1],row.checks[0]]));
  const get = (...names)=>names.map(name=>checks.get(name));
  for (const check of get("VerifyLine","OnCarrier","NewMember","Inclusion","Construct","TrueKleene","Enumerate","BooleanCheck","MemberCheck","PartialConstruction")) {
    assert.equal(check.result.verdict,"passed",JSON.stringify(check));
  }
  for (const check of get("TooLarge","Absent","Exclusion","RefuteConstruction","RefuteUndefined","FalseKleene","StrictLetConstruction","OutsideCarrier")) {
    assert.equal(check.result.verdict,"refuted",JSON.stringify(check));
  }
  for (const check of get("OpenNonlinear","OpenQuantified","OpenDomain","UnknownKleene","Limited","UnclearInclusion","StrictSetCheck","StrictLetCheck","UnclearMembership","MissingCarrierValue","MixedConstruction","UnclearPrefix")) {
    assert.equal(check.result.verdict,"inconclusive",JSON.stringify(check));
  }
  assert.equal(checks.get("UnknownKleene").result.detail.result.diagnostic,"undefined-semantics");
  assert.equal(checks.get("Limited").result.detail.result.diagnostic,"work-limit");
  assert.equal(checks.get("VerifyLine").result.detail.solverEvidence.replayable,false);
  assert.equal(checks.get("VerifyLine").result.detail.solverEvidence.translationRevision,"scalar-linear-v1");
  assert.equal(checks.get("VerifyLine").result.detail.evidence,undefined);
  assert.equal(checks.get("VerifyLine").result.detail.query.scope.kind,"unbounded");
  assert.equal(checks.get("OnCarrier").result.detail.query.scope.kind,"finite");
  assert.equal(checks.get("RefuteUndefined").result.detail.result.diagnostic,"undefined-result");
  assert.doesNotMatch(JSON.stringify(report),/"(?:plugin|capability|engine)"|\bZ3\b/u);

  for (const [name,verdict] of [["TooLarge","refuted"],["Exclusion","refuted"],["RefuteConstruction","refuted"],["NewMember","passed"]]) {
    const saved = structuredClone(checks.get(name).result.detail.evidence);
    const path = "assignment.json";
    assert.equal(saved.proof.kind,"assignment");
    await writeFile(join(root,path),JSON.stringify(saved));
    const key = "Scalar."+name;
    const replay = () => verify({projectRoot:root,persist:false,obligations:[key],modelReplay:{obligation:key,path}});
    assert.equal((await replay()).obligations[0].checks[0].result.verdict,verdict);
    if (name === "TooLarge" || name === "Exclusion") {
      const field = Object.keys(saved.proof.values)[0];
      if (name === "TooLarge") assert.ok(hostInteger(saved.proof.values[field]) >= 900719925474099300001n);
      saved.proof.values[field] = encodePoint(name === "TooLarge" ? 0n : 1n);
      await writeFile(join(root,path),JSON.stringify(saved));
      assert.equal((await replay()).obligations[0].checks[0].result.verdict,"invalid");
    }
  }

  function hostInteger(value) {
    return BigInt(JSON.parse(value)[1][1]);
  }
});

test("direct finite construction and fixed-point simulation agree with installed Alloy on selected projections",async t=>{
  const {root,settings} = await inputs(t);
  const loaded = await loadFixture(root);
  const {acceptsRelation,compareModelCheckers,directSimulation,exhaustiveRelation} =
    await import("./direct-finite-comparison.mjs");

  for (let mask=0;mask<256;mask++) {
    const bit = index=>(mask & 1<<index) !== 0;
    const choices = (a,b)=>[...(bit(a) ? [0] : []),...(bit(b) ? [1] : [])];
    const projection = {
      pairs:[{admitted:bit(0),matches:[choices(2,3)]},{admitted:bit(1),matches:[choices(4,5)]}],
      coverage:[choices(6,7)],
    };
    const result = directSimulation(projection);
    assert.equal(result.status === "verified",exhaustiveRelation(projection),`mask ${mask}`);
    if (result.status === "verified") assert.ok(acceptsRelation(projection,new Set(result.selected)));
  }

  const metrics = [];
  async function compare(name,model,query,expected,diagnostic) {
    const record = {name,result:expected};
    const backends = compareModelCheckers(alloy(settings.alloy),record);
    for (const [which,backend] of Object.entries(backends)) {
      const report = await runModelCheck(model,query,backend,{capability:"alloy"});
      assert.equal(report.result.status,expected,JSON.stringify({name,which,result:report.result}));
      if (diagnostic) assert.equal(report.result.diagnostic,diagnostic,JSON.stringify({name,which,result:report.result}));
      if (report.assignment) {
        const replay = await runModelCheck(model,query,backend,{capability:"alloy",assignmentReplay:report.assignment});
        assert.equal(replay.result.status,expected);
      }
    }
    metrics.push(record);
  }

  const cases = {provenance:"checked fixture arguments",values:[1n,2n].map(n=>encodePoint(recordPoint({n})))};
  for (const [name,status,diagnostic] of [
    ["Construct","verified"],["NoConstruction","refuted","empty-input-domain"],
    ["Undefined","refuted","undefined-result"],["BadConstruction","refuted","inadmissible-result"],
  ]) {
    await compare(name,loaded,{scope:{kind:"finite"},claim:{kind:"constructive",declaration:id(name),cases}},status,diagnostic);
  }

  const original = finiteSimulationFixture();
  const variants = [
    ["mapping",original,"verified"],
    ["gluing",original.replace("gluing:Good","gluing:NoTarget"),"refuted"],
    ["initial",original.replace("requiredInitial:set[]","requiredInitial:set[20]"),"refuted"],
    ["observables",original.replace('label:"Offer",input:unit,output:1','label:"Offer",input:unit,output:2'),"refuted"],
    ["terminal",original.replace("terminal:set[13]","terminal:set[11]"),"refuted"],
  ];
  for (const [name,source,status] of variants) {
    await writeFile(join(root,"spec","projection.uv"),source);
    const model = await loadModel({projectRoot:root,specification:"spec/projection.uv"});
    assert.equal(model.status,"loaded");
    const query = {scope:{kind:"finite"},claim:{kind:"simulation",declaration:JSON.stringify(["RefinementExample","Mapping"])}};
    await compare(name,model.model,query,status);
  }
  t.diagnostic("finite-projection-comparison "+JSON.stringify(metrics));
});
