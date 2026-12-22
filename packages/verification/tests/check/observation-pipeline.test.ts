import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { type Point } from "@archeonis/unvibe-language";
import { buildVerificationPlan, refinement, runVerifier, source, specification, type Verifier } from "@archeonis/unvibe-verification";
import { cliObserver } from "@archeonis/unvibe-verification/cli-observer";
import { examples } from "@archeonis/unvibe-verification/examples";
import { modelBased } from "@archeonis/unvibe-verification/model";
import { properties } from "@archeonis/unvibe-verification/property";

type Layout = Readonly<{ script: string; code: string; spec: string }>;

/** A project whose file layout, names and command-line grammar are chosen by the caller. */
async function project(t: TestContext, { script, code, spec }: Layout) {
  const root = await mkdtemp(join(tmpdir(), "uv-pipeline-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "refinements"));
  await writeFile(join(root, "refinements/main.refinement.ts"), "export default {};");
  await mkdir(dirname(join(root, script)), { recursive: true });
  await writeFile(join(root, script), code);
  await cp(new URL("../../../language/stdlib/", import.meta.url), join(root, "stdlib"), { recursive: true });
  await writeFile(join(root, "model.uv"), spec);
  const run = async (claim: string, verifier: Verifier) => {
    const { obligations: [binding] } = await buildVerificationPlan({ projectRoot: root, loadBindings: async () => ({
      claim: refinement(specification("../model.uv").claim(claim), source(`../${script}`), { verifiers: { check: verifier } }),
    }) });
    return runVerifier(binding, binding.verifiers[0], { projectRoot: root });
  };
  return { root, run, edit: (text: string) => writeFile(join(root, "model.uv"), text) };
}

const integer = (text: string) => BigInt(text.trim());

/** One observer implementation for every mode. `toArgs` is the project's own command-line grammar. */
function observer(toArgs: (args: readonly Point[]) => readonly string[], seen: string[][] = [], id = "arithmetic") {
  return cliObserver({ id, version: "1", runtime: "node", async observe({ run }, args) {
    const result = await run({ args: [...toArgs(args)], tree: "paths" });
    // Every observation starts from fresh state: nothing written by an earlier run is visible.
    assert.deepEqual(result.before, []);
    seen.push([...toArgs(args)]);
    return integer(result.stdout);
  } });
}

const a: Layout = {
  script: "apps/a/tools/double.mjs",
  code: `import { writeFileSync } from 'node:fs'; writeFileSync('state.txt', 'written');
const [operation, ...values] = process.argv.slice(2).map((value, index) => index ? BigInt(value) : value);
console.log(String(operation === 'double' ? values[0] + values[0] : operation === 'sum' ? values[0] + values[1] : 0n));`,
  spec: `module Pipeline
    type Double(n: Int): point Int = n + n end type
    type doubleInputs: point Set(Int) = set[1, 2, 3] end type
    type Sum(a: Int, b: Int): point Int = a + b end type
    type pairs: point Set(List(Int)) = set[[1, 2], [3, 4]] end type
    type Opaque(q: Quote(Int)): point Int = 0 end type
  end module`,
};
const b: Layout = {
  script: "lib/arith/triple-cli.mjs",
  code: `const value = process.argv.find((item) => item.startsWith('value='));
console.log(String(BigInt(value.slice(6)) * 3n));`,
  spec: `module Triples
    type Triple(n: Int): point Int = n + n + n end type
    type samples: point Set(Int) = set[0, 5, 9] end type
  end module`,
};
const doubling = (args: readonly Point[]) => ["double", String(args[0])];
const tripling = (args: readonly Point[]) => [`value=${args[0]}`];

test("one observer serves named, enumerated and sampled cases", async (t) => {
  const p = await project(t, a), seen: string[][] = [], observe = observer(doubling, seen);
  const named = await p.run("Pipeline.Double", examples({ observe, cases: [{ name: "twenty one", args: [21n] }] }));
  assert.deepEqual([named.verdict, named.basis, (named.detail as { coverage: unknown }).coverage], ["passed", "empirical", { kind: "named", cases: 1 }]);
  assert.deepEqual(seen, [["double", "21"]]);

  seen.length = 0;
  const finite = await p.run("Pipeline.Double", examples({ observe, cases: { domain: "Pipeline.doubleInputs", regressions: [{ name: "regression", args: [10n] }] } }));
  assert.equal(finite.verdict, "passed");
  assert.deepEqual(finite.detail, { provenance: "specification-derived", derived: 4, explicit: 0,
    coverage: { kind: "enumerated-domain", declaration: "Pipeline.doubleInputs", enumerated: 3, regressions: 1, cases: 4 } });
  // Regressions run before the enumerated domain, in the order of the elements' structural keys.
  assert.deepEqual(seen, [["double", "10"], ["double", "1"], ["double", "2"], ["double", "3"]]);

  seen.length = 0;
  const sampled = await p.run("Pipeline.Double", properties({ observe, runs: 25, seed: 11 }));
  assert.deepEqual([sampled.verdict, sampled.basis], ["passed", "empirical"]);
  assert.equal(seen.length, 25);
});

test("only the specification selects the cases and the expected values", async (t) => {
  const p = await project(t, a), seen: string[][] = [], observe = observer(doubling, seen);
  const verifier = () => examples({ observe, cases: { domain: "Pipeline.doubleInputs" } });
  assert.equal((await p.run("Pipeline.Double", verifier())).verdict, "passed");
  assert.equal(seen.length, 3);
  seen.length = 0;
  await p.edit(a.spec.replace("set[1, 2, 3]", "set[1, 2, 3, 4, 5]"));
  const wider = await p.run("Pipeline.Double", verifier());
  assert.equal((wider.detail as { coverage: { enumerated: number } }).coverage.enumerated, 5);
  assert.equal(seen.length, 5);
  await p.edit(a.spec.replace("n + n end", "n + n + n end"));
  const changed = await p.run("Pipeline.Double", verifier());
  assert.equal(changed.verdict, "refuted");
  const detail = changed.detail as { case: string; expected: string; actual: string };
  assert.equal(detail.case, "1");
  assert.match(detail.expected, /"3"/u);
  assert.match(detail.actual, /"2"/u);
});

const scaffolds = `module Scaffolds
  type kinds: point Set(String) = set["component", "connector", "composite-component", "composite-connector"] end type
  type Scaffold = product kind: Restricted(String, kind => kind in kinds), applicationDomain: Bool end product end type
  type cases: point Set(Scaffold) = collect set kind in kinds, applicationDomain in set[false, true]
    yield record kind: kind, applicationDomain: applicationDomain end record end collect end type
  type Directories(scaffold: Scaffold): point Int =
    (if scaffold.kind in set["composite-component", "composite-connector"] then 7 else 8) + (if scaffold.applicationDomain = true then 2 else 0) end type
end module`;
const scaffoldCli: Layout = { script: "tools/scaffold.mjs", spec: scaffolds,
  code: `const [kind, flag] = process.argv.slice(2);
console.log(String((kind.startsWith('composite') ? 7 : 8) + (flag === '--application-domain' ? 2 : 0)));` };
const scaffoldArgs = (args: readonly Point[]) => {
  const fields = (args[0] as unknown as { fields: Record<string, Point> }).fields;
  return [String(fields.kind), ...(fields.applicationDomain === true ? ["--application-domain"] : [])];
};

test("four kinds with two flags are enumerated deterministically and an omitted case cannot pass", async (t) => {
  const p = await project(t, scaffoldCli), first: string[][] = [], second: string[][] = [];
  const run = (seen: string[][], maxCases?: number) => p.run("Scaffolds.Directories",
    examples({ observe: observer(scaffoldArgs, seen), cases: { domain: "Scaffolds.cases", ...(maxCases === undefined ? {} : { maxCases }) } }));
  const result = await run(first);
  assert.equal(result.verdict, "passed");
  assert.deepEqual((result.detail as { coverage: unknown }).coverage,
    { kind: "enumerated-domain", declaration: "Scaffolds.cases", enumerated: 8, regressions: 0, cases: 8 });
  await run(second);
  assert.deepEqual(second, first);
  assert.deepEqual(first.map((args) => args.join(" ")).toSorted(), [
    "component", "component --application-domain", "composite-component", "composite-component --application-domain",
    "composite-connector", "composite-connector --application-domain", "connector", "connector --application-domain"]);
  // Dropping one element, or capping the scope below the domain, cannot yield a pass.
  const capped = await run([], 7);
  assert.deepEqual([capped.verdict, capped.basis], ["inconclusive", "none"]);
  assert.match(capped.reason ?? "", /has 8 elements; the limit is 7/u);
  await p.edit(scaffolds.replace('set["component", "connector", "composite-component", "composite-connector"]', 'set["component", "connector", "composite-component"]'));
  const fewer: string[][] = [];
  assert.equal((await run(fewer)).verdict, "passed");
  assert.equal(fewer.length, 6);
});

test("an unusable domain, unadmitted element or unavailable observation is never a pass", async (t) => {
  const p = await project(t, a), observe = observer(doubling);
  const domain = (name: string) => p.run("Pipeline.Double", examples({ observe, cases: { domain: name } }));
  await p.edit(a.spec.replace("set[1, 2, 3]", "set[]"));
  assert.match((await domain("Pipeline.doubleInputs")).reason ?? "", /is empty/u);
  await p.edit(a.spec.replace("set[1, 2, 3]", 'set["one"]'));
  assert.equal((await domain("Pipeline.doubleInputs")).verdict, "inconclusive");
  await p.edit(a.spec.replace("type doubleInputs", "type notASet: point Int = 3 end type\n type doubleInputs"));
  assert.equal((await domain("Pipeline.notASet")).verdict, "inconclusive");
  assert.equal((await domain("Pipeline.missing")).verdict, "inconclusive");
  const mismatched = await p.run("Pipeline.Sum", examples({ observe, cases: { domain: "Pipeline.doubleInputs" } }));
  assert.match(mismatched.reason ?? "", /do not match the claim's 2 parameters/u);
  const unadmitted = project(t, { ...scaffoldCli, spec: scaffolds.replace("type cases: point Set(Scaffold)", "type cases: point Set(product kind: String, applicationDomain: Bool end product)")
    .replace("collect set kind in kinds,", 'collect set kind in set["component", "other"],') });
  const q = await unadmitted;
  const result = await q.run("Scaffolds.Directories", examples({ observe: observer(scaffoldArgs), cases: { domain: "Scaffolds.cases" } }));
  assert.deepEqual([result.verdict, result.reason], ["inconclusive", "Named example inputs were not admitted"]);

  await p.edit(a.spec);
  const faulty = cliObserver({ id: "faulty", version: "1", runtime: "node", observe() { throw new Error("observer failed"); } });
  assert.equal((await p.run("Pipeline.Double", examples({ observe: faulty, cases: { domain: "Pipeline.doubleInputs" } }))).verdict, "execution-fault");
  const notAPoint = cliObserver({ id: "text", version: "1", runtime: "node", observe: () => undefined as unknown as Point });
  assert.equal((await p.run("Pipeline.Double", examples({ observe: notAPoint, cases: { domain: "Pipeline.doubleInputs" } }))).verdict, "inconclusive");
  const collide = await p.run("Pipeline.Double", examples({ observe, cases: { domain: "Pipeline.doubleInputs", regressions: [{ name: "2", args: [2n] }] } }));
  assert.equal(collide.verdict, "invalid");
  const sum = await p.run("Pipeline.Sum", examples({ observe: observer((args) => ["sum", String(args[0]), String(args[1])]), cases: { domain: "Pipeline.pairs" } }));
  assert.equal(sum.verdict, "passed");
  assert.equal((sum.detail as { coverage: { enumerated: number } }).coverage.enumerated, 2);
  assert.throws(() => examples({ observe, cases: { domain: "Pipeline.doubleInputs", maxCases: 0 } }), /positive maxCases/u);
});

test("a sampled counterexample reports its seed, path, input, expected and actual values and replays from fresh state", async (t) => {
  const faulty: Layout = { ...a, code: a.code.replace("values[0] + values[0]", "values[0] >= 50n ? values[0] + values[0] + 1n : values[0] + values[0]") };
  const p = await project(t, faulty), seen: string[][] = [];
  const first = await p.run("Pipeline.Double", properties({ observe: observer(doubling, seen), runs: 200, seed: 7 }));
  assert.deepEqual([first.verdict, first.basis], ["refuted", "empirical"]);
  const detail = first.detail as { args: string[]; expected: string; actual: string; seed: number; path: string; shrinks: number; replayed: boolean };
  assert.equal(detail.replayed, true);
  assert.ok(detail.shrinks > 0 && detail.path && detail.seed === 7);
  assert.deepEqual(detail.args, ['["unvibe-point-v1",["int","50"]]']);
  assert.equal(detail.expected, '["unvibe-point-v1",["int","100"]]');
  assert.equal(detail.actual, '["unvibe-point-v1",["int","101"]]');
  const before = seen.length;
  const replay = await p.run("Pipeline.Double", properties({ observe: observer(doubling, seen), seed: detail.seed, path: detail.path }));
  assert.equal(replay.verdict, "refuted");
  assert.deepEqual((replay.detail as typeof detail).args, detail.args);
  assert.ok(seen.length > before);
});

test("sampled generation never passes without a generator, an observation or a working observer", async (t) => {
  const p = await project(t, a), observe = observer(doubling);
  const opaque = await p.run("Pipeline.Opaque", properties({ observe: observer(doubling), runs: 5 }));
  assert.deepEqual([opaque.verdict, opaque.basis], ["inconclusive", "none"]);
  const notAPoint = cliObserver({ id: "text", version: "1", runtime: "node", observe: () => undefined as unknown as Point });
  assert.equal((await p.run("Pipeline.Double", properties({ observe: notAPoint, runs: 5 }))).verdict, "inconclusive");
  const faulty = cliObserver({ id: "faulty", version: "1", runtime: "node", observe() { throw new Error("observer failed"); } });
  assert.equal((await p.run("Pipeline.Double", properties({ observe: faulty, runs: 5 }))).verdict, "execution-fault");
  const wrongSubject = { ...observe, target: "executable" as const };
  assert.equal((await p.run("Pipeline.Double", properties({ observe: wrongSubject, runs: 5 }))).verdict, "inconclusive");
  assert.throws(() => properties({ observe: { ...observe, id: " " } }), /Invalid observer/u);
});

test("the same pipeline runs a second project with a different layout, names and command grammar", async (t) => {
  const q = await project(t, b), seen: string[][] = [], observe = observer(tripling, seen, "triple");
  const named = await q.run("Triples.Triple", examples({ observe, cases: [{ name: "seven", args: [7n] }] }));
  assert.equal(named.verdict, "passed");
  const finite = await q.run("Triples.Triple", examples({ observe, cases: { domain: "Triples.samples" } }));
  assert.deepEqual((finite.detail as { coverage: unknown }).coverage, { kind: "enumerated-domain", declaration: "Triples.samples", enumerated: 3, regressions: 0, cases: 3 });
  assert.deepEqual(seen.slice(1), [["value=0"], ["value=5"], ["value=9"]]);
  assert.equal((await q.run("Triples.Triple", properties({ observe, runs: 20, seed: 3 }))).verdict, "passed");
  const wrong = await project(t, { ...b, code: b.code.replace("* 3n", "* 4n") });
  const refuted = await wrong.run("Triples.Triple", examples({ observe, cases: { domain: "Triples.samples" } }));
  assert.equal(refuted.verdict, "refuted");
  assert.equal((refuted.detail as { case: string }).case, "5");
});

const machine: Layout = { ...a, spec: `import "stdlib/behavior.uv"
  module Echo requires Behavior.ValidLTS end requires
    type Machine: point Behavior.ValidLTS(Quote(Int), Quote(String), Quote(Int), Quote(Int)) = record
      nodes: set[0], initial: set[0], terminal: set[0], labels: set["double"], inputLabels: set["double"],
      edges: set[1, 2, 3].map end record end type
  end module`.replace("set[1, 2, 3].map", `set[
        record source: 0, target: 0, observation: Variant("Visible", record label: "double", input: 1, output: 2 end record) end record,
        record source: 0, target: 0, observation: Variant("Visible", record label: "double", input: 2, output: 4 end record) end record,
        record source: 0, target: 0, observation: Variant("Visible", record label: "double", input: 3, output: 6 end record) end record
      ]`) };

test("model-based traces use the same observer and the same oracle", async (t) => {
  const p = await project(t, machine);
  let resets = 0;
  const cli = observer(doubling);
  const traces = {
    id: "double-traces", version: "1", target: "source" as const, inputs: ["apps/a/tools/*.mjs"],
    adapter: (request: Parameters<typeof cli.observe>[0]) => ({
      reset() { resets++; },
      async execute(_: unknown, { input }: { input: Point }) { return { output: await cli.observe(request, [input]) }; },
    }),
  };
  const passed = await p.run("Echo.Machine", modelBased(traces, { runs: 10, seed: 5, maxSteps: 6 }));
  assert.deepEqual([passed.verdict, passed.basis], ["passed", "empirical"]);
  assert.ok(resets >= 10);
  const broken = await project(t, { ...machine, code: machine.code.replace("values[0] + values[0]", "values[0] + values[0] + 1n") });
  const refuted = await broken.run("Echo.Machine", modelBased(traces, { runs: 10, seed: 5, maxSteps: 6 }));
  assert.equal(refuted.verdict, "refuted");
  assert.ok((refuted.detail as { trace: string[] }).trace.length >= 1);
  assert.equal((await p.run("Echo.Machine", modelBased({ ...traces, target: "pinned" }, { runs: 2 }))).verdict, "inconclusive");
  assert.throws(() => modelBased({ ...traces, id: "" }), /Invalid observer/u);
});
