import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { type Point } from "@archeonis/unvibe-language";
import { assessObligation, executeVerificationPlan, readVerificationState } from "@archeonis/unvibe-verification";
import { cliObserver } from "@archeonis/unvibe-verification/cli-observer";
import { examples } from "@archeonis/unvibe-verification/examples";
import { modelBased, traceObserver } from "@archeonis/unvibe-verification/model";
import { properties } from "@archeonis/unvibe-verification/property";
import { a, doubling, integer, machine, observer, project, scaffoldArgs, scaffoldCli, scaffolds, type Layout } from "./support/pipeline-project.ts";

// ---- Model-based traces share the point observer, and a refutation is corroborated ----

const labelled: Layout = { script: "apps/a/tools/double.mjs", spec: machine.spec.replace('labels: set["double"], inputLabels: set["double"]', 'labels: set["double", "triple"], inputLabels: set["double", "triple"]')
  .replace(/edges: set\[[\s\S]*\]\s*end record end type/u, `edges: set[
        record source: 0, target: 0, observation: Variant("Visible", record label: "double", input: 1, output: 2 end record) end record,
        record source: 0, target: 0, observation: Variant("Visible", record label: "triple", input: 1, output: 3 end record) end record
      ] end record end type`),
  code: `const [operation, value] = process.argv.slice(2); const n = BigInt(value);
console.log(String(operation === 'double' ? n + n : operation === 'triple' ? n + n + n : 0n));` };
const byLabel = (project: (label: string) => string = (label) => label) => cliObserver({ id: "by-label", version: "1", runtime: "node",
  async observe({ run }, [label, input]) { return integer((await run({ args: [project(String(label)), String(input)] })).stdout); } });

test("traces use one point observer per command and a refutation replays from fresh state", async (t) => {
  const p = await project(t, labelled), options = { runs: 20, seed: 5, maxSteps: 6 };
  assert.equal((await p.run("Echo.Machine", modelBased(byLabel(), options))).verdict, "passed");
  // An observer that ignores the label is refuted: the two labels are told apart by the observation.
  const ignoresLabel = await p.run("Echo.Machine", modelBased(byLabel(() => "double"), options));
  assert.equal(ignoresLabel.verdict, "refuted");
  const detail = ignoresLabel.detail as { trace: string[]; seed: number; path: string; replayed: boolean };
  assert.equal(detail.replayed, true);
  assert.match(detail.trace.join("\n"), /triple/u);
  const replay = await p.run("Echo.Machine", modelBased(byLabel(() => "double"), { ...options, seed: detail.seed, path: detail.path, runs: 1 }));
  assert.equal(replay.verdict, "refuted");
  assert.deepEqual((replay.detail as typeof detail).trace, detail.trace);
  // A non-counterexample replay is inconclusive, never a pass.
  const correct = await p.run("Echo.Machine", modelBased(byLabel(), { ...options, seed: detail.seed, path: detail.path, runs: 1 }));
  assert.equal(correct.verdict, "inconclusive");
});

test("trace faults are inconclusive: a throwing observer, a non-point observation and a wrong subject never pass", async (t) => {
  const p = await project(t, labelled), options = { runs: 5, seed: 1, maxSteps: 4 };
  const throwing = cliObserver({ id: "throwing", version: "1", runtime: "node", observe() { throw new Error("observer failed"); } });
  assert.equal((await p.run("Echo.Machine", modelBased(throwing, options))).verdict, "inconclusive");
  const notAPoint = cliObserver({ id: "text", version: "1", runtime: "node", observe: () => undefined as unknown as Point });
  assert.equal((await p.run("Echo.Machine", modelBased(notAPoint, options))).verdict, "inconclusive");
  const pinned = { ...byLabel(), target: "pinned" as const };
  assert.equal((await p.run("Echo.Machine", modelBased(pinned, options))).verdict, "inconclusive");
  assert.throws(() => traceObserver({ ...byLabel(), target: "executable" }), /driver function/u);
});

// ---- Enumeration: kind-specific defects, completeness contracts and bounds ----

const labelSpec = scaffolds.replace(/type Directories[\s\S]*?end type\n/u, `type Label(scaffold: Scaffold): point String =
    scaffold.kind ++ (if scaffold.applicationDomain = true then "+domain" else "") end type\n`)
  .replace("type cases: point Set(Scaffold) =", "type cases: point Restricted(Set(Scaffold), items => cardinality(items) = 8) =");
