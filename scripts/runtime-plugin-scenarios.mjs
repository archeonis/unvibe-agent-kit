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

export async function runExecutionBindingScenario(root, cli, resolvePackage = (suffix = "") => "@archeonis/unvibe-verification" + suffix) {
  const put = (file, text) => writeFile(join(root,file),text);
  const api = (suffix = "") => JSON.stringify(resolvePackage(suffix));
  await mkdir(join(root,"spec"));
  await mkdir(join(root,"refinements"));
  await put("spec/execution.uv", `module App
    type Increment(x:Int): point Int = x+1 end type
    type Probe: point product status:Int,message:String end product =
      record status:0,message:"missing" end record end type
    type Session: point product status:Int,message:String,saved:String end product =
      record status:0,message:"found",saved:"saved" end record end type
  end module`);
  await put("increment.mjs","export const inc = (n) => n + 1n;");
  const processSource = `import { existsSync, readFileSync, writeFileSync } from "node:fs";
const mode = readFileSync(new URL("./mode.txt", import.meta.url), "utf8");
if (mode === "hang") await new Promise(resolve => setTimeout(resolve,30000));
if (process.argv[2] === "stage") writeFileSync("sample", mode === "file" ? "wrong" : "saved");
if (process.argv[2] === "check") process.stdout.write(existsSync("sample") && mode !== "output" ? "found" : "missing");
if (mode === "status") process.exitCode = 3;`;
  await put("subject.mjs",processSource);
  await put("mode.txt","normal");
  const nodeCase = (code) => put("subject.test.mjs",`import { test } from "node:test";
import { appendFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createPointOracle } from ${api()};
import { inc } from "./increment.mjs";
const oracle = await createPointOracle({projectRoot:process.cwd(),specification:"spec/execution.uv",declaration:"App.Increment"});
test("other", () => appendFileSync("test.calls","other"));
${code}`);
  const assertion = 'test("selected", () => { appendFileSync("test.calls","selected"); assert.equal(inc(1n),oracle.expected([1n])); });';
  await nodeCase(assertion);
  await put("refinements/execution.refinement.ts",`import { refinement, source, specification } from ${api()};
import { examples, nativeNodeTests } from ${api("/examples")};
import { cliSession } from ${api("/cli-session")};
const app = specification("../spec/execution.uv");
const subject = source("../increment.mjs",{kind:"executable",export:"inc"});
const observe = cliSession({id:"store",version:"1",runtime:"node",steps:[{args:["stage"]},{args:["check"]}],
  result:{record:{status:{exit:1},message:{stdout:1},saved:{file:"sample",as:"text"}}},inputs:["mode.txt"],timeoutMs:1000});
const probe = cliSession({id:"probe",version:"1",runtime:"node",steps:[{args:["check"]}],
  result:{record:{status:{exit:0},message:{stdout:0}}},inputs:["mode.txt"],timeoutMs:1000});
export default {
  probe:refinement(app.claim("App.Probe"),source("../subject.mjs"),
    {verifiers:{examples:examples({observe:probe,cases:[{name:"empty working directory",args:[]}]})}}),
  normal:refinement(app.claim("App.Increment"),subject,{verifiers:{examples:examples([[1n]])}}),
  node:refinement(app.claim("App.Increment"),subject,{verifiers:{examples:nativeNodeTests({file:"subject.test.mjs",tests:["selected"]})}}),
  cli:refinement(app.claim("App.Session"),source("../subject.mjs"),
    {verifiers:{examples:examples({observe,cases:[{name:"store and read",args:[]}]})}}),
};`);
  const run = (status,...args) => {
    const child = spawnSync(process.execPath,[cli,"verify","--json",...args],{cwd:root,encoding:"utf8",timeout:30_000});
    assert.ifError(child.error); assert.equal(child.status,status,child.stdout+child.stderr);
    const report = JSON.parse(child.stdout);
    assert.ok(Array.isArray(report.obligations),child.stdout+child.stderr);
    return Object.fromEntries(report.obligations.map((obligation)=>[obligation.key,obligation.checks[0].result]));
  };
  run(0,"--list");
  await assert.rejects(readFile(join(root,"test.calls")),{code:"ENOENT"});
  const good = run(0);
  for (const key of ["normal","node","cli","probe"]) assert.deepEqual([good[key].verdict,good[key].basis],["passed","empirical"]);
  assert.equal(await readFile(join(root,"test.calls"),"utf8"),"selected");
  await put("increment.mjs","export const inc = (n) => n + 2n;");
  const bad = run(1);
  assert.equal(bad.normal.verdict,"refuted");
  assert.equal(bad.node.verdict,"refuted");
  await put("increment.mjs","export const inc = (n) => n + 1n;");
  for (const [body,verdict,reason] of [
    ['test.skip("selected", () => {});',"inconclusive",/skipped/u],
    ['', "inconclusive",/missing/u],
    ['test("selected", () => {}); test("selected", () => {});',"inconclusive",/exactly once/u],
    ['test("selected", () => { process.exit(1); });',"execution-fault"],
  ]) {
    await nodeCase(body);
    const result = run(1,"--obligation","node").node;
    assert.equal(result.verdict,verdict);
    if (reason) assert.match(result.reason,reason);
  }
  for (const mode of ["output","status","file","hang"]) {
    await put("mode.txt",mode);
    assert.equal(run(1,"--obligation","cli").cli.verdict,mode === "hang" ? "execution-fault" : "refuted");
  }
  await put("spec/retired.uv",`import NodeTest.*
module Retired requires NodeTest.* end requires
  type Claim = Unit end type
  refinement Check abstract truth Retired.Claim end abstract end refinement
end module`);
  let retired = spawnSync(process.execPath,[cli,"verify","--json","--list"],{cwd:root,encoding:"utf8",timeout:30_000});
  assert.equal(retired.status,1,retired.stdout+retired.stderr);
  assert.match(JSON.parse(retired.stdout).reason,/NodeTest/u);
  await put("spec/retired.uv",`module Retired
  type Claim(observation:String) = observation="" end type
  refinement Check abstract predicate Retired.Claim end abstract concrete "../retired.json" end refinement
end module`);
  const binding = {kind:"observer",package:"@archeonis/unvibe-plugin-cli",observation:"cli.steps"};
  await put("retired.json",JSON.stringify({sut:binding,carrier:{},scope:{kind:"each",sources:"subject.mjs"}}));
  retired = spawnSync(process.execPath,[cli,"verify","--json","--list"],{cwd:root,encoding:"utf8",timeout:30_000});
  assert.equal(retired.status,1,retired.stdout+retired.stderr);
  assert.match(JSON.parse(retired.stdout).reason,/Retired observation package.*TypeScript refinement binding/u);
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
