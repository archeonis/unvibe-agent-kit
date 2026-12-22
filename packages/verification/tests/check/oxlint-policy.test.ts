import assert from "node:assert/strict";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { executeVerificationPlan, readVerificationState } from "@archeonis/unvibe-verification";
import { examples } from "@archeonis/unvibe-verification/examples";
import { lintInventory, lintObserver, lintScreen, type LintRequirements } from "@archeonis/unvibe-verification/oxlint-policy";
import { properties } from "@archeonis/unvibe-verification/property";
import { project, type Layout } from "./support/pipeline-project.ts";

// An independently authored plugin: different rule names, a different namespace and its own options. Nothing here comes from HostProject.
const executable = process.env.UNVIBE_TEST_OXLINT;
const skip = executable ? false : "Set UNVIBE_TEST_OXLINT to an Oxlint 1.98.0 executable";
const pluginPath = "plugins/acme/index.mjs";
const plugin = (flaws: { silent?: boolean; noisy?: boolean } = {}) => `export default { meta: { name: "acme" }, rules: {
  "no-todo": { create(context) { return { CallExpression(node) {
    if (${flaws.silent ?? false}) return;
    if (node.callee.type === "Identifier" && (node.callee.name === "todo" || ${flaws.noisy ?? false})) context.report({ node, message: "todo call" });
  } }; } },
  "max-params": { meta: { schema: [{ type: "object", properties: { max: { type: "integer" } }, additionalProperties: false }] },
    create(context) { const max = context.options[0]?.max ?? 3;
      const check = (node) => { if (node.params.length > max) context.report({ node, message: "too many parameters" }); };
      return { FunctionDeclaration: check, ArrowFunctionExpression: check, FunctionExpression: check }; } },
} };`;
const requirements: LintRequirements = {
  "ACME-TODO": { rule: "acme/no-todo" },
  "ACME-PARAMS": { rule: "acme/max-params", options: { max: { $case: "max" } } },
  "ACME-SCREEN-PARAMS": { rule: "acme/max-params", options: { max: { $point: "Acme.maxParams" } } },
};
const spec = (maxParams = 2) => `module Acme
  type requirements: point Set(String) = set["ACME-TODO", "ACME-SCREEN-PARAMS"] end type
  type maxParams: point Int = ${maxParams} end type
  type LintCase = product requirement: String, source: String, max: Int, expect: List(Int) end product end type
  type fixed: point Set(LintCase) = set[
    record requirement: "ACME-TODO", source: "todo();\\nconst a = 1;\\ntodo(1);\\n", max: 0, expect: [1, 3] end record,
    record requirement: "ACME-TODO", source: "const a = 1;\\nlog(a);\\n", max: 0, expect: [] end record,
    record requirement: "ACME-PARAMS", source: "function f(a, b, c) {}\\n", max: 2, expect: [1] end record,
    record requirement: "ACME-PARAMS", source: "function f(a, b, c) {}\\n", max: 3, expect: [] end record] end type
  type Diagnosed(c: LintCase): point List(Int) = c.expect end type
  type Wide(count: Int, flag: Bool): point List(Int) = if flag = true then [2] else [] end type
  type Screen(selected: Set(String)): point Int = 0 end type
  type Inventory: point product requirements: Set(String), unmapped: Set(String), missing: Set(String) end product =
    record requirements: set["ACME-TODO", "ACME-PARAMS", "ACME-SCREEN-PARAMS"], unmapped: set[], missing: set[] end record end type
end module`;
const layout = (flaws?: Parameters<typeof plugin>[0]): Layout => ({ script: pluginPath, code: plugin(flaws), spec: spec() });
const tool = (extra: Record<string, unknown> = {}) => ({ id: "acme", executable: executable!, plugins: [pluginPath], requirements, ...extra });
const recordCases = () => examples({ observe: lintObserver(tool()), cases: { domain: "Acme.fixed" } });

test("an independently authored plugin is checked from the specification and a data mapping alone", { skip }, async (t) => {
  const p = await project(t, layout());
  const result = await p.run("Acme.Diagnosed", recordCases());
  assert.deepEqual([result.verdict, result.basis], ["passed", "empirical"]);
  assert.deepEqual((result.detail as { coverage: unknown }).coverage, { kind: "enumerated-domain", declaration: "Acme.fixed", enumerated: 4, regressions: 0, cases: 4 });
});

test("a missed diagnostic and an unexpected diagnostic on a clean case are both refutations", { skip }, async (t) => {
  const silent = await project(t, layout({ silent: true }));
  const missed = await silent.run("Acme.Diagnosed", recordCases());
  assert.equal(missed.verdict, "refuted");
  assert.match(JSON.stringify(missed.detail), /expected/u);
  const noisy = await project(t, layout({ noisy: true }));
  const spurious = await noisy.run("Acme.Diagnosed", recordCases());
  assert.equal(spurious.verdict, "refuted");
  const wrongLine = await project(t, { ...layout(), spec: spec().replace("expect: [1, 3]", "expect: [1, 2]") });
  assert.equal((await wrongLine.run("Acme.Diagnosed", recordCases())).verdict, "refuted", "a diagnostic on the wrong line");
});

