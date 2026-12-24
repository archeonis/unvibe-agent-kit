import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, symlinkSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { readVerificationState } from "@archeonis/unvibe-verification";
import { cliSession, type CliSessionOptions } from "@archeonis/unvibe-verification/cli-session";
import { examples } from "@archeonis/unvibe-verification/examples";
import { project, type Layout } from "./support/pipeline-project.ts";

const probe: Layout = { script: "tools/probe.mjs", spec: `module Probe
  type words: point Set(String) = set["a"] end type
  type Word(word: String): point String = word end type
  type Number(word: String): point Int = 7 end type
  type Flag(word: String): point Bool = true end type
  type Names(word: String): point Set(String) = set["a", "../unitX"] end type
  type Trace(word: String): point List(String) = ["one", "two"] end type
end module`,
  code: `import fs from 'node:fs';
import { spawn } from 'node:child_process';
const [action, arg, other] = process.argv.slice(2);
if (action === 'escape') { fs.symlinkSync(arg, 'out.json'); fs.symlinkSync(other, 'd'); fs.writeFileSync('list.json', '["d"]'); }
else if (action === 'enter') fs.symlinkSync(arg, 'inside');
else if (action === 'grandchild') (spawn('sh', ['-c', '(sleep 1.5; echo late > "$0") &', arg], { stdio: 'ignore' }), console.log('a'));
else if (action === 'sleep') await new Promise((done) => setTimeout(done, Number(arg)));
else if (action === 'write') { fs.mkdirSync('unit'); fs.writeFileSync('unit/a', ''); fs.writeFileSync('unitX', ''); }
else if (action === 'print') console.log(arg);
else if (action === 'pwd') console.log(process.cwd().split('/').pop());`,
};
const base = (extra: Partial<CliSessionOptions>): CliSessionOptions => ({ id: "t", version: "1", runtime: "node", steps: [{ args: ["print", "a"] }], result: { stdout: 0 }, ...extra });
const verify = (options: CliSessionOptions, claim = "Probe.Word") => examples({ observe: cliSession(options), cases: { domain: "Probe.words" } });
const outside = async (t: TestContext, files: Record<string, string>) => {
  const dir = await mkdtemp(join(tmpdir(), "uv-outside-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) await writeFile(join(dir, name), text);
  return dir;
};
const nonpassing = (result: { verdict: string }) => assert.notEqual(result.verdict, "passed");

test("T03-F01: project paths read by selectors or copied are tracked inputs", async (t) => {
  const p = await project(t, probe, { files: { "config/app.json": '{"scripts":{"a":"1"}}', "data/seed.txt": "seed" } });
  const options = base({ fixture: [{ copy: "seed.txt", project: "data/seed.txt" }], result: { json: { file: "config/app.json", path: ["scripts", "a"], from: "project", as: "value" } } });
  const state = async () => (await readVerificationState(await p.plan("Probe.Word", verify(options))))[0].freshness;
  await p.run("Probe.Word", verify(options));
  const run = async () => { const { executeVerificationPlan } = await import("@archeonis/unvibe-verification"); await executeVerificationPlan({ plan: () => p.plan("Probe.Word", verify(options)) }); };
  await run();
  assert.equal(await state(), "current");
  await p.write("config/app.json", '{"scripts":{"a":"2"}}'); assert.equal(await state(), "stale", "selector source edited");
  await p.write("config/app.json", '{"scripts":{"a":"1"}}'); assert.equal(await state(), "current");
  await p.write("data/seed.txt", "changed"); assert.equal(await state(), "stale", "copy source edited");
  await p.write("data/seed.txt", "seed"); assert.equal(await state(), "current");
});

test("T03-F02/F03/F09: workspace symlinks, absent handling and traversal are never followed or silently absorbed", async (t) => {
  const p = await project(t, probe);
  const dir = await outside(t, { "secret.json": '{"version":"SECRET"}', "data.json": '{"v":"SECRET"}' });
  const secret = join(dir, "secret.json");
  const escaped = (result: unknown) => assert.ok(!JSON.stringify(result).includes("SECRET"), "outside content leaked into the report");
  const escape = { args: ["escape", secret, dir] };
  for (const [name, result] of Object.entries({
    json: { json: { file: "out.json", path: ["version"] } },
    file: { file: "out.json", as: "text" },
    each: { each: { list: { file: "list.json", path: [], as: "strings" }, file: "data.json", path: ["v"] } },
  })) {
    const outcome = await p.run("Probe.Word", verify(base({ steps: [escape], result: result as CliSessionOptions["result"] })));
    nonpassing(outcome); escaped(outcome);
    assert.notEqual(outcome.verdict, "refuted", `${name}: an escape is not a mere wrong value`);
  }
  const enter = await p.run("Probe.Word", verify(base({ steps: [{ args: ["enter", dir] }, { args: ["pwd"], cwd: "inside" }], result: { stdout: 1 } })));
  nonpassing(enter);
  // Only a missing file counts as absent; every other problem is an observation error even when `absent` is set.
  const traversal = await p.run("Probe.Flag", verify(base({ fixture: [{ json: "list.json", value: ["../x"] }],
    result: { each: { list: { file: "list.json", path: [], as: "strings" }, file: "a.json", path: ["v"], absent: false } } })));
  nonpassing(traversal);
  assert.equal((await p.run("Probe.Flag", verify(base({ result: { json: { file: "missing.json", path: ["v"], absent: true } } })))).verdict, "passed", "a missing file is absent");
  const corrupt = await p.run("Probe.Flag", verify(base({ fixture: [{ file: "bad.json", text: "{" }], result: { json: { file: "bad.json", path: ["v"], absent: true } } })));
  assert.equal(corrupt.verdict, "inconclusive");
  for (const result of [{ json: { file: "../x.json", path: [], from: "project" as const } }, { json: { file: "a/./b.json", path: [] } }, { file: "/etc/passwd", as: "text" as const }, { tree: { under: ".." } }]) {
    assert.throws(() => cliSession(base({ result: result as CliSessionOptions["result"] })), /Invalid fixture path/u);
  }
  assert.throws(() => cliSession(base({ steps: [{ args: ["x"], cwd: "../x" }] })), /Invalid fixture path/u);
  assert.throws(() => cliSession(base({ steps: [{ args: [{ workspace: "../x" }] }] })), /Invalid fixture path/u);
  assert.throws(() => cliSession(base({ fixture: [{ copy: "../x", project: "a" }] })), /Invalid fixture path/u);
  assert.throws(() => cliSession(base({ fixture: [{ copy: "x", project: "../a" }] })), /Invalid fixture path/u);
  assert.throws(() => cliSession(base({ result: { each: { list: { file: "l.json", path: [], from: "project" }, file: "x", path: [] } } })), /must read the workspace/u);
  assert.throws(() => cliSession(base({ fixture: [{ link: "x", project: "a" } as never] })), /exactly the keys/u);
});

test("T03-F04/F09: copies stay inside the project and inside the byte limit", async (t) => {
  const p = await project(t, probe, { files: { "big.txt": "x".repeat(5000) } });
  const dir = await outside(t, { "o.txt": "SECRET" });
  symlinkSync(join(dir, "o.txt"), join(p.root, "link.txt"));
  const copy = (project: string, extra: Partial<CliSessionOptions> = {}) => verify(base({ fixture: [{ copy: "c.txt", project }], ...extra }));
  assert.equal((await p.run("Probe.Word", copy("big.txt"))).verdict, "passed");
  assert.equal((await p.run("Probe.Word", copy("big.txt", { maxTreeBytes: 1000 }))).verdict, "execution-fault");
  const several = verify(base({ maxTreeEntries: 2, fixture: [{ copy: "a/one.txt", project: "big.txt" }, { copy: "a/two.txt", project: "big.txt" }], result: { exit: 0 } }));
  assert.equal((await p.run("Probe.Flag", several)).verdict, "execution-fault", "copied entries count toward the entry limit even with an exit-only selector");
  assert.equal((await p.run("Probe.Word", verify(base({ maxTreeEntries: 3, fixture: [{ copy: "a/one.txt", project: "big.txt" }, { copy: "a/two.txt", project: "big.txt" }] })))).verdict, "passed");
  nonpassing(await p.run("Probe.Word", copy("link.txt")));
  nonpassing(await p.run("Probe.Word", copy("missing.txt")));
  nonpassing(await p.run("Probe.Word", verify(base({ fixture: [{ copy: "c.txt", project: "link.txt" }], result: { file: "c.txt", as: "text" } }))));
  nonpassing(await p.run("Probe.Word", verify(base({ result: { json: { file: "link.txt", path: [], from: "project" } } }))));
});

test("T03-F05: the time limit covers the whole session and descendants do not outlive it", async (t) => {
  const p = await project(t, probe);
  const slow = await p.run("Probe.Word", verify(base({ timeoutMs: 3000, steps: [{ args: ["sleep", "1600"] }, { args: ["sleep", "1600"] }] })));
  assert.equal(slow.verdict, "execution-fault");
  const fast = await p.run("Probe.Word", verify(base({ timeoutMs: 3000, steps: [{ args: ["sleep", "100"] }, { args: ["print", "a"] }], result: { stdout: 1 } })));
  assert.equal(fast.verdict, "passed");
  const late = join(p.root, "late.txt");
  const grand = await p.run("Probe.Word", verify(base({ steps: [{ args: ["grandchild", late] }], result: { stdout: 0 } })));
  assert.equal(grand.verdict, "passed");
  await new Promise((done) => setTimeout(done, 2200));
  // Process-group signalling is a platform capability; some sandboxes virtualize process ids and cannot signal a group.
  const groups = await new Promise<boolean>((done) => {
    const sleeper = spawn("sleep", ["5"], { detached: true, stdio: "ignore" });
    setTimeout(() => { try { process.kill(-sleeper.pid!, "SIGKILL"); done(true); } catch { try { sleeper.kill(); } catch { /* gone */ } done(false); } }, 100);
  });
  if (groups && process.platform !== "win32") assert.equal(existsSync(late), false, "a descendant survived the session");
});

test("T03-F06/F09: selector semantics are pinned", async (t) => {
  const p = await project(t, probe);
  const tree = await p.run("Probe.Names", verify(base({ steps: [{ args: ["write"] }], result: { tree: { under: "unit" } } })));
  assert.equal(tree.verdict, "passed", "entries outside `under` appear as ../name, so a stray sibling is visible");
  assert.equal((await p.run("Probe.Word", verify(base({ steps: [{ args: ["print", " a "] }], result: { stdout: 0 } })))).verdict, "passed", "stdout is trimmed");
  assert.equal((await p.run("Probe.Names", verify(base({ steps: [{ args: ["print", "a\n../unitX"] }], result: { stdout: 0, capture: "(\\S+)" } })))).verdict, "passed", "capture");
  nonpassing(await p.run("Probe.Word", verify(base({ steps: [{ args: ["print", { spread: { arg: 0 } }] }], result: { stdout: 0 } }))));
  assert.equal((await p.run("Probe.Word", verify(base({ steps: [{ args: ["print", { arg: 0 }] }], result: { stdout: 0 } })))).verdict, "passed", "arg");
  assert.equal((await p.run("Probe.Word", verify(base({ fixture: [{ dir: "sub" }], steps: [{ args: ["pwd"], cwd: "sub" }], result: { stdout: 0 } })))).verdict, "refuted", "cwd is the subdirectory, not the word");
  assert.equal((await p.run("Probe.Flag", verify(base({ steps: [{ args: ["write"] }], result: { unchanged: { under: "unit" } } })))).verdict, "refuted", "unchanged under a created directory");
  assert.equal((await p.run("Probe.Flag", verify(base({ steps: [{ args: ["write"] }], result: { file: "unitX", as: "exists" } })))).verdict, "passed");
  assert.equal((await p.run("Probe.Number", verify(base({ steps: [{ args: ["print", "7"] }], result: { stdout: 0, as: "int" } })))).verdict, "passed");
  assert.equal((await p.run("Probe.Word", verify(base({ steps: [{ args: ["print", { workspace: "w" }] }], result: { stdout: 0 } })))).verdict, "refuted", "workspace argument is an absolute path inside the workspace");
  const direct = join(p.root, "tools/direct.sh");
  await writeFile(direct, "#!/bin/sh\necho a\n"); await chmod(direct, 0o755);
  const exec = examples({ observe: cliSession({ ...base({}), runtime: "direct", steps: [{ args: [] }], result: { stdout: 0 } }), cases: { domain: "Probe.words" } });
  const { source, refinement, specification, buildVerificationPlan, runVerifier } = await import("@archeonis/unvibe-verification");
  const { obligations: [binding] } = await buildVerificationPlan({ projectRoot: p.root, loadBindings: async () => ({
    claim: refinement(specification("../model.uv").claim("Probe.Word"), source("../tools/direct.sh"), { verifiers: { check: exec } }) }) });
  assert.equal((await runVerifier(binding, binding.verifiers[0], { projectRoot: p.root })).verdict, "passed", "direct runtime");
  void mkdir; void readFile;
});
