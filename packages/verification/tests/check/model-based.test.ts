import assert from "node:assert/strict";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { unit } from "@archeonis/unvibe-language";
import { modelBasedTest, observeBoundedProgress } from "@archeonis/unvibe-verification/model";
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

test("bounded progress only uses explicit timely observations", async () => {
  const probe = (observe: Parameters<typeof observeBoundedProgress>[0]["observe"], windowMs = 1000) => observeBoundedProgress({ name: "acknowledgment", windowMs, observe });
  assert.equal((await probe(async () => "observed")).status, "observed");
  assert.equal((await probe(async () => "refuted")).status, "refuted");
  assert.equal((await probe(async () => "unavailable")).status, "incomplete");
  assert.equal((await probe(async () => { throw new Error("offline"); })).status, "incomplete");
  assert.equal((await probe((signal) => new Promise((resolve) => signal.addEventListener("abort", () => resolve("unavailable"))), 10)).status, "incomplete");
});
