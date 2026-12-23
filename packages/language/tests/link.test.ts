import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import pluginSources from "./fixtures/plugin-stdlib-inventory.json" with { type: "json" };
import fc from "fast-check";
import { compileDeclaration, findDeclaration, loadSpecification, listPoint, mapPoint, pointsEqual, recordPoint, setPoint, validateFormation, variantPoint, verifySelection } from "@archeonis/unvibe-language";

test("all bundled declarations form; recursive protocol computations agree with independent observations", async () => {
  const projectRoot = fileURLToPath(new URL("../", import.meta.url));
  const specification = (await Promise.all(["examples", "stdlib"].map(async (dir) =>
    (await readdir(join(projectRoot, dir))).filter((name) => name.endsWith(".uv")).map((name) => `${dir}/${name}`)))).flat();
  const spec = await loadSpecification({ projectRoot, specification });
  assert.equal(spec.files.length, 15 + pluginSources.length);
  for (const { path } of pluginSources) assert.ok(specification.includes(path), path);
  const target = findDeclaration(spec, ["Behavior", "LTS"], "stdlib/behavior.uv");
  assert.ok(spec.references.some(({ targetId }) => targetId === target.id));
  const formation = validateFormation(spec);
  assert.deepEqual(formation.diagnostics, []);
  assert.equal(formation.formed, spec.files.flatMap(({ ast }) => ast.modules.flatMap(({ declarations }) => declarations)).length);
  const tree = compileDeclaration(spec, '["Session","TreeOK"]');
  const peers = compileDeclaration(spec, '["Role","Peers"]');
  assert.equal(tree.kind, "formed");
  assert.equal(peers.kind, "formed");
  fc.assert(fc.property(fc.array(fc.string(), { maxLength: 10 }), fc.boolean(), (labels, allowed) => {
    const names = labels.map((label) => `known:${label}`);
    const leaves = names.map((operation) => variantPoint("Send", recordPoint({ sender: "a", receiver: "b", operation })));
    const protocol = variantPoint("Branch", recordPoint({ decider: "a", cases: mapPoint([["path", variantPoint("Seq", listPoint(leaves))]]) }));
    const ops = setPoint(allowed ? names : []);
    assert.deepEqual(tree.truth([protocol, setPoint(["a", "b"]), ops, false]), { kind: "truth", value: allowed || names.length === 0 });
    const actions = labels.map((peer) => variantPoint("Send", recordPoint({ peer, operation: "call" })));
    const local = variantPoint("Offer", mapPoint([["path", variantPoint("Seq", listPoint(actions))]]));
    const result = peers.point([local]);
    assert.equal(result.kind, "point");
    assert.ok(pointsEqual(result.value, setPoint(labels)));
  }), { numRuns: 20 });
});