const label = (flawed: boolean): Layout => ({ script: "tools/scaffold.mjs", spec: labelSpec,
  code: `const [kind, flag] = process.argv.slice(2);
const flawed = ${flawed} && kind === 'connector' && flag === '--application-domain';
console.log(kind + (flag === '--application-domain' ? (flawed ? '+other' : '+domain') : ''));` });
const stringObserver = (seen: string[][] = []) => cliObserver({ id: "label", version: "1", runtime: "node", async observe({ run }, args) {
  seen.push([...scaffoldArgs(args)]);
  return (await run({ args: [...scaffoldArgs(args)] })).stdout.trim();
} });

test("a defect in exactly one of the eight cells is refuted at that cell, and a shrunken domain violates its completeness contract", async (t) => {
  const exact = await project(t, label(false));
  const domain = () => examples({ observe: stringObserver(), cases: { domain: "Scaffolds.cases" } });
  assert.equal((await exact.run("Scaffolds.Label", domain())).verdict, "passed");
  const flawed = await (await project(t, label(true))).run("Scaffolds.Label", domain());
  assert.equal(flawed.verdict, "refuted");
  const detail = flawed.detail as { case: string; expected: string; actual: string };
  assert.match(detail.case, /"connector"/u);
  assert.match(detail.case, /true/u);
  assert.match(detail.expected, /connector\+domain/u);
  assert.match(detail.actual, /connector\+other/u);
  await exact.edit(labelSpec.replace('set["component", "connector", "composite-component", "composite-connector"]', 'set["component", "connector", "composite-component"]'));
  const seen: string[][] = [];
  const shrunk = await exact.run("Scaffolds.Label", examples({ observe: stringObserver(seen), cases: { domain: "Scaffolds.cases" } }));
  assert.equal(shrunk.verdict, "inconclusive");
  assert.match(shrunk.reason ?? "", /satisfies its contract/u);
  assert.equal(seen.length, 0);
});

test("an evaluator-bounded domain is rejected without running the observer", async (t) => {
  const huge = `module Big
    type digits: point Set(Int) = set[0, 1, 2, 3, 4, 5, 6, 7, 8, 9] end type
    type huge: point Set(List(Int)) = collect set a in digits, b in digits, c in digits, d in digits, e in digits, f in digits yield [a, b, c, d, e, f] end collect end type
    type Length(xs: List(Int)): point Int = cardinality(xs) end type
  end module`;
  const p = await project(t, { ...a, spec: huge }), seen: string[][] = [];
  const started = Date.now();
  const result = await p.run("Big.Length", examples({ observe: observer((args) => ["double", String(args.length)], seen), cases: { domain: "Big.huge" } }));
  assert.equal(result.verdict, "inconclusive");
  assert.equal(seen.length, 0);
  assert.ok(Date.now() - started < 60_000);
  assert.throws(() => examples({ observe: observer(doubling), cases: { domain: "Big.huge", maxCases: 100_001 } }), /at most 100000/u);
});

// ---- Executable subjects: the same classification under every mode ----

const exports = (name: string) => `export const ${name} = `;
const executables: Layout = { script: "lib/impl.mjs", spec: a.spec,
  code: `${exports("good")}(n) => n + n;
${exports("wrong")}(n) => n + n + 1n;
${exports("throws")}() => { throw new Error('nope'); };
${exports("slow")}async (n) => n + n;
${exports("goodNum")}(n) => n + n;
${exports("wrongNum")}(n) => n + n + 1;
${exports("throwsNum")}() => { throw new Error('nope'); };
${exports("slowNum")}async (n) => n + n;` };

test("an executable export is classified identically by short-form, named, enumerated and sampled cases", async (t) => {
  const p = await project(t, executables);
  const expected = { good: "passed", wrong: "refuted", throws: "refuted", slow: "passed" } as const;
  for (const numbers of [false, true]) {
    for (const [kind, verdict] of Object.entries(expected)) {
      const name = numbers ? `${kind}Num` : kind;
      const modes = {
        "short-form": examples([[1n], [2n]], { numbers }),
        named: examples({ cases: [{ name: "one", args: [1n] }, { name: "two", args: [2n] }], numbers }),
        enumerated: examples({ cases: { domain: "Pipeline.doubleInputs" }, numbers }),
        sampled: properties({ runs: 10, seed: 2, numbers }),
      };
      for (const [mode, verifier] of Object.entries(modes)) {
        const result = await p.run("Pipeline.Double", verifier, name);
        assert.equal(result.verdict, verdict, `${mode} ${name}: ${result.verdict} ${result.reason ?? ""}`);
        assert.equal(result.basis, verdict === "passed" || verdict === "refuted" ? "empirical" : "none");
      }
    }
  }
});

// ---- Evidence identity: stale when anything the case selection or observation depends on changes ----

