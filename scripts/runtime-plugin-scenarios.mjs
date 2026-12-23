import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

function observation(root,id,pkg,observation,sources,argument,setup) {
  return writeFile(join(root,"spec",`${id}.concrete.json`),JSON.stringify({
    sut:{kind:"observer",package:`@archeonis/unvibe-plugin-${pkg}`,observation,...(setup ? {setup} : {})},
    carrier:argument ? {declaration:`StaticChecks.${argument}`} : {},
    scope:{kind:"each",sources},
  }));
}

const refinement = (id,predicate) => `refinement ${id}
    abstract predicate StaticChecks.${predicate} end abstract
    concrete "./${id}.concrete.json"
  end refinement`;

export async function runExecutionPluginScenario(root, cli) {
  await mkdir(join(root, "spec"));
  await observation(root,"cli","cli","cli.steps","*.mjs","Command");
  await observation(root,"node","node","node.tests","*.mjs","Tests");
  await writeFile(join(root, "subject.mjs"), `import { existsSync, writeFileSync } from "node:fs";
if (process.argv[2] === "stage") writeFileSync("sample", "saved");
if (process.argv[2] === "check") process.stdout.write(existsSync("sample") ? "found" : "missing");`);
  const testFile = join(root,"subject.test.mjs");
  const nodeCase = (code) => writeFile(testFile,`import { test } from "node:test";
import { appendFileSync } from "node:fs";
import assert from "node:assert/strict";
test("other", () => appendFileSync("test.calls","other"));
${code}`);
  await nodeCase('test("selected", () => { appendFileSync("test.calls","selected"); assert.equal(2, 2); });');
  await writeFile(join(root, "spec/static.uv"), `import Cli.*
import NodeTest.*
module StaticChecks
  requires Cli.* NodeTest.* end requires
  type sources: point String = "*.mjs" end type
  type Command: point Cli.Invocation = record file:"subject.mjs", commands:[["stage"],["check"]] end record end type
  type Tests: point NodeTest.Selection = record file:"subject.test.mjs", names:["selected"] end record end type
  type CliStep(step: Cli.Step) = step.status = 0 and (step.index = 1 implies step.stdout = "found") end type
  type TestResult(result: NodeTest.Result) = result.outcome = "passed" end type
  ${refinement("cli","CliStep")}
  ${refinement("node","TestResult")}
end module`);
  const run = (status,...args) => {
    const child = spawnSync(process.execPath, [cli,"verify","--json",...args], { cwd: root, encoding: "utf8", timeout: 30_000 });
    assert.ifError(child.error); assert.equal(child.status, status, child.stdout + child.stderr);
    const report = JSON.parse(child.stdout);
    assert.ok(Array.isArray(report.obligations), child.stdout + child.stderr);
    return Object.fromEntries(report.obligations.map((obligation) => [obligation.key, obligation.checks[0].result]));
  };
  run(0,"--list");
  await assert.rejects(readFile(join(root,"test.calls")),{code:"ENOENT"});
  const good = run(0);
  assert.deepEqual([good["StaticChecks.cli"].verdict, good["StaticChecks.cli"].basis, good["StaticChecks.cli"].detail.checked], ["passed", "empirical", 2]);
  assert.deepEqual([good["StaticChecks.node"].verdict, good["StaticChecks.node"].basis], ["passed", "empirical"]);
  assert.equal(await readFile(join(root,"test.calls"),"utf8"),"selected");
  for (const [body,verdict,reason] of [
    ['test("selected", () => assert.equal(2, 3));',"refuted"],
    ['test.skip("selected", () => {});',"inconclusive",/skipped/u],
    ['', "inconclusive",/missing/u],
    ['test("selected", () => { throw Error("not an assertion"); });',"execution-fault"],
  ]) {
    await nodeCase(body);
    const result = run(1,"--obligation","StaticChecks.node")["StaticChecks.node"];
    assert.equal(result.verdict,verdict);
    if (reason) assert.match(result.reason,reason);
  }
  await writeFile(join(root,"subject.mjs"),'process.stdout.write("missing");');
  assert.equal(run(1,"--obligation","StaticChecks.cli")["StaticChecks.cli"].verdict,"refuted");
}