test("bundle-selections", async (t) => {
  const projectRoot = fileURLToPath(new URL("../", import.meta.url));
  const core = "examples/core.uv", example = "examples/code-refinement.uv";
  const spec = await loadSpecification({ projectRoot, specification: [core, example] });
  const carrierFor = (points: readonly (bigint | string)[]) => setPoint([...points, ...points.map((n) => recordPoint({ concrete: n, abstract: n }))]);
  const scope = { carrier: carrierFor([1n,2n,11n]), provenance: "finite fixture: three integers and their diagonal pairs" };
  await t.test("selection/CoreExample.Narrow", () => {
    const narrow = verifySelection(spec, { target: "CoreExample.Narrow", entry: core, judgment: "truth", scope });
    assert.equal(narrow.status, "verified");
    assert.equal(narrow.scope?.candidates, 6);
    assert.equal(verifySelection(spec, { target: "CoreExample.Narrow", entry: core, judgment: "truth" }).status, "incomplete");
  });
  await t.test("selection/CoreExample.IdentityRefinement", () => {
    const chooser = compileDeclaration(spec, findDeclaration(spec, "CoreExample.SelectType", core).id);
    assert.equal(chooser.kind, "formed");
    for (const useInt of [true, false]) {
      const code = chooser.point([useInt]);
      assert.equal(code.kind, "point");
      const carrier = useInt ? scope.carrier : carrierFor(["alpha", "beta"]);
      const selected = verifySelection(spec, { target: "CoreExample.IdentityRefinement", entry: core, judgment: "truth", args: [code.value], scope: {...scope, carrier} });
      assert.equal(selected.status, "verified");
    }
  });
  await t.test("selection/CoreExample.PositiveWithinInt", () => {
    assert.equal(verifySelection(spec, {target: "CoreExample.PositiveWithinInt", entry: core, judgment: "inclusion-contract", scope}).status, "verified");
    assert.equal(verifySelection(spec, {target: "CoreExample.PositiveWithinInt", entry: core, judgment: "inclusion-contract"}).status, "incomplete");
  });
  await t.test("selection/CodeRefinementExample.FixtureClaim", () => {
    const fixture = verifySelection(spec, { target: "CodeRefinementExample.FixtureClaim", entry: example, judgment: "truth" });
    assert.equal(fixture.status, "verified");
    assert.equal(fixture.basis, "selected-valuation");
  });
  await t.test("selection/CodeRefinementExample.Step", () => {
    const step = compileDeclaration(spec, '["CodeRefinementExample","Step"]');
    const good = recordPoint({ balance: 10n, amount: 3n, result: 7n });
    const wrong = recordPoint({ balance: 10n, amount: 3n, result: 8n });
    assert.equal(step.kind, "formed");
    assert.deepEqual(step.member([], good), { kind: "membership", member: true });
    assert.deepEqual(step.member([], wrong), { kind: "membership", member: false });
    assert.equal(verifySelection(spec, {target: "CodeRefinementExample.Step", entry: example, judgment: "inclusion-contract",
      scope: {carrier: setPoint([good, wrong]), provenance: "standalone illustrative Step carrier"}}).status, "verified");
  });
});

test("links qualified names and leaves ordered binders and field projections lexical", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-link-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "base.uv"), `module Base
  provides Value end provides
  type Value = Int end type
  type Hidden = Unit end type
end module`);
  const load = async (definition: string, requires = "requires Base.Value end requires") => {
    await writeFile(join(projectRoot, "main.uv"), `import "base.uv"\nmodule Demo\n${requires}\n${definition}\nend module`);
    return loadSpecification({ projectRoot, specification: "main.uv" });
  };
  const graph = await load(`type F(A:U₀, x:El(A)): point Base.Value = let y = x in y end type
  type Box = product y: Restricted(Int, n => n = x), x: Int end product end type
  type P(r:Box): point Int = r.x end type`);
  assert.ok(graph.references.some(({ segments }) => segments.join(".") === "Base.Value"));
  await assert.rejects(load("type F = Base.Hidden end type"), /private/);
  await assert.rejects(load("type F = Base.Value end type", ""), /Missing explicit requires/);
  await assert.rejects(load("type Value = Int end type type F = Value end type"), /Ambiguous name/);
  await assert.rejects(load("type F = record x:1, y:x end record end type"), /Unknown name/);
  await assert.rejects(load('type F = record x:1, "x":2 end record end type'), /Duplicate record field/);
  await assert.rejects(load('type F = sum X:Int, "X":Unit end sum end type'), /Duplicate sum case/);
  await assert.rejects(load('type F = product x:y, y:x end product end type'), /Cyclic product field dependency/);
  await assert.rejects(load('type F = product x:Int, "x":Unit end product end type'), /Duplicate product field/);
  await load('type F = product x:Restricted(Int, x => x = 1) end product end type');
  await assert.rejects(load('type F(p:Int) = match p case X then Unit end case case "X" then Never end case end match end type'), /Duplicate match case/);
  await assert.rejects(load("type F = Missing(1) end type"), /Unknown name/);
  await assert.rejects(load("type Quote = Int end type"), /Reserved Core name/);
  await writeFile(join(projectRoot, "main.uv"), 'import "base.txt"\nmodule Demo end module');
  await assert.rejects(loadSpecification({ projectRoot, specification: "main.uv" }), /\.uv extension/);
});