test("generated source from a data template: a sampled claim and an enumerated one give the same judgments", { skip }, async (t) => {
  const p = await project(t, layout());
  const observe = lintObserver(tool({ case: { requirement: "ACME-TODO", source: ["const x = 1;\n", { when: { arg: 1 }, equals: true, then: ["todo(", { arg: 0 }, ");\n"], else: ["f(", { arg: 0 }, ");\n"] }] } }));
  const sampled = await p.run("Acme.Wide", properties({ observe, runs: 6, seed: 3 }));
  assert.equal(sampled.verdict, "passed");
  const broken = await project(t, { ...layout(), spec: spec().replace("then [1] else []", "then [] else [1]").replace("if flag = true then [2] else []", "if flag = true then [] else [1]") });
  assert.equal((await broken.run("Acme.Wide", properties({ observe, runs: 6, seed: 3 }))).verdict, "refuted");
});

test("a source screen takes its requirements and policy values from the specification", { skip }, async (t) => {
  const code = "export const add = (a, b) => a + b;\nexport const sum = (a, b, c) => a + b + c;\n";
  const p = await project(t, layout(), { files: { "src/clean.mjs": "export const one = (a) => a;\n", "src/wide.mjs": code } });
  const plan = (files: string, selection = "Acme.requirements") => lintScreen({ ...tool({ requirements }), selection });
  const run = async (screen: ReturnType<typeof plan>, file: string) => {
    const root = p.root;
    const { buildVerificationPlan, refinement, runVerifier, source, specification } = await import("@archeonis/unvibe-verification");
    const { obligations: [binding] } = await buildVerificationPlan({ projectRoot: root, loadBindings: async () => ({
      claim: refinement(specification("../model.uv").claim("Acme.Screen"), source(`../${file}`), { verifiers: { check: screen } }) }) });
    return runVerifier(binding, binding.verifiers[0], { projectRoot: root });
  };
  assert.equal((await run(plan("clean"), "src/clean.mjs")).verdict, "passed");
  const wide = await run(plan("wide"), "src/wide.mjs");
  assert.equal(wide.verdict, "refuted");
  assert.match(wide.reason ?? "", /src\/wide\.mjs:2 acme\/max-params/u);
  await p.edit(spec(3));
  assert.equal((await run(plan("wide"), "src/wide.mjs")).verdict, "passed", "editing the .uv policy value changes the effective options with no TypeScript edit");
  await p.edit(spec(1));
  assert.equal((await run(plan("wide"), "src/clean.mjs")).verdict, "passed");
  assert.equal((await run(plan("wide"), "src/wide.mjs")).verdict, "refuted");
});

test("unknown requirements, incomplete coverage, inline overrides, missing plugins and tool faults are never a pass", { skip }, async (t) => {
  const files = { "src/clean.mjs": "export const one = (a) => a;\n", "src/override.mjs": "// eslint-disable-next-line\nexport const two = (a, b, c) => 1;\n",
    "src/data.json": "{}\n", "src/broken.mjs": "export const = ;\n" };
  const p = await project(t, layout(), { files });
  const { buildVerificationPlan, refinement, runVerifier, source, specification } = await import("@archeonis/unvibe-verification");
  const run = async (file: string, extra: Record<string, unknown> = {}, selection = "Acme.requirements") => {
    const { obligations: [binding] } = await buildVerificationPlan({ projectRoot: p.root, loadBindings: async () => ({
      claim: refinement(specification("../model.uv").claim("Acme.Screen"), source(`../${file}`), { verifiers: { check: lintScreen({ ...tool(extra), selection }) } }) }) });
    return runVerifier(binding, binding.verifiers[0], { projectRoot: p.root });
  };
  const clean = (await run("src/clean.mjs")).verdict;
  assert.equal(clean, "passed");
  const nonpassing = async (name: string, result: Promise<{ verdict: string }>, verdict = "inconclusive") => assert.equal((await result).verdict, verdict, name);
  await nonpassing("unknown requirement", run("src/clean.mjs", { requirements: { "ACME-TODO": requirements["ACME-TODO"] } }));
  await nonpassing("requirement sharing a rule", run("src/clean.mjs", { requirements: { ...requirements, "ACME-TODO": requirements["ACME-SCREEN-PARAMS"] } }));
  await nonpassing("inline override", run("src/override.mjs"));
  await nonpassing("not a JavaScript file", run("src/data.json"));
  await nonpassing("parse error", run("src/broken.mjs"));
  await nonpassing("selection is not a set of requirements", run("src/clean.mjs", {}, "Acme.maxParams"));
  await nonpassing("missing plugin", run("src/clean.mjs", { plugins: ["plugins/acme/missing.mjs"] }));
  await nonpassing("missing executable", run("src/clean.mjs", { executable: join(p.root, "no-such-oxlint") }));
  const wrongVersion = join(p.root, "wrong-oxlint");
  await writeFile(wrongVersion, `#!${process.execPath}\nconsole.log("Version: 9.9.9");\n`); await chmod(wrongVersion, 0o755);
  await nonpassing("wrong tool version", run("src/clean.mjs", { executable: wrongVersion }));
  assert.throws(() => lintScreen({ ...tool({ executable: "relative/oxlint" }), selection: "Acme.requirements" }), /absolute path/u);
  assert.throws(() => lintScreen({ ...tool({ requirements: { X: { rule: "a/b", options: { $oops: 1 } } } }), selection: "Acme.requirements" }), /unsupported \$ key/u);
  assert.throws(() => lintObserver(tool({ plugins: ["../outside.mjs"] })), /Invalid plugin path/u);
  assert.throws(() => lintObserver(tool({ case: { requirement: "ACME-TODO", source: [{ arg: -1 }] } })), /nonnegative/u);
  void mkdir; void readFile;
});