export async function runEvidencePluginScenario(root, cli) {
  await mkdir(join(root, "spec"));
  await observation(root,"lint","typescript","typescript.ast","subject.ts");
  const config = (setup) => observation(root,"judge","pi-judge","pi.assessment","subject.ts","Rubric",setup);
  await config();
  await writeFile(join(root, "subject.ts"), "export const subject = 1;");
  await writeFile(join(root, "spec/static.uv"), `import Judge.*
import Ast.*
module StaticChecks
  requires Judge.* Ast.* end requires
  type sources: point String = "subject.ts" end type
  type Rubric: point Judge.Rubric = record claim:"Review the subject",criteria:[record id:"export",requirement:"Exports the subject" end record] end record end type
  type NoDebugger(row: Ast.Node) = row.kind != "DebuggerStatement" end type
  type Accepted(result: Judge.Assessment) = result.criteria[0].verdict = "met" end type
  ${refinement("lint","NoDebugger")}
  ${refinement("judge","Accepted")}
end module`);
  const run = (status, ...args) => {
    const child = spawnSync(process.execPath, [cli, "verify", "--json", ...args], { cwd: root, encoding: "utf8", timeout: 30_000 });
    assert.ifError(child.error); assert.equal(child.status, status, child.stdout + child.stderr);
    const report = JSON.parse(child.stdout);
    assert.ok(Array.isArray(report.obligations), child.stdout + child.stderr);
    return Object.fromEntries(report.obligations.map((obligation) => [obligation.key, obligation.checks[0]]));
  };
  const withoutSetup = run(1);
  assert.equal(withoutSetup["StaticChecks.lint"].result.verdict, "passed");
  assert.match(withoutSetup["StaticChecks.judge"].result.reason, /explicitly authorized/u);
  await assert.rejects(readFile(join(root,"judge.calls")),{code:"ENOENT"});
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
  await config("../judge-setup.mjs");
  run(0,"--list");
  await assert.rejects(readFile(join(root,"judge.calls")),{code:"ENOENT"});
  const good = run(0);
  assert.deepEqual([good["StaticChecks.judge"].result.verdict, good["StaticChecks.judge"].result.basis], ["passed", "qualitative"]);
  const spec = join(root, "spec/static.uv");
  const originalRule = await readFile(spec,"utf8");
  const selection = ["subject.ts","judge-setup.mjs","spec/judge.concrete.json"];
  const before = await Promise.all(selection.map((path) => readFile(join(root,path),"utf8")));
  await writeFile(spec, originalRule.replace('result.criteria[0].verdict = "met"','result.criteria[0].verdict = "unmet"'));
  assert.equal(run(0, "--list")["StaticChecks.judge"].freshness, "stale");
  const rejected = run(1, "--obligation", "StaticChecks.judge")["StaticChecks.judge"].result;
  assert.equal(rejected.verdict, "refuted");
  assert.deepEqual(rejected.detail.evidence, good["StaticChecks.judge"].result.detail.evidence);
  assert.match(rejected.detail.evidence[0], /export const subject/u);
  assert.deepEqual(await Promise.all(selection.map((path) => readFile(join(root,path),"utf8"))), before);
  await writeFile(spec, originalRule);
  for (const [mode, verdict] of [["fabricated","invalid"],["insufficient","inconclusive"],["denied","inconclusive"],["fault","execution-fault"]]) {
    await writeFile(join(root,"judge-mode.mjs"), `export default "${mode}";`);
    assert.equal(run(1,"--obligation","StaticChecks.judge")["StaticChecks.judge"].result.verdict, verdict);
  }
  await writeFile(join(root,"judge-mode.mjs"), 'export default "normal";');
  run(0,"--obligation","StaticChecks.judge");
  await writeFile(join(root,"subject.ts"), "export const subject = 1; // changed");
  assert.equal(run(0,"--list")["StaticChecks.judge"].freshness, "stale");
  await writeFile(join(root,"subject.ts"), before[0]);
  const calls = await readFile(join(root,"judge.calls"),"utf8");
  await writeFile(join(root,"subject.ts"), "x".repeat(262145));
  assert.equal(run(1,"--obligation","StaticChecks.judge")["StaticChecks.judge"].result.verdict,"inconclusive");
  assert.equal(await readFile(join(root,"judge.calls"),"utf8"), calls);
  await writeFile(join(root,"subject.ts"), before[0]);
  run(0,"--obligation","StaticChecks.judge");

  await writeFile(join(root, "judge-revision.mjs"), 'export default "fixture-2";');
  assert.equal(run(0, "--list")["StaticChecks.judge"].freshness, "stale");
  await writeFile(join(root, "subject.ts"), "export const subject = 1; debugger;");
  assert.equal(run(1)["StaticChecks.lint"].result.verdict, "refuted");
}
