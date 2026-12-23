import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, rm, symlink, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { runModelCheck } from "@archeonis/unvibe-verification";
import { createPlugin as alloy } from "../packages/plugin-alloy/check.mjs";
import { createPlugin as tlc } from "../packages/plugin-tlc/check.mjs";

const consumer = process.env.UNVIBE_MODEL_PLUGIN_CONSUMER;
const cli = consumer ? resolve(consumer, "node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs")
  : fileURLToPath(new URL("../packages/cli/bin/unvibe.mjs", import.meta.url));
const id = (name) => JSON.stringify(["Fixture", name]);
const model = (name, terminal, edges) => `type ${name}:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Unit)) =
  record nodes:set[0,1,2],initial:set[0],terminal:${terminal},labels:set["Ack"],inputLabels:set[],
      edges:set[${edges.join(",")}] end record end type`;
const edge = (from, to) => `record source:${from},target:${to},observation:Variant("Tau",unit) end record`;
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
    type Safe(s:Int) = s<=2 end type
    type Unsafe(s:Int) = s<2 end type
    type Pending(s:Int) = s=1 end type
    type Acked(s:Int) = s=2 end type
    type Ack(prior:Int,following:Int) = prior=1 and following=2 end type
    refinement CheckBad abstract truth Fixture.Bad end abstract end refinement
    refinement CheckGood abstract truth Fixture.Good end abstract end refinement
    refinement CheckUnbounded abstract truth Fixture.Unbounded end abstract end refinement
    refinement CheckSafety abstract safety Fixture.Graph end abstract scope "./safe.json" end refinement
    refinement CheckDepth abstract safety Fixture.Graph end abstract scope "./depth.json" end refinement
    refinement CheckUnsafe abstract safety Fixture.Graph end abstract scope "./unsafe.json" end refinement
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
    const packageRoot = consumer ? resolve(consumer, "node_modules", name)
      : fileURLToPath(new URL("../packages/plugin-" + kind + "/", import.meta.url));
    await symlink(packageRoot, join(root, "node_modules", name), "dir");
  }
  await writeFile(join(root, "package.json"), JSON.stringify({ type: "module", unvibe: { plugins: registrations } }));
  return { root, settings };
}

test("installed plugin manifests dispatch finite truth and scoped safety to real Alloy and TLC", async (t) => {
  const { root } = await inputs(t);
  const verify = (...args) => {
    const child = spawnSync(process.execPath, [cli, "verify", "--json", ...args], { cwd: root, encoding: "utf8", timeout: 90_000 });
    assert.ifError(child.error);
    const report = JSON.parse(child.stdout);
    assert.ok(report.obligations, child.stdout + child.stderr);
    return Object.fromEntries(report.obligations.map((obligation) => [obligation.key.split(".")[1], obligation.checks[0]]));
  };
  const list = verify("--list");
  assert.equal(list.CheckBad.selection.capability, "alloy");
  assert.equal(list.CheckSafety.selection.capability, "tlc");
  const checks = verify();
  for (const key of ["CheckGood", "CheckSafety", "CheckDepth"]) {
    assert.equal(checks[key].result.verdict, "passed", JSON.stringify(checks[key]));
  }
  assert.equal(checks.CheckUnbounded.result.verdict, "inconclusive");
  assert.match(checks.CheckUnbounded.result.reason, /finite bounds/);
  const alloy = checks.CheckBad.result;
  assert.equal(alloy.verdict, "refuted", JSON.stringify(alloy));
  assert.deepEqual(Object.values(alloy.detail.result.counterexample.values), ['["unvibe-point-v1",["int","10"]]']);
  const tlc = checks.CheckUnsafe.result;
  assert.equal(tlc.verdict, "refuted", JSON.stringify(tlc));
  assert.equal(tlc.detail.result.counterexample.states.length, 3);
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
});