test("identity: the mapping, the policy value, the plugin source and the rule options make stored results stale", { skip }, async (t) => {
  const p = await project(t, layout());
  const state = async (observe = lintObserver(tool())) => (await readVerificationState(await p.plan("Acme.Diagnosed", examples({ observe, cases: { domain: "Acme.fixed" } }))))[0].freshness;
  assert.equal(await state(), "not-run");
  await executeVerificationPlan({ plan: () => p.plan("Acme.Diagnosed", examples({ observe: lintObserver(tool()), cases: { domain: "Acme.fixed" } })) });
  assert.equal(await state(), "current");
  assert.equal(await state(lintObserver(tool({ requirements: { ...requirements, "ACME-TODO": { rule: "acme/no-todo", options: { extra: 1 } } } }))), "stale", "mapping edited");
  assert.equal(await state(lintObserver(tool({ report: "diagnostics" }))), "stale", "report changed");
  assert.equal(await state(lintObserver(tool({ version: "2" }))), "stale", "version bumped");
  await p.write(pluginPath, `${plugin()}\n// edited`);
  assert.equal(await state(), "stale", "plugin source edited");
});

test("the inventory refutes a rule without a requirement, a requirement without a rule and a mapping that disagrees with the specification", { skip }, async (t) => {
  const inventory = (extra: Record<string, unknown> = {}) => examples({ cases: [{ name: "inventory", args: [] }], observe: lintInventory(tool(extra)) });
  const p = await project(t, layout());
  assert.equal((await p.run("Acme.Inventory", inventory())).verdict, "passed");
  const extraRule = await project(t, { ...layout(), code: plugin().replace('"max-params": {', '"shadow-rule": { create() { return {}; } },\n  "max-params": {') });
  const unmapped = await extraRule.run("Acme.Inventory", inventory());
  assert.equal(unmapped.verdict, "refuted");
  assert.match(JSON.stringify(unmapped.detail), /acme\/shadow-rule/u);
  const ghost = await p.run("Acme.Inventory", inventory({ requirements: { ...requirements, "ACME-GHOST": { rule: "acme/ghost" } } }));
  assert.equal(ghost.verdict, "refuted", "a requirement mapped to a rule the plugin does not provide");
  const { "ACME-PARAMS": _removed, ...fewer } = requirements;
  assert.equal((await p.run("Acme.Inventory", inventory({ requirements: fewer }))).verdict, "refuted", "the mapping lacks a specified requirement");
  const noPlugin = await project(t, layout());
  await noPlugin.write(pluginPath, "export default {};");
  assert.equal((await noPlugin.run("Acme.Inventory", inventory())).verdict, "inconclusive");
  assert.throws(() => lintInventory(tool({ plugins: [] })), /at least one plugin/u);
});

test("listing verification state never launches the tool", { skip }, async (t) => {
  const p = await project(t, layout());
  const marker = join(p.root, "launched.log");
  const fake = join(p.root, "fake-oxlint");
  await writeFile(fake, `#!${process.execPath}\nrequire("node:fs").appendFileSync(${JSON.stringify(marker)}, "x");\nconsole.log("Version: 1.98.0");\n`);
  await chmod(fake, 0o755);
  const observe = lintObserver(tool({ executable: fake }));
  const states = await readVerificationState(await p.plan("Acme.Diagnosed", examples({ observe, cases: { domain: "Acme.fixed" } })));
  assert.equal(states[0].freshness, "not-run");
  assert.equal(await readFile(marker, "utf8").catch(() => "absent"), "absent");
  const screen = lintScreen({ ...tool({ executable: fake }), selection: "Acme.requirements" });
  assert.equal((await readVerificationState(await p.plan("Acme.Diagnosed", screen)))[0].freshness, "not-run");
  assert.equal(await readFile(marker, "utf8").catch(() => "absent"), "absent");
  // A tool that changes after the binding was loaded is never accepted.
  const run = await p.run("Acme.Diagnosed", examples({ observe, cases: { domain: "Acme.fixed" } }));
  assert.notEqual(run.verdict, "passed", "a tool that cannot confirm the effective configuration never passes");
  await writeFile(fake, `#!${process.execPath}\nconsole.log("Version: 1.98.0");\n// changed\n`);
  assert.equal((await p.run("Acme.Diagnosed", examples({ observe, cases: { domain: "Acme.fixed" } }))).verdict, "inconclusive");
});
