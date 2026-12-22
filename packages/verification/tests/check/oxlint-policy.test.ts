import assert from "node:assert/strict";
import { chmod, cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { executeVerificationPlan, readVerificationState } from "@archeonis/unvibe-verification";
import { examples } from "@archeonis/unvibe-verification/examples";
import { lintInventory, lintObserver, lintScreen, type LintRequirements } from "@archeonis/unvibe-verification/oxlint-policy";
import { properties } from "@archeonis/unvibe-verification/property";
import { project, type Layout } from "./support/pipeline-project.ts";

// An independently authored plugin: different rule names, a different namespace and its own options. Nothing here comes from HostProject.
// The repository's own Oxlint 1.98.0 is the default, so the adapter tests never skip silently; a missing executable fails them.
const executable = process.env.UNVIBE_TEST_OXLINT ?? fileURLToPath(new URL("../../../../node_modules/.bin/oxlint", import.meta.url));
const skip = false;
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

const screenOf = (extra: Record<string, unknown> = {}) => lintScreen({ ...tool(extra), selection: "Acme.requirements" });
async function outcome(p: Awaited<ReturnType<typeof project>>, claim: string, file: string, verifier: ReturnType<typeof lintScreen> | ReturnType<typeof examples>): Promise<string> {
  const { buildVerificationPlan, refinement, runVerifier, source, specification } = await import("@archeonis/unvibe-verification");
  try {
    const { obligations: [binding] } = await buildVerificationPlan({ projectRoot: p.root, loadBindings: async () => ({
      claim: refinement(specification("../model.uv").claim(claim), source(`../${file}`), { verifiers: { check: verifier } }) }) });
    return (await runVerifier(binding, binding.verifiers[0], { projectRoot: p.root })).verdict;
  } catch { return "plan-refused"; }
}
const fakeTool = async (p: Awaited<ReturnType<typeof project>>, name: string, body: string) => {
  const path = join(p.root, name);
  await writeFile(path, `#!${process.execPath}\nconst args = process.argv.slice(2);\nif (args.includes("--version")) { console.log("Version: 1.98.0"); process.exit(0); }\n${body}\n`);
  await chmod(path, 0o755);
  return path;
};

test("T04-F06: unresolved rules, crashing plugins, bad subjects, tool faults and decoy configuration are never a pass", { skip }, async (t) => {
  const p = await project(t, layout(), { files: { "src/clean.mjs": "export const one = (a) => a;\n", ".oxlintrc.json": "{ not json", "oxlint.config.ts": "throw new Error('decoy');" } });
  assert.equal(await outcome(p, "Acme.Screen", "src/clean.mjs", screenOf()), "passed", "a decoy project configuration is ignored");
  const ghost = await p.run("Acme.Diagnosed", examples({ observe: lintObserver(tool({ requirements: { ...requirements, "ACME-TODO": { rule: "acme/ghost" } } })), cases: { domain: "Acme.fixed" } }));
  assert.notEqual(ghost.verdict, "passed", "a rule that the plugin does not provide");
  const crash = await project(t, { ...layout(), code: plugin().replace("create(context) { return { CallExpression", "create(context) { throw new Error('boom'); return { CallExpression") });
  const crashed = await crash.run("Acme.Diagnosed", recordCases());
  assert.notEqual(crashed.verdict, "passed", "a plugin whose rule throws cannot be read as no diagnostics");
  assert.notEqual(crashed.verdict, "refuted", "and it is a fault, not a mere wrong value");
  assert.notEqual(await outcome(p, "Acme.Screen", "src/missing.mjs", screenOf()), "passed", "nonexistent subject file");
  assert.notEqual(await outcome(p, "Acme.Screen", "src/*.nothing", screenOf()), "passed", "empty subject");
  const exitOne = await fakeTool(p, "exit-one", 'process.stderr.write("boom"); process.exit(1);');
  const malformed = await fakeTool(p, "malformed", 'console.log("not json");');
  const hung = await fakeTool(p, "hung", "setInterval(() => {}, 1000);");
  for (const [name, path, extra] of [["exit 1 with stderr", exitOne, {}], ["malformed output", malformed, {}], ["timeout", hung, { timeoutMs: 500 }]] as const) {
    assert.notEqual(await outcome(p, "Acme.Screen", "src/clean.mjs", screenOf({ executable: path, ...extra })), "passed", name);
  }
  assert.throws(() => screenOf({ timeoutMs: 0 }), /Invalid timeoutMs/u);
  for (const bad of ["/abs/plugin.mjs", "plugins/./x.mjs", "plugins//x.mjs", "plugins/[x]/p.mjs", "plugins/{a,b}/p.mjs", "plugins/a*/p.mjs", "plugins/a\\b.mjs"]) {
    assert.throws(() => lintObserver(tool({ plugins: [bad] })), /Invalid plugin path/u, bad);
  }
  assert.throws(() => lintObserver(tool({ plugins: [pluginPath, pluginPath] })), /Duplicate plugin path/u);
});

test("T04-F07: plugin paths with spaces, hash signs and Unicode are tracked and run", { skip }, async (t) => {
  const odd = "plugins/my plug#ü/index.mjs";
  const p = await project(t, { ...layout(), script: odd });
  const verifier = () => examples({ observe: lintObserver(tool({ plugins: [odd] })), cases: { domain: "Acme.fixed" } });
  assert.equal((await p.run("Acme.Diagnosed", verifier())).verdict, "passed");
  await executeVerificationPlan({ plan: () => p.plan("Acme.Diagnosed", verifier()) });
  const state = async () => (await readVerificationState(await p.plan("Acme.Diagnosed", verifier())))[0].freshness;
  assert.equal(await state(), "current");
  await p.write(odd, `${plugin()}\n// edited`);
  assert.equal(await state(), "stale");
});

test("T04-F08: a transitive plugin file, a policy value and the tool identity make stored results stale", { skip }, async (t) => {
  const helper = "plugins/acme/helper.mjs";
  const code = plugin().replace("export default", 'import { limit } from "./helper.mjs";\nexport default').replace("context.options[0]?.max ?? 3", "context.options[0]?.max ?? limit");
  const p = await project(t, { ...layout(), code }, { files: { [helper]: "export const limit = 3;\n", "src/wide.mjs": "export const w = (a, b, c) => 1;\n" } });
  const observer = () => examples({ observe: lintObserver(tool()), cases: { domain: "Acme.fixed" } });
  await executeVerificationPlan({ plan: () => p.plan("Acme.Diagnosed", observer()) });
  const state = async () => (await readVerificationState(await p.plan("Acme.Diagnosed", observer())))[0].freshness;
  assert.equal(await state(), "current");
  await p.write(helper, "export const limit = 4;\n");
  assert.equal(await state(), "stale", "a file the plugin imports");
  await p.write(helper, "export const limit = 3;\n");
  assert.equal(await state(), "current");
  const screen = () => screenOf();
  const screenState = async () => {
    const { buildVerificationPlan, refinement, source, specification } = await import("@archeonis/unvibe-verification");
    const plan = await buildVerificationPlan({ projectRoot: p.root, loadBindings: async () => ({ claim: refinement(specification("../model.uv").claim("Acme.Screen"), source("../src/wide.mjs"), { verifiers: { check: screen() } }) }) });
    return { plan, freshness: (await readVerificationState(plan))[0].freshness };
  };
  const first = await screenState();
  assert.equal(first.freshness, "not-run");
  await executeVerificationPlan({ plan: async () => (await screenState()).plan });
  assert.equal((await screenState()).freshness, "current");
  await p.edit(spec(3));
  assert.equal((await screenState()).freshness, "stale", "a policy value edited in the specification");
  await p.edit(spec());
  assert.equal((await screenState()).freshness, "current");
  const other = await fakeTool(p, "other-oxlint", "process.exit(0);");
  assert.notDeepEqual(lintObserver(tool()).settings, lintObserver(tool({ executable: other })).settings, "a different tool at load time");
});

test("T04-F02/F03: the identity has no machine-specific path, survives a copy of the tree and covers the package behind a launcher", { skip }, async (t) => {
  const p = await project(t, layout());
  const verifier = () => examples({ observe: lintObserver(tool()), cases: { domain: "Acme.fixed" } });
  await executeVerificationPlan({ plan: () => p.plan("Acme.Diagnosed", verifier()) });
  assert.ok(!JSON.stringify(lintObserver(tool()).settings).includes(p.root), "no project path in the identity");
  assert.ok(!JSON.stringify(lintObserver(tool()).settings).includes(executable), "no executable path in the identity");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const copy = await mkdtemp(join(tmpdir(), "uv-moved-"));
  t.after(() => rm(copy, { recursive: true, force: true }));
  await cp(p.root, copy, { recursive: true });
  const moved = await project(t, layout());
  await rm(moved.root, { recursive: true, force: true });
  await cp(copy, moved.root, { recursive: true });
  const state = (await readVerificationState(await moved.plan("Acme.Diagnosed", verifier())))[0].freshness;
  assert.equal(state, "current", "the stored result stays current at another location");
  // A launcher stub whose implementation lives next to it: editing the sibling changes the identity.
  const pkg = join(p.root, "node_modules/fake-lint");
  await mkdir(join(pkg, "bin"), { recursive: true });
  await writeFile(join(pkg, "package.json"), '{"name":"fake-lint"}');
  await writeFile(join(pkg, "bin/stub"), `#!${process.execPath}\nimport "../impl.mjs";\n`); await chmod(join(pkg, "bin/stub"), 0o755);
  await writeFile(join(pkg, "impl.mjs"), "export const v = 1;\n");
  const settings = () => JSON.stringify(lintObserver(tool({ executable: join(pkg, "bin/stub") })).settings);
  const before = settings();
  await writeFile(join(pkg, "impl.mjs"), "export const v = 2;\n");
  assert.notEqual(settings(), before, "a changed implementation behind the stub");
  const rerun = lintObserver(tool({ executable: join(pkg, "bin/stub") }));
  await writeFile(join(pkg, "impl.mjs"), "export const v = 3;\n");
  assert.notEqual(await outcome(p, "Acme.Diagnosed", "plugins/acme/index.mjs", examples({ observe: rerun, cases: { domain: "Acme.fixed" } })), "passed", "a tool changed after the binding was loaded");
});

test("T04-F01: a requirement without a clean case or without a violating case is refuted", { skip }, async (t) => {
  const covering = (extra = "") => `module Acme
  type requirements: point Set(String) = set["ACME-TODO"] end type
  type Case = product requirement: String, expect: List(Int) end product end type
  type cases: point Set(Case) = set[record requirement: "ACME-TODO", expect: [1] end record${extra}] end type
  type Inventory: point product requirements: Set(String), cleanCovered: Set(String), violatingCovered: Set(String), unmapped: Set(String), missing: Set(String) end product =
    record requirements: set["ACME-TODO"], cleanCovered: set["ACME-TODO"], violatingCovered: set["ACME-TODO"], unmapped: set["acme/max-params"], missing: set[] end record end type
end module`;
  const only = { "ACME-TODO": requirements["ACME-TODO"] };
  const check = (text: string) => project(t, { ...layout(), spec: text }).then((p) => p.run("Acme.Inventory", examples({ cases: [{ name: "inventory", args: [] }],
    observe: lintInventory(tool({ requirements: only, caseSets: ["Acme.cases"] })) })));
  assert.equal((await check(covering(', record requirement: "ACME-TODO", expect: [] end record'))).verdict, "passed");
  const violatingOnly = await check(covering());
  assert.equal(violatingOnly.verdict, "refuted", "no clean case");
  assert.match(JSON.stringify(violatingOnly.detail), /cleanCovered/u);
  assert.equal((await check(covering().replace("expect: [1]", "expect: []"))).verdict, "refuted", "no violating case");
});
