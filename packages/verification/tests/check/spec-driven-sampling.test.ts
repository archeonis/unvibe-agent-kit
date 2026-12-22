import assert from "node:assert/strict";
import { test } from "node:test";
import { listPoint, type Point } from "@archeonis/unvibe-language";
import { properties, type SamplingGenerator } from "@archeonis/unvibe-verification/property";
import { modelBased } from "@archeonis/unvibe-verification/model";
import { machine, project } from "./support/pipeline-project.ts";

const lists = {
  script: "src/length.mjs",
  code: "export const length = (items) => BigInt(items.length);",
  spec: `import "cases.uv"
module Lists requires Cases.inputs end requires
  type Length(items: List(Int)): point Int = cardinality(items) end type
end module`,
};
const domains = `module Cases
  type inputs: point Set(List(Int)) = set[[], [1], [1, 2], [1, 2, 3]] end type
  provides inputs end provides
end module`;

test("PBT enumerates a linked domain and exposes a spec-derived collection boundary regression", async (t) => {
  const p = await project(t, lists, { files: { "cases.uv": domains } });
  const domain = { declaration: "Cases.inputs" };
  const run = (max: number) => p.run("Lists.Length", properties({
    coverage: "required", domain, collectionMaxLength: { list: max }, runs: 2,
  }), "length");
  const correct = await run(9);
  assert.equal(correct.verdict, "passed", correct.reason);
  assert.equal((correct.detail as { coverage: { domain: { executed: number } } }).coverage.domain.executed, 4);
  await p.write(lists.script, "export const length = (items) => BigInt(items.length < 9 ? items.length : 8);");
  assert.equal((await run(8)).verdict, "passed");
  const defective = await run(9);
  assert.equal(defective.verdict, "refuted", defective.reason);
  assert.equal((defective.detail as { replayed: boolean }).replayed, true);
});

const branch = {
  script: "src/machine.mjs",
  code: `export const interact = (state, input) => {
    if (state === 0 && input === 1n) return { state: 1, output: 10n };
    return { state: 0, output: input * 10n };
  };`,
  spec: machine.spec.replace("nodes: set[0]", "nodes: set[0, 1]").replace(/edges: set\[[\s\S]*?\] end record/u, `edges: set[
    record source: 0, target: 0, observation: Variant("Visible", record label: "double", input: 0, output: 0 end record) end record,
    record source: 0, target: 1, observation: Variant("Visible", record label: "double", input: 1, output: 10 end record) end record,
    record source: 1, target: 0, observation: Variant("Visible", record label: "double", input: 2, output: 20 end record) end record
  ] end record`),
};

test("MBT targets the deep branch of a live stateful export and replays its failure", async (t) => {
  const p = await project(t, branch);
  const run = (maxSteps: number) => p.run("Echo.Machine", modelBased((interact) => ({
    reset: () => ({ state: 0 }),
    async execute(real, command) {
      const result = await interact(real.state, command.input) as { state: number; output: bigint };
      real.state = result.state;
      return { output: result.output };
    },
  }), { coverage: "required", runs: 1, maxSteps, maxTargetedTraces: 3,
    choiceArbitrary: { id: "shallow", version: "1", create: (fc) => fc.constant(0) },
  }), "interact");
  assert.equal((await run(1)).verdict, "inconclusive");
  const correct = await run(2);
  assert.equal(correct.verdict, "passed", correct.reason);
  await p.write(branch.script, branch.code.replace("input * 10n", "state === 1 ? 99n : input * 10n"));
  const defective = await run(2);
  assert.equal(defective.verdict, "refuted", defective.reason);
  assert.equal((defective.detail as { replayed: boolean }).replayed, true);
});

test("every named tuple is checked before invoking the implementation", async (t) => {
  const p = await project(t, lists, { files: { "cases.uv": domains.replace("Set(List(Int))", "Set(String)").replace("set[[], [1], [1, 2], [1, 2, 3]]", 'set["bad"]') } });
  let calls = 0;
  const observe = { id: "count", version: "1", target: "source" as const, observe() { calls++; return 0n; } };
  const result = await p.run("Lists.Length", properties({ observe, domain: { declaration: "Cases.inputs" } }));
  assert.equal(result.verdict, "inconclusive");
  assert.equal(calls, 0);
});

test("nested collection witnesses use the inner size and finite keys bound set coverage", async (t) => {
  const p = await project(t, {
    script: "src/size.mjs",
    code: "export const count = () => 1n;",
    spec: `module Nested type Size(x: List(List(Int)), y: Set(Bool)): point Int = 1 end type end module`,
  });
  const result = await p.run("Nested.Size", properties({ coverage: "required", runs: 1, collectionMaxLength: { list: 9, set: 9 } }), "count");
  assert.equal(result.verdict, "passed", result.reason);
  const groups = (result.detail as { coverage: { groups: { id: string; status: string }[] } }).coverage.groups;
  assert.ok(groups.some(({ id, status }) => id === "x.item:size=9" && status === "exercised"));
  assert.ok(groups.some(({ id, status }) => id === "y:size=9" && status === "impossible"));
});

