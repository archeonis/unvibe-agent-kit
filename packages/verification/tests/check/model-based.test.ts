import assert from "node:assert/strict";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import fc from "fast-check";
import { recordPoint, setPoint, unit, variantPoint } from "@archeonis/unvibe-language";
import { checkModelProgress, modelBasedTest, observeBoundedProgress } from "@archeonis/unvibe-verification/model";
import { OracleError } from "@archeonis/unvibe-verification";

/** @unvibe-verifies ModelBasedTesting.FiniteTraceConformance
 * @unvibe-subject packages/verification/src/model.ts
 * @unvibe-observes Execute generated traces against two independently chosen model paths and reject an impossible observation.
 */
test("model traces retain nondeterministic successors and close silent edges", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-mbt-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await cp(new URL("../../../language/stdlib/", import.meta.url), join(projectRoot, "stdlib"), { recursive: true });
  await writeFile(join(projectRoot, "main.uv"), `import "stdlib/behavior.uv"
  module Sample requires Behavior.ValidLTS end requires
  type Model: point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Int)) = record
    nodes:set[0,1,2,3,4,5], initial:set[0], terminal:set[4], labels:set["start","next","notice"], inputLabels:set["start","next"],
    edges:set[
      record source:0, target:1, observation:Variant("Tau",unit) end record,
      record source:1, target:2, observation:Variant("Visible",record label:"start",input:unit,output:0 end record) end record,
      record source:1, target:3, observation:Variant("Visible",record label:"start",input:unit,output:0 end record) end record,
      record source:2, target:5, observation:Variant("Tau",unit) end record,
      record source:2, target:3, observation:Variant("Visible",record label:"notice",input:unit,output:7 end record) end record,
      record source:5, target:4, observation:Variant("Visible",record label:"next",input:unit,output:2 end record) end record,
      record source:3, target:4, observation:Variant("Visible",record label:"next",input:unit,output:3 end record) end record
    ] end record end type
  end module`);
  const options = { projectRoot, specification: "main.uv", declaration: "Sample.Model", seed: 145, runs: 40, maxSteps: 5 } as const;
  for (const [output, stateObservation] of [[2n, undefined], [3n, undefined], [2n, 2n]] as const) {
    const seen: string[] = [];
    await modelBasedTest({ ...options, adapter: {
      reset: () => ({ started: false }),
      execute(state, command) {
        assert.equal(command.input, unit);
        assert.equal(command.label, state.started ? "next" : "start");
        seen.push(String(command.label));
        if (state.started) return { output, state: 4n };
        state.started = true;
        return { output: 0n, ...(stateObservation === undefined ? {} : { state: stateObservation }) };
      },
    } });
    assert.ok(seen.includes("next"));
  }
  const output = (notice: bigint, next: bigint) => ({
    reset: () => ({ phase: 0 }),
    execute(state: { phase: number }, command: { label: unknown }) {
      if (command.label === "start") { state.phase = 1; return { output: 0n, state: 2n }; }
      assert.equal(state.phase, 2);
      state.phase = 3;
      return { output: next };
    },
    poll(state: { phase: number }) {
      if (state.phase !== 1) return undefined;
      state.phase = 2;
      return { label: "notice", input: unit, output: notice };
    },
  });
  await modelBasedTest({ ...options, adapter: output(7n, 3n) });
  await assert.rejects(modelBasedTest({ ...options, adapter: output(7n, 2n) }),
    (error) => error instanceof assert.AssertionError && /notice.*next/s.test(error.message));
  await assert.rejects(modelBasedTest({ ...options, adapter: output(8n, 3n) }),
    (error) => error instanceof assert.AssertionError && /notice/.test(error.message));
  await assert.rejects(modelBasedTest({ ...options, adapter: { reset: () => undefined, execute: () => ({ output: 99n }) } }),
    (error) => error instanceof assert.AssertionError && /seed=145.*start/s.test(error.message));
  await assert.rejects(modelBasedTest({ ...options, adapter: { reset: () => { throw new Error("offline"); }, execute: () => ({ output: 0n }) } }), OracleError);
});

test("explicit finite progress checks agree with an independent closure matrix", () => {
  fc.assert(fc.property(fc.array(fc.tuple(fc.nat(4), fc.nat(4), fc.boolean()), { maxLength: 25 }), fc.uniqueArray(fc.nat(4)), (edges, terminal) => {
    const ids = [0, 1, 2, 3, 4];
    const isTerminal = (id: number) => terminal.includes(id);
    function closure(rel: typeof edges) {
      const matrix = ids.map((source) => ids.map((target) => rel.some(([a, b]) => a === source && b === target)));
      for (const k of ids) for (const a of ids) for (const b of ids) matrix[a][b] ||= matrix[a][k] && matrix[k][b];
      return matrix;
    }
    const pre = edges.filter(([source]) => !isTerminal(source));
    const all = closure(edges), preReach = closure(pre), tau = closure(pre.filter(([, , silent]) => silent));
    const model = recordPoint({ nodes: setPoint(ids.map(BigInt)), initial: setPoint([0n]), terminal: setPoint(terminal.map(BigInt)), labels: setPoint(["step"]), inputLabels: setPoint(["step"]),
      edges: setPoint(edges.map(([from, to, silent]) => recordPoint({ source: BigInt(from), target: BigInt(to), observation: silent ? variantPoint("Tau", unit) : variantPoint("Visible", recordPoint({ label: "step", input: unit, output: unit })) }))),
    });
    const expected = {
      "deadlock-free": !ids.some((i) => (i === 0 || all[0][i]) && !isTerminal(i) && !edges.some(([a]) => a === i)),
      "no-silent-divergence": !ids.some((i) => (i === 0 || preReach[0][i]) && tau[i][i]),
      "no-preterminal-cycles": !ids.some((i) => (i === 0 || preReach[0][i]) && preReach[i][i]),
    } as const;
    for (const claim of Object.keys(expected) as (keyof typeof expected)[]) {
      const result = checkModelProgress(model, claim);
      assert.equal(result.status, expected[claim] ? "verified" : "refuted");
      if (result.status === "refuted") {
        assert.equal(result.path[0], 0n);
        assert.ok(result.path.slice(1).every((target, i) => edges.some(([a, b]) => BigInt(a) === result.path[i] && BigInt(b) === target)));
        if (result.cycle) {
          const { cycle } = result;
          assert.equal(cycle[0], cycle.at(-1));
          assert.equal(cycle[0], result.path.at(-1));
          assert.ok(cycle.slice(1).every((target, i) => pre.some(([a, b, silent]) => BigInt(a) === cycle[i] && BigInt(b) === target && (claim !== "no-silent-divergence" || silent))));
        }
      }
    }
  }));
});

test("bounded progress only uses explicit timely observations", async () => {
  const probe = (observe: Parameters<typeof observeBoundedProgress>[0]["observe"], windowMs = 1000) => observeBoundedProgress({ name: "acknowledgment", windowMs, observe });
  assert.equal((await probe(async () => "observed")).status, "observed");
  assert.equal((await probe(async () => "refuted")).status, "refuted");
  assert.equal((await probe(async () => "unavailable")).status, "incomplete");
  assert.equal((await probe(async () => { throw new Error("offline"); })).status, "incomplete");
  assert.equal((await probe((signal) => new Promise((resolve) => signal.addEventListener("abort", () => resolve("unavailable"))), 10)).status, "incomplete");
});
