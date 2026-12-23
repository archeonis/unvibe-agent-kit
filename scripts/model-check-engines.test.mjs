import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, rm, symlink, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { runFiniteCounter, runFiniteHandshake, runFiniteSimulation } from "./finite-model-scenario.mjs";

const consumer = process.env.UNVIBE_MODEL_PLUGIN_CONSUMER;
const cli = consumer ? resolve(consumer, "node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs")
  : fileURLToPath(new URL("../packages/cli/bin/unvibe.mjs", import.meta.url));
const workspace = fileURLToPath(new URL("../",import.meta.url));
const packageRoot = (name) => consumer ? join(consumer,"node_modules/@archeonis/unvibe-"+name) : join(workspace,"packages",name);
const { runModelCheck } = await import(join(packageRoot("verification"),"dist/index.js"));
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
    refinement InitialPossible abstract inhabitation Fixture.Signed end abstract scope "./inhabitation.json" end refinement
    refinement InitialImpossible abstract inhabitation Fixture.Empty end abstract scope "./inhabitation.json" end refinement
    refinement Constructs abstract constructive Fixture.Construct end abstract scope "./construction.json" end refinement
    refinement EmptyConstruction abstract constructive Fixture.NoConstruction end abstract scope "./construction.json" end refinement
    refinement UndefinedConstruction abstract constructive Fixture.Undefined end abstract scope "./construction.json" end refinement
    refinement OutsideConstruction abstract constructive Fixture.BadConstruction end abstract scope "./construction.json" end refinement
    refinement CheckBad abstract truth Fixture.Bad end abstract end refinement
    refinement CheckGood abstract truth Fixture.Good end abstract end refinement
    refinement CheckUnbounded abstract truth Fixture.Unbounded end abstract end refinement
    refinement CheckSafety abstract safety Fixture.Graph end abstract scope "./safe.json" end refinement
    refinement CheckDepth abstract safety Fixture.Graph end abstract scope "./depth.json" end refinement
    refinement CheckUnsafe abstract safety Fixture.Graph end abstract scope "./unsafe.json" end refinement
    refinement CheckDeadlock abstract deadlock Fixture.Stuck end abstract scope "./temporal.json" end refinement
    refinement CheckTerminal abstract deadlock Fixture.Graph end abstract scope "./temporal.json" end refinement
    refinement CheckLiveness abstract leadsTo Fixture.Graph Fixture.Pending Fixture.Acked end abstract scope "./temporal.json" end refinement
    refinement CheckFair abstract leadsTo Fixture.Graph Fixture.Pending Fixture.Acked end abstract scope "./fair.json" end refinement
    refinement CheckBoundedTemporal abstract leadsTo Fixture.Graph Fixture.Pending Fixture.Acked end abstract scope "./bounded.json" end refinement
end module`;

async function inputs(t) {
  const versions = { alloy: "6.2.0", tlc: "1.8.0" };
  const names = { alloy: "UNVIBE_ALLOY_JAR", tlc: "UNVIBE_TLC_JAR" };
  const root = await mkdtemp(join(tmpdir(), "unvibe-model-engines-"));
  t.after(() => rm(root, { force: true, recursive: true }));
  await mkdir(join(root, "spec"));
  await writeFile(join(root, "spec", "fixture.uv"), specification);
  const scope = (name, predicate, scope) => writeFile(join(root, "spec", name + ".json"),
    JSON.stringify({ invariant: "Fixture." + predicate, scope }));
  await scope("safe", "Safe", { kind: "finite" });
  await scope("depth", "Unsafe", { kind: "depth", maxSteps: 1 });
  await scope("unsafe", "Unsafe", { kind: "finite" });
  await writeFile(join(root,"spec/temporal.json"),JSON.stringify({scope:{kind:"finite"}}));
  await writeFile(join(root,"spec/fair.json"),JSON.stringify({scope:{kind:"finite"},fairness:[{kind:"weak",action:"Fixture.Ack"}]}));
  await writeFile(join(root,"spec/bounded.json"),JSON.stringify({scope:{kind:"depth",maxSteps:1}}));
  await writeFile(join(root,"spec/inhabitation.json"),JSON.stringify({scope:{kind:"finite"}}));
  await writeFile(join(root,"spec/construction.json"),JSON.stringify({scope:{kind:"finite"},
    argumentCases:{declaration:"Fixture.Cases",provenance:"The two points in the selected argument scope"}}));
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
  assert.equal(list.CheckBad.selection.capability, "alloy");
  assert.equal(list.CheckSafety.selection.capability, "tlc");
  assert.equal(list.CheckDeadlock.selection.capability, "tlc");
  assert.equal(list.CheckLiveness.selection.capability, "tlc");
  assert.equal(list.InitialPossible.selection.capability,"alloy");
  assert.equal(list.Constructs.selection.capability,"alloy");
  assert.equal(list.CheckBoundedTemporal.selection.capability, undefined);
  await assert.rejects(readFile(join(root,"proof-obligations.lock")),{code:"ENOENT"});
  const checks = verify();
  for (const key of ["CheckGood", "CheckSafety", "CheckDepth","CheckTerminal","CheckFair","InitialPossible","Constructs"]) {
    assert.equal(checks[key].result.verdict, "passed", JSON.stringify(checks[key]));
  }
  assert.equal(checks.CheckUnbounded.result.verdict, "inconclusive");
  assert.match(checks.CheckUnbounded.result.reason, /finite bounds/);
  const alloy = checks.CheckBad.result;
  assert.equal(alloy.verdict, "refuted", JSON.stringify(alloy));
  assert.deepEqual(Object.values(alloy.detail.result.counterexample.values), ['["unvibe-point-v1",["int","10"]]']);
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
  await writeFile(join(root,"spec/saved.json"),JSON.stringify(checks.CheckLiveness.result.detail.evidence));
  await writeFile(join(root,"spec/temporal.json"),JSON.stringify({scope:{kind:"finite"},replay:"./saved.json"}));
  const replay = verify("--obligation","Fixture.CheckLiveness").CheckLiveness.result;
  assert.equal(replay.verdict,"refuted",JSON.stringify(replay));
  assert.equal(replay.detail.mode,"replay");
  assert.deepEqual(replay.detail.evidence,checks.CheckLiveness.result.detail.evidence);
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

for (const name of ["counter","handshake","simulation"]) test(`installed model plugins verify and replay the ${name} scenario`, async (t) => {
  const {root} = await inputs(t);
  await rm(join(root,"spec"),{recursive:true});
  const verify = (cwd,...args) => spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd,encoding:"utf8",timeout:90_000});
  if (name === "counter") runFiniteCounter(root,verify,{extended:true});
  if (name === "handshake") runFiniteHandshake(root,verify,join(packageRoot("language"),"examples/handshake.uv"));
  if (name === "simulation") runFiniteSimulation(root,verify,{extended:true});
});