test("PBT independently admits custom cases and replays the shrunk witness by its path", async (t) => {
  const p = await project(t, {
    script: "src/positive.mjs",
    code: `export const positive = (n) => { if (n <= 0n) throw Error("not admitted"); return n >= 17n ? 0n : n; };`,
    spec: `module Positive type Identity(n: Restricted(Int, x => x > 0)): point Int = n end type end module`,
  });
  const generator: SamplingGenerator<readonly Point[]> = {
    id: "positive", version: "1", create: (fc) => fc.tuple(fc.bigInt({ min: 0n, max: 40n })),
  };
  const run = (path?: string) => p.run("Positive.Identity", properties({
    bounds: { min: 1n, max: 1n }, arbitrary: generator, runs: 30, seed: 3, path,
  }), "positive");
  const result = await run();
  assert.equal(result.verdict, "refuted", result.reason);
  const detail = result.detail as { args: string[]; path: string; replayed: boolean };
  assert.deepEqual(detail.args, ['["unvibe-point-v1",["int","17"]]']);
  assert.match(detail.path, /^custom:/u);
  assert.equal(detail.replayed, true);
  assert.equal((await run(detail.path)).verdict, "refuted");
  const malformed = await p.run("Positive.Identity", properties({
    runs: 1, bounds: { min: 1n, max: 1n }, arbitrary: { id: "bad", version: "1", create: (fc) => fc.constant([]) },
  }), "positive");
  assert.equal(malformed.verdict, "execution-fault");
});

test("MBT resets the implementation with the model arguments during sampling and replay", async (t) => {
  const p = await project(t, {
    ...machine,
    script: "src/multiply.mjs",
    code: "export const apply = (factor, input) => factor >= 5n ? 0n : factor * input;",
    spec: machine.spec.replace("type Machine:", "type Machine(factor: Restricted(Int, n => n > 0)):").replaceAll(/output: ([246])/gu, (_, fixed) => `output: factor * ${Number(fixed) / 2}`),
  });
  const reset: bigint[] = [];
  const first = await p.run("Echo.Machine", modelBased((apply) => ({
    reset(): bigint { throw Error("requires arguments"); },
    resetForArgs([factor]) { assert.ok(typeof factor === "bigint" && factor > 0n); reset.push(factor); return factor; },
    async execute(factor, { input }) { return { output: await apply(factor, input) as bigint }; },
  }), {
    runs: 20, seed: 5, maxSteps: 4,
    argsArbitrary: { id: "factors", version: "1", create: (fc) => fc.tuple(fc.bigInt({ min: 0n, max: 20n })) },
    choiceArbitrary: { id: "front", version: "1", create: (fc) => fc.constant(0) },
  }), "apply");
  assert.equal(first.verdict, "refuted", first.reason);
  const detail = first.detail as { args: string[]; replayed: boolean; path: string };
  assert.deepEqual(detail.args, ['["unvibe-point-v1",["int","5"]]']);
  assert.ok(detail.replayed && detail.path);
  assert.equal(reset.at(-1), 5n);
});

test("linked named cases preserve structural order and invalid domains make no observations", async (t) => {
  const script = "src/list.mjs";
  const p = await project(t, {
    script, code: "console.log(process.argv.slice(2).length);", spec: lists.spec,
  }, { files: { "cases.uv": domains } });
  const { observer } = await import("./support/pipeline-project.ts");
  const calls: string[][] = [];
  const bound = properties({ observe: observer(([items]) => [...(items as ReturnType<typeof listPoint>).items].map(String), calls),
    runs: 1, domain: { declaration: "Cases.inputs" } });
  assert.equal((await p.run("Lists.Length", bound)).verdict, "passed");
  const first = calls.splice(0, 4);
  calls.length = 0;
  assert.equal((await p.run("Lists.Length", bound)).verdict, "passed");
  assert.deepEqual(calls.splice(0, 4), first);
  assert.deepEqual(first, [[], ["1"], ["1", "2"], ["1", "2", "3"]]);
  calls.length = 0;
  const capped = properties({ observe: observer(() => [], calls), domain: { declaration: "Cases.inputs", maxCases: 3 } });
  assert.equal((await p.run("Lists.Length", capped)).verdict, "inconclusive");
  for (const invalid of ["set[]", 'set["bad"]']) {
    await p.write("cases.uv", domains.replace("set[[], [1], [1, 2], [1, 2, 3]]", invalid).replace("Set(List(Int))", "Set(String)"));
    assert.equal((await p.run("Lists.Length", bound)).verdict, "inconclusive");
  }
  await p.edit(lists.spec.replace("Length(items: List(Int))", "Length(items: List(Int), bias: Int)"));
  await p.write("cases.uv", domains.replace("set[[], [1], [1, 2], [1, 2, 3]]", "set[[1]]"));
  assert.equal((await p.run("Lists.Length", bound)).verdict, "inconclusive");
  assert.deepEqual(calls, []);
});