test("stored evidence goes stale when the domain, its settings, the observer or a tracked input changes", async (t) => {
  const p = await project(t, { ...a, spec: a.spec.replace("type Opaque", "type moreInputs: point Set(Int) = set[1, 2, 3, 4] end type\n    type Opaque") },
    { files: { "apps/a/tools/helper.txt": "one" } });
  const spec = (await readFile(`${p.root}/model.uv`, "utf8"));
  // The two projections differ in their source text, which is what the identity records.
  const plain = async ({ run }: { run: (invocation: { args: string[] }) => Promise<{ stdout: string }> }, args: readonly Point[]) =>
    integer((await run({ args: ["double", String(args[0])] })).stdout);
  const altered = async ({ run }: { run: (invocation: { args: string[] }) => Promise<{ stdout: string }> }, args: readonly Point[]) =>
    integer((await run({ args: ["double", String(args[0])] })).stdout) + 0n;
  const variants = (over: { version?: string; settings?: number; tracked?: boolean; projection?: boolean } = {}) => cliObserver({ id: "stale", version: over.version ?? "1", runtime: "node",
    settings: over.settings, inputs: over.tracked === false ? [] : ["apps/a/tools/helper.txt"], observe: over.projection ? altered : plain });
  const verifier = (extra: { domain?: string; maxCases?: number; regression?: bigint; observer?: ReturnType<typeof variants> } = {}) => examples({
    observe: extra.observer ?? variants(), cases: { domain: extra.domain ?? "Pipeline.doubleInputs", maxCases: extra.maxCases ?? 50,
      regressions: [{ name: "regression", args: [extra.regression ?? 10n] }] } });
  const freshness = async (v: ReturnType<typeof verifier>) => (await readVerificationState(await p.plan("Pipeline.Double", v)))[0].freshness;
  await executeVerificationPlan({ plan: () => p.plan("Pipeline.Double", verifier()) });
  assert.equal(await freshness(verifier()), "current");
  const changed: [string, ReturnType<typeof verifier>][] = [
    ["domain name", verifier({ domain: "Pipeline.moreInputs" })],
    ["maxCases", verifier({ maxCases: 51 })],
    ["regression", verifier({ regression: 11n })],
    ["observer version", verifier({ observer: variants({ version: "2" }) })],
    ["observer settings", verifier({ observer: variants({ settings: 1 }) })],
    ["observer projection text", verifier({ observer: variants({ projection: true }) })],
    ["tracked inputs", verifier({ observer: variants({ tracked: false }) })],
  ];
  for (const [name, v] of changed) assert.equal(await freshness(v), "stale", name);
  await p.edit(spec.replace("set[1, 2, 3]", "set[1, 2, 3, 5]"));
  assert.equal(await freshness(verifier()), "stale", "domain element edited in the specification");
  await p.edit(spec);
  assert.equal(await freshness(verifier()), "current");
  await p.write("apps/a/tools/helper.txt", "two");
  assert.equal(await freshness(verifier()), "stale", "tracked observer input edited");
  await p.write("apps/a/tools/helper.txt", "one");
  await p.write("apps/a/tools/double.mjs", `${a.code}\n// changed\n`);
  assert.equal(await freshness(verifier()), "stale", "tracked subject edited");
});

// ---- Basis, parameterless claims, unavailable subjects and unadmitted cases ----

test("enumerated and sampled evidence stays empirical and never satisfies an exhaustive requirement", async (t) => {
  const p = await project(t, { ...a, spec: a.spec.replace("type Opaque", "type Constant: point Int = 4 end type\n    type Opaque") });
  p.require("exhaustive");
  const observe = observer(doubling);
  for (const verifier of [examples({ observe, cases: { domain: "Pipeline.doubleInputs" } }), properties({ observe, runs: 10, seed: 1 })]) {
    const { obligations: [binding] } = await p.plan("Pipeline.Double", verifier);
    const result = await (await import("@archeonis/unvibe-verification")).runVerifier(binding, binding.verifiers[0], { projectRoot: p.root });
    assert.deepEqual([result.verdict, result.basis], ["passed", "empirical"]);
    assert.equal(assessObligation(binding, new Map([[binding.verifiers[0].id, result]])), "open");
  }
  const parameterless = await p.run("Pipeline.Constant", examples({ observe, cases: { domain: "Pipeline.doubleInputs" } }));
  assert.equal(parameterless.verdict, "inconclusive");
  assert.match(parameterless.reason ?? "", /needs a claim with an explicit point contract and parameters/u);
});

