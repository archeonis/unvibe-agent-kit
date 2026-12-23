import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export async function runExecutionPluginScenario(root, cli) {
  await mkdir(join(root, "spec"));
  await writeFile(join(root, "unvibe.plugins.json"), '{"plugins":["@archeonis/unvibe-plugin-cli","@archeonis/unvibe-plugin-node"]}');
  await writeFile(join(root, "subject.mjs"), `import { existsSync, writeFileSync } from "node:fs";
if (process.argv[2] === "stage") writeFileSync("sample", "saved");
if (process.argv[2] === "check") process.stdout.write(existsSync("sample") ? "found" : "missing");`);
  await writeFile(join(root, "subject.test.mjs"), 'import { test } from "node:test"; import assert from "node:assert/strict"; test("selected", () => assert.equal(2, 2));');
  await writeFile(join(root, "spec/static.uv"), `import Cli.*
import NodeTest.*
import StaticRules.*
module StaticChecks
  requires Cli.* NodeTest.* StaticRules.* end requires
  type sources: point String = "*.mjs" end type
  type Command: point Cli.Invocation = record file:"subject.mjs", commands:[["stage"],["check"]] end record end type
  type Tests: point NodeTest.Selection = record file:"subject.test.mjs", names:["selected"] end record end type
  type CliStep(step: Cli.Step) = step.status = 0 and (step.index = 1 implies step.stdout = "found") end type
  type TestResult(result: NodeTest.Result) = result.outcome = "passed" end type
  type rules: point Set(StaticRules.Rule) = set[
    record id:"cli", observation:"cli.steps", argument:"StaticChecks.Command", predicate:"StaticChecks.CliStep", mode:"each" end record,
    record id:"node", observation:"node.tests", argument:"StaticChecks.Tests", predicate:"StaticChecks.TestResult", mode:"each" end record
  ] end type
end module`);
  const run = (status) => {
    const child = spawnSync(process.execPath, [cli, "verify", "--json"], { cwd: root, encoding: "utf8", timeout: 30_000 });
    assert.ifError(child.error); assert.equal(child.status, status, child.stdout + child.stderr);
    const report = JSON.parse(child.stdout);
    assert.ok(Array.isArray(report.obligations), child.stdout + child.stderr);
    return Object.fromEntries(report.obligations.map((obligation) => [obligation.key, obligation.checks[0].result]));
  };
  const good = run(0);
  assert.deepEqual([good["static:cli"].verdict, good["static:cli"].basis, good["static:cli"].detail.checked], ["passed", "empirical", 2]);
  assert.deepEqual([good["static:node"].verdict, good["static:node"].basis], ["passed", "empirical"]);
  await writeFile(join(root, "subject.test.mjs"), 'import { test } from "node:test"; import assert from "node:assert/strict"; test("selected", () => assert.equal(2, 3));');
  assert.equal(run(1)["static:node"].verdict, "refuted");
}

