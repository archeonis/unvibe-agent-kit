import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { modelCheckApiVersion, type ModelCheckPlugin } from "@archeonis/unvibe-plugin-api";
import { encodePoint, loadModel, runModelCheck } from "@archeonis/unvibe-verification";

const id = (name: string) => JSON.stringify(["Fixture", name]);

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
    apiVersion: modelCheckApiVersion,
    engine: { name: "Alloy contract fixture", version: "fixture" },
    check(request, host) {
      assert.equal(request.apiVersion, 1);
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
      return { status: "refuted", counterexample: { kind: "assignment", values: { [bound]: host.encodeValue(10n) } } };
    },
  } satisfies ModelCheckPlugin;
  const result = await runModelCheck(model, { scope, claim: { kind: "truth", declaration: id("Claim") } }, backend);
  assert.deepEqual(result.result, { status: "refuted", counterexample: { kind: "assignment", values: { [bound]: encodePoint(10n) } } });
  assert.deepEqual(result.query.scope, scope);
  const unsupported = await runModelCheck(model, result.query, {
    ...backend, check: () => ({ status: "unsupported", reason: "The required encoding is unavailable" }),
  });
  assert.equal(unsupported.result.status, "unsupported");
  const invalid = await runModelCheck(model, { ...result.query, scope: { kind: "depth", maxSteps: -1 } }, {
    ...backend, check: () => assert.fail("Invalid scope reached the backend"),
  });
  assert.equal(invalid.result.status, "invalid");
  const noWitness = await runModelCheck(model, { scope: { kind: "finite" }, claim: { kind: "inhabitation", declaration: id("Empty") } }, {
    ...backend, check: () => ({ status: "refuted", counterexample: { kind: "absence" } }),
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
    apiVersion: modelCheckApiVersion,
    engine: { name: "TLC contract fixture", version: "fixture" },
    check(request, host) {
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
      return { status: "refuted", counterexample: {
        kind: "trace", states: [graph.states[0], graph.states[1]], transitions: [start.id, loop.id], loopStart: 1,
      } };
    },
  } satisfies ModelCheckPlugin;
  const result = await runModelCheck(source, { scope: { kind: "finite" }, claim }, backend);
  assert.equal(result.result.status, "refuted");
  assert.equal(result.result.counterexample.kind, "trace");
  assert.deepEqual(result.result.counterexample.states, [encodePoint(0n), encodePoint(1n)]);
  assert.equal(result.result.counterexample.loopStart, 1);
});
