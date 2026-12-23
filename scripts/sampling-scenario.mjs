import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export function runSamplingScenario({ root, verify, stdlib, packagePath = (subpath) => "@archeonis/unvibe-verification" + subpath }) {
  const put = (path, text) => {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  cpSync(stdlib, join(root, "sampling", "stdlib"), { recursive: true });
  const spec = `import "stdlib/behavior.uv"
module Sample requires Behavior.ValidLTS end requires
  type Increment(n: Int): point Int = n+1 end type
  type cases: point Set(Int) = set[1, 2] end type
  type Machine: point Behavior.ValidLTS(Quote(Int), Quote(String), Quote(Int), Quote(Int)) =
    record nodes: set[0, 1], initial: set[0], terminal: set[0], labels: set["advance"], inputLabels: set["advance"],
      edges: set[
        record source: 0, target: 1, observation: Variant("Visible", record label: "advance", input: 1, output: 2 end record) end record,
        record source: 1, target: 0, observation: Variant("Visible", record label: "advance", input: 2, output: 3 end record) end record
      ] end record end type
end module`;
  const implementation = `export const increment = (n) => n + 1n;
export const step = (state, input) => ({ state: 1 - state, output: input + 1n });`;
  const binding = `import { refinement, source, specification } from ${JSON.stringify(packagePath(""))};
import { properties } from ${JSON.stringify(packagePath("/property"))};
import { modelBased } from ${JSON.stringify(packagePath("/model"))};
import { appendFileSync } from 'node:fs';
import { fixed } from "../sampling/generator.mjs";
const claim = (name) => specification("../sampling/model.uv").claim("Sample." + name);
const subject = (name) => source("../sampling/subject.mjs", { kind: "executable", export: name });
export default {
  sampleProperty: refinement(claim("Increment"), subject("increment"), { verifiers: {
    run: properties({ coverage: "required", domain: { declaration: "Sample.cases" }, runs: 2, arbitrary: {
      id: "constant", version: "fixture-v1", inputs: ["sampling/generator.mjs"],
      create(fc) { appendFileSync("sampling-created", "."); return fc.constant([fixed]); },
    }}),
  }}),
  sampleModel: refinement(claim("Machine"), subject("step"), { verifiers: {
    run: modelBased((step) => ({
      reset: () => ({ phase: 0 }),
      async execute(real, { input }) {
        const result = await step(real.phase, input);
        real.phase = result.state;
        return { output: result.output };
      },
    }), { coverage: "required", maxSteps: 2, runs: 1 }),
  }}),
};`;
  put("sampling/model.uv", spec);
  put("sampling/subject.mjs", implementation);
  put("sampling/generator.mjs", "export const fixed = 1n;");
  const bindingPath = "refinements/sampling.refinement.ts";
  const lock = join(root, "proof-obligations.lock");
  const marker = join(root, "sampling-created");
  put(bindingPath, binding);
  const run = (status, ...args) => {
    const result = verify("--binding", bindingPath, ...args);
    assert.equal(result.status, status, result.stdout + result.stderr);
    return Object.fromEntries(JSON.parse(result.stdout).obligations.map((obligation) => [obligation.key, obligation.checks[0]]));
  };
  const existingLock = existsSync(lock) ? readFileSync(lock, "utf8") : undefined;
  assert.equal(run(0, "--list").sampleProperty.freshness, "not-run");
  assert.equal(existsSync(marker), false);
  assert.equal(existsSync(lock) ? readFileSync(lock, "utf8") : undefined, existingLock);
  const normal = run(0);
  assert.equal(normal.sampleProperty.result.detail.coverage.domain.executed, 2);
  assert.ok(normal.sampleModel.result.detail.coverage.planned[0].targets.every(({ status }) => status === "confirmed"));
  const lockBytes = readFileSync(lock, "utf8");
  const markerBytes = readFileSync(marker, "utf8");
  for (const { id, result } of Object.values(normal)) assert.deepEqual(JSON.parse(lockBytes).records[id].result, result);
  assert.equal(run(0, "--list").sampleProperty.freshness, "current");
  assert.equal(readFileSync(lock, "utf8"), lockBytes);
  assert.equal(readFileSync(marker, "utf8"), markerBytes);
  put("sampling/generator.mjs", "export const fixed = 2n;");
  assert.equal(run(0, "--list").sampleProperty.freshness, "stale");
  assert.equal(run(0).sampleProperty.freshness, "current");
  put(bindingPath, binding.replace("fixture-v1", "fixture-v2"));
  assert.equal(run(0, "--list").sampleProperty.freshness, "stale");
  put(bindingPath, binding.replace('declaration: "Sample.cases"', 'declaration: "Sample.cases", maxCases: 1'));
  const beforeCap = readFileSync(marker, "utf8");
  assert.equal(run(1, "--obligation", "sampleProperty").sampleProperty.result.verdict, "inconclusive");
  assert.equal(readFileSync(marker, "utf8"), beforeCap);
  put(bindingPath, binding.replace("maxSteps: 2", "maxSteps: 1"));
  assert.equal(run(0, "--list").sampleModel.freshness, "stale");
  assert.equal(run(1, "--obligation", "sampleModel").sampleModel.result.verdict, "inconclusive");
  put(bindingPath, binding);
  put("sampling/subject.mjs", implementation.replace("output: input + 1n", "output: state === 1 ? 99n : input + 1n"));
  const badModel = run(1, "--obligation", "sampleModel").sampleModel.result;
  assert.deepEqual([badModel.verdict, badModel.detail.replayed], ["refuted", true]);
  put("sampling/subject.mjs", implementation.replace("=> n + 1n", "=> n + 2n"));
  const badProperty = run(1, "--obligation", "sampleProperty").sampleProperty.result;
  assert.deepEqual([badProperty.verdict, badProperty.detail.replayed], ["refuted", true]);
  put("sampling/subject.mjs", implementation);
  put("sampling/model.uv", spec.replace("n+1 end type", "n+2 end type").replace("input: 2, output: 3", "input: 2, output: 4"));
  assert.equal(run(0, "--list").sampleProperty.freshness, "stale");
  for (const { result } of Object.values(run(1))) assert.deepEqual([result.verdict, result.detail.replayed], ["refuted", true]);
  put("sampling/model.uv", spec);
}