test("an unavailable subject, a mismatched subject kind and an unadmitted element never reach the observer or pass", async (t) => {
  const spec = scaffolds.replace("type cases: point Set(Scaffold)", "type cases: point Set(product kind: String, applicationDomain: Bool end product)")
    .replace('collect set kind in kinds,', 'collect set kind in set["component", "other", "composite-connector"],');
  const p = await project(t, { ...scaffoldCli, spec }), seen: string[][] = [];
  const unadmitted = await p.run("Scaffolds.Directories", examples({ observe: observer(scaffoldArgs, seen), cases: { domain: "Scaffolds.cases" } }));
  assert.deepEqual([unadmitted.verdict, unadmitted.reason], ["inconclusive", "Named example inputs were not admitted"]);
  assert.equal(seen.length, 0, "validation precedes the first observation");
  const wrongKind = { ...observer(scaffoldArgs), target: "executable" as const };
  assert.equal((await p.run("Scaffolds.Directories", examples({ observe: wrongKind, cases: { domain: "Scaffolds.cases" } }))).verdict, "inconclusive");
  const missing = await project(t, { ...scaffoldCli, script: "tools/scaffold.mjs" });
  const { rm } = await import("node:fs/promises");
  await rm(`${missing.root}/tools/scaffold.mjs`);
  const absent = await missing.run("Scaffolds.Directories", examples({ observe: observer(scaffoldArgs, seen), cases: { domain: "Scaffolds.cases" } }));
  assert.equal(absent.verdict, "inconclusive");
  assert.equal(seen.length, 0);
});

// ---- A second, differently organized project ----

const calc: Layout = { script: "services/calc/bin/plus.mjs", spec: `import "./domains.uv"
  module Calc
    requires Domains.pairs end requires
    type Plus(a: Int, b: Int): point Int = a + b end type
    provides Plus end provides
  end module`,
  code: `const [operation, left, right] = process.argv.slice(2); const a = BigInt(left), b = BigInt(right);
console.log(String(operation === 'plus' ? (a >= 40n ? a + b + 1n : a + b) : operation === 'double' ? a + a : 0n));` };
const domains = `module Domains
  type pairs: point Set(List(Int)) = set[[1, 2], [3, 4], [10, 20]] end type
  provides pairs end provides
end module`;
const plus = () => cliObserver({ id: "plus", version: "1", runtime: "node", async observe({ run }, [left, right]) {
  return integer((await run({ args: ["plus", String(left), String(right)] })).stdout);
} });

test("a second project with specifications in another directory, an imported domain and two parameters uses the same pipeline", async (t) => {
  const p = await project(t, calc, { specPath: "specs/calc/calc.uv", files: { "specs/calc/domains.uv": domains } });
  const finite = await p.run("Calc.Plus", examples({ observe: plus(), cases: { domain: "Domains.pairs" } }));
  assert.deepEqual([finite.verdict, (finite.detail as { coverage: { enumerated: number } }).coverage.enumerated], ["passed", 3]);
  const sampled = await p.run("Calc.Plus", properties({ observe: plus(), runs: 200, seed: 9 }));
  assert.equal(sampled.verdict, "refuted");
  const detail = sampled.detail as { args: string[]; seed: number; path: string; replayed: boolean; expected: string; actual: string };
  assert.equal(detail.replayed, true);
  assert.equal(detail.args.length, 2);
  assert.notEqual(detail.expected, detail.actual);
  const replay = await p.run("Calc.Plus", properties({ observe: plus(), seed: detail.seed, path: detail.path }));
  assert.deepEqual((replay.detail as typeof detail).args, detail.args);
  const traced = await project(t, { ...calc, script: "services/calc/bin/plus.mjs", code: labelled.code, spec: labelled.spec.replace('import "stdlib/behavior.uv"', 'import "../../stdlib/behavior.uv"') },
    { specPath: "specs/calc/machine.uv" });
  assert.equal((await traced.run("Echo.Machine", modelBased(byLabel(), { runs: 10, seed: 3, maxSteps: 5 }))).verdict, "passed");
  const broken = await project(t, { ...calc, code: labelled.code.replace("n + n + n", "n + n"), spec: labelled.spec.replace('import "stdlib/behavior.uv"', 'import "../../stdlib/behavior.uv"') },
    { specPath: "specs/calc/machine.uv" });
  assert.equal((await broken.run("Echo.Machine", modelBased(byLabel(), { runs: 10, seed: 3, maxSteps: 5 }))).verdict, "refuted");
});

// ---- The public types named in the documentation are exported ----

test("PointObserver, ModelObserver and traceObserver are part of the public declarations", async () => {
  const declaration = (name: string) => readFile(new URL(`../../dist/${name}.d.ts`, import.meta.url), "utf8");
  assert.match(await declaration("index"), /PointObserver/u);
  assert.match(await declaration("examples"), /PointObserver/u);
  assert.match(await declaration("model"), /ModelObserver/u);
  assert.match(await declaration("model"), /traceObserver/u);
});