export async function runEvidencePluginScenario(root, cli) {
  await mkdir(join(root, "spec"));
  const plugins = ["@archeonis/unvibe-plugin-oxlint", "@archeonis/unvibe-plugin-pi-judge"];
  const config = (setup = {}) => writeFile(join(root, "unvibe.plugins.json"), JSON.stringify({ plugins, setup }));
  await config();
  await writeFile(join(root, "subject.ts"), "export const subject = 1;");
  await writeFile(join(root, "lint.json"), '{"categories":{"correctness":"off"},"rules":{"no-debugger":"error"}}');
  await writeFile(join(root, "spec/static.uv"), `import Judge.*
import Lint.*
import StaticRules.*
module StaticChecks
  requires Judge.* Lint.* StaticRules.* end requires
  type sources: point String = "subject.ts" end type
  type Settings: point Lint.Configuration = record file:"lint.json" end record end type
  type Rubric: point Judge.Rubric = record claim:"Review the subject",criteria:[record id:"export",requirement:"Exports the subject" end record] end record end type
  type NoDebugger(row: Lint.Diagnostic) = row.rule != "no-debugger" end type
  type Accepted(result: Judge.Assessment) = result.criteria[0].verdict = "met" end type
  type rules: point Set(StaticRules.Rule) = set[
    record id:"lint", observation:"oxlint.diagnostics", argument:"StaticChecks.Settings", predicate:"StaticChecks.NoDebugger", mode:"each" end record,
    record id:"judge", observation:"pi.assessment", argument:"StaticChecks.Rubric", predicate:"StaticChecks.Accepted", mode:"each" end record
  ] end type
end module`);
  const run = (status, ...args) => {
    const child = spawnSync(process.execPath, [cli, "verify", "--json", ...args], { cwd: root, encoding: "utf8", timeout: 30_000 });
    assert.ifError(child.error); assert.equal(child.status, status, child.stdout + child.stderr);
    const report = JSON.parse(child.stdout);
    assert.ok(Array.isArray(report.obligations), child.stdout + child.stderr);
    return Object.fromEntries(report.obligations.map((obligation) => [obligation.key, obligation.checks[0]]));
  };
  const withoutSetup = run(1);
  assert.equal(withoutSetup["static:lint"].result.verdict, "passed");
  assert.match(withoutSetup["static:judge"].result.reason, /explicitly authorized/u);
  await writeFile(join(root, "judge-revision.mjs"), 'export default "fixture";');
  await writeFile(join(root, "judge-mode.mjs"), 'export default "normal";');
  await writeFile(join(root, "judge-setup.mjs"), `import revision from "./judge-revision.mjs";
import mode from "./judge-mode.mjs";
import { appendFileSync } from "node:fs";
const endpoint = "https://fixture.invalid/";
const model = { provider:"openai", id:"fixture", api:"openai-responses", baseUrl:endpoint, input:["text"], contextWindow:32000, maxTokens:4000 };
export default {
  model:{ provider:"openai", id:"fixture", endpoint },
  revision,
  authorize:({ materials }) => {
    appendFileSync("judge.calls","x");
    if (mode === "fault") throw new Error("offline fixture");
    return materials.length === 1 && materials[0].id === "subject.ts" && mode !== "denied";
  },
  runtime:{ getPhysicalModel:() => model, async prepareRequest(model, options) {
    return { model, options, provider:{ streamSimple() {} } };
  }},
  sdk:async () => ({
    SessionManager:{ inMemory() {} }, SettingsManager:{ inMemory() {} }, createExtensionRuntime() {},
    async createAgentSession() {
      const agent = {};
      return { session:{
        model, agent, getActiveToolNames:() => [], dispose() {},
        async prompt() { await agent.streamFunction(model, {}); },
        messages:[{ role:"assistant", stopReason:"stop", content:[{ type:"text", text:JSON.stringify({
          status:mode === "insufficient" ? "insufficient" : "accepted", criteria:[{ id:"export", verdict:"met", reason:"An export exists",
            references:[{ material:"subject.ts", quote:mode === "fabricated" ? "this quote does not occur" : "export const subject" }] }]
        }) }] }]
      }};
    }
  })
};`);
  await config({ "@archeonis/unvibe-plugin-pi-judge": "judge-setup.mjs" });
  const good = run(0);
  assert.deepEqual([good["static:judge"].result.verdict, good["static:judge"].result.basis], ["passed", "qualitative"]);
  const spec = join(root, "spec/static.uv");
  const originalRule = await readFile(spec,"utf8");
  const selection = ["subject.ts","judge-setup.mjs","unvibe.plugins.json"];
  const before = await Promise.all(selection.map((path) => readFile(join(root,path),"utf8")));
  await writeFile(spec, originalRule.replace('result.criteria[0].verdict = "met"','result.criteria[0].verdict = "unmet"'));
  assert.equal(run(0, "--list")["static:judge"].freshness, "stale");
  const rejected = run(1, "--obligation", "static:judge")["static:judge"].result;
  assert.equal(rejected.verdict, "refuted");
  assert.deepEqual(rejected.detail.evidence, good["static:judge"].result.detail.evidence);
  assert.match(rejected.detail.evidence[0], /export const subject/u);
  assert.deepEqual(await Promise.all(selection.map((path) => readFile(join(root,path),"utf8"))), before);
  await writeFile(spec, originalRule);
  for (const [mode, verdict] of [["fabricated","invalid"],["insufficient","inconclusive"],["denied","inconclusive"],["fault","execution-fault"]]) {
    await writeFile(join(root,"judge-mode.mjs"), `export default "${mode}";`);
    assert.equal(run(1,"--obligation","static:judge")["static:judge"].result.verdict, verdict);
  }
  await writeFile(join(root,"judge-mode.mjs"), 'export default "normal";');
  run(0,"--obligation","static:judge");
  await writeFile(join(root,"subject.ts"), "export const subject = 1; // changed");
  assert.equal(run(0,"--list")["static:judge"].freshness, "stale");
  await writeFile(join(root,"subject.ts"), before[0]);
  const calls = await readFile(join(root,"judge.calls"),"utf8");
  await writeFile(join(root,"subject.ts"), "x".repeat(262145));
  assert.equal(run(1,"--obligation","static:judge")["static:judge"].result.verdict,"inconclusive");
  assert.equal(await readFile(join(root,"judge.calls"),"utf8"), calls);
  await writeFile(join(root,"subject.ts"), before[0]);
  run(0,"--obligation","static:judge");

  await writeFile(join(root, "judge-revision.mjs"), 'export default "fixture-2";');
  assert.equal(run(0, "--list")["static:judge"].freshness, "stale");
  await writeFile(join(root, "subject.ts"), "export const subject = 1; debugger;");
  assert.equal(run(1)["static:lint"].result.verdict, "refuted");
}