test("MBT coverage separates ambiguous, passive and unreachable transitions", async (t) => {
  const p = await project(t, {
    script: branch.script,
    code: `export const interact = (state, input) => {
      if (state === 0 && input === 1n) return { state: 1, output: 10n };
      if (state === 3 && input === 2n) return { state: 0, output: 20n };
      throw Error("command is not enabled");
    };`,
    spec: branch.spec.replace("nodes: set[0, 1]", "nodes: set[0, 1, 2, 3, 7]")
      .replace('labels: set["double"]', 'labels: set["double", "notice"]')
      .replace('source: 0, target: 0, observation: Variant("Visible", record label: "double", input: 0, output: 0 end record)',
        'source: 0, target: 2, observation: Variant("Visible", record label: "double", input: 1, output: 10 end record)')
      .replace('record source: 1, target: 0,', `record source: 1, target: 3, observation: Variant("Visible", record label: "notice", input: 0, output: 7 end record) end record,
        record source: 3, target: 0,`)
      .replace('input: 2, output: 20 end record) end record', `input: 2, output: 20 end record) end record,
        record source: 2, target: 0, observation: Variant("Visible", record label: "double", input: 3, output: 30 end record) end record,
        record source: 7, target: 7, observation: Variant("Visible", record label: "double", input: 9, output: 90 end record) end record`),
  });
  const commands: Point[] = [];
  let resets = 0, disposals = 0;
  const run = (coverage: "report" | "required") => p.run("Echo.Machine", modelBased((interact) => ({
    reset: () => { resets++; return { state: 0 }; },
    async execute(real, command) {
      commands.push(command.input);
      const result = await interact(real.state, command.input) as { state: number; output: bigint };
      real.state = result.state;
      return { output: result.output };
    },
    poll(real) {
      if (real.state !== 1) return;
      real.state = 3;
      return { label: "notice", input: 0n, output: 7n };
    },
    dispose() { disposals++; },
  }), { coverage, runs: 1, maxSteps: 2 }), "interact");
  const result = await run("report");
  assert.equal(result.verdict, "passed", result.reason);
  const model = (result.detail as { coverage: { planned: { targets: { status: string }[]; passiveConfirmed: string[] }[] } }).coverage.planned[0];
  assert.deepEqual(model.targets.map(({ status }) => status).sort(), ["ambiguous", "ambiguous", "confirmed", "unexercised"]);
  assert.equal(model.passiveConfirmed.length, 1);
  assert.equal((await run("required")).verdict, "inconclusive");
  assert.ok(commands.every((input) => input === 1n || input === 2n));
  assert.equal(disposals, resets);
});

test("PBT reports unexercised boundaries and only requires them in required mode", async (t) => {
  const p = await project(t, {
    script: "src/identity.mjs",
    code: "export const identity = (n) => { if (n !== 3n) throw Error('unadmitted'); return n; };",
    spec: `module Tight
      type Inputs: point Set(Int) = set[3] end type
      type Identity(n: Restricted(Int, x => x = 3)): point Int = n end type
    end module`,
  });
  const run = (coverage: "report" | "required") => p.run("Tight.Identity", properties({
    coverage, domain: { declaration: "Tight.Inputs" }, bounds: { min: -2n, max: 2n }, runs: 2,
  }), "identity");
  const report = await run("report");
  assert.equal(report.verdict, "passed", report.reason);
  const groups = (report.detail as { coverage: { groups: { status: string }[] } }).coverage.groups;
  assert.deepEqual(groups.map(({ status }) => status), ["open", "open", "open"]);
  assert.equal((await run("required")).verdict, "inconclusive");
});

test("MBT checks the named model domain before resetting and confirms each admitted model", async (t) => {
  const spec = machine.spec
    .replace("type Machine:", "type factors: point Set(Int) = set[1, 2] end type\n type Machine(factor: Restricted(Int, n => n > 0)):")
    .replaceAll(/output: ([246])/gu, (_, fixed) => `output: factor * ${Number(fixed) / 2}`);
  const p = await project(t, { ...machine, script: "src/multiply.mjs", spec, code: "export const apply = (factor, input) => factor * input;" });
  const reset: bigint[] = [];
  const run = () => p.run("Echo.Machine", modelBased((apply) => ({
    reset(): bigint { throw Error("requires arguments"); },
    resetForArgs([factor]) { assert.ok(typeof factor === "bigint" && factor > 0n); reset.push(factor); return factor; },
    async execute(factor, { input }) { return { output: await apply(factor, input) as bigint }; },
  }), { coverage: "required", domain: { declaration: "Echo.factors" }, runs: 1, maxSteps: 1 }), "apply");
  const result = await run();
  assert.equal(result.verdict, "passed", result.reason);
  assert.deepEqual([...new Set(reset)], [1n, 2n]);
  await p.edit(spec.replace("set[1, 2] end type", "set[0, 1, 2] end type"));
  reset.length = 0;
  assert.equal((await run()).verdict, "inconclusive");
  assert.deepEqual(reset, []);
});
