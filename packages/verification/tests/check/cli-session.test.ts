import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { executeVerificationPlan, readVerificationState } from "@archeonis/unvibe-verification";
import { cliSession, type CliSessionOptions } from "@archeonis/unvibe-verification/cli-session";
import { examples } from "@archeonis/unvibe-verification/examples";
import { project, type Layout } from "./support/pipeline-project.ts";

// ---- Application one: a scaffolder with a different command grammar and layout than the second application ----

const ledgerSpec = `module Scaffolder
  type kinds: point Set(String) = set["lib", "app"] end type
  type Request = product kind: Restricted(String, kind => kind in kinds), flag: Bool end product end type
  type requests: point Set(Request) = collect set kind in kinds, flag in set[false, true]
    yield record kind: kind, flag: flag end record end collect end type
  type Created(request: Request): point product status: Int, paths: Set(String), version: String, kind: String end product =
    record status: 0, paths: set["index.txt", "package.json"] union (if request.flag = true then set["extra.txt"] else set[]),
      version: "0.1.0", kind: request.kind end record end type
  type Rejected(request: Request): point product status: Int, unchanged: Bool, paths: Set(String) end product =
    record status: 1, unchanged: true, paths: set["keep.txt"] end record end type
  type Registered: point product status: Int, workspaces: List(String), kinds: List(String) end product =
    record status: 0, workspaces: ["units/a", "units/b"], kinds: ["unit", "unit"] end record end type
  type Wiring: point String = "node tools/ledger.mjs scaffold" end type
end module`;
const ledgerCode = (flaws: { version?: string; mutateOnReject?: boolean; hang?: boolean; crash?: boolean; flood?: boolean; many?: boolean } = {}) => `
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
appendFileSync(process.env.LEDGER_LOG ?? '${"${PROJECT}"}/launched.log', process.cwd() + '\\n');
const [command, ...rest] = process.argv.slice(2);
if (${flaws.hang ?? false}) setInterval(() => {}, 1000);
else if (${flaws.crash ?? false}) process.kill(process.pid, 'SIGKILL');
else if (${flaws.flood ?? false}) process.stdout.write('x'.repeat(5000));
else if (command === 'scaffold') {
  const [kind, destination, ...flags] = rest;
  if (existsSync(destination)) {
    if (${flaws.mutateOnReject ?? false}) writeFileSync(destination + '/keep.txt', 'changed');
    process.stderr.write('exists'); process.exit(1);
  }
  mkdirSync(destination);
  if (${flaws.many ?? false}) for (let i = 0; i < 20; i++) writeFileSync(destination + '/f' + i, '');
  writeFileSync(destination + '/index.txt', kind);
  writeFileSync(destination + '/package.json', JSON.stringify({ name: basename(destination), version: '${flaws.version ?? "0.1.0"}', kind }));
  if (flags.includes('--extra')) writeFileSync(destination + '/extra.txt', '');
} else if (command === 'register') {
  const [name] = rest;
  const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
  if (manifest.workspaces.includes('units/' + name)) process.exit(1);
  mkdirSync('units/' + name, { recursive: true });
  writeFileSync('units/' + name + '/package.json', JSON.stringify({ name, kind: 'unit' }));
  manifest.workspaces.push('units/' + name);
  writeFileSync('package.json', JSON.stringify(manifest));
} else process.exit(2);`;
const ledger = (flaws: Parameters<typeof ledgerCode>[0] = {}): Layout => ({ script: "tools/ledger.mjs", spec: ledgerSpec, code: ledgerCode(flaws) });
const withLog = async (p: Awaited<ReturnType<typeof project>>) => p.write("tools/ledger.mjs", (await readFile(`${p.root}/tools/ledger.mjs`, "utf8")).replaceAll("${PROJECT}", p.root));

const scaffoldSteps = [{ args: ["scaffold", { field: [0, "kind"] }, "out", { flag: "--extra", when: { field: [0, "flag"] }, equals: true }] }] as const;
const created = (): CliSessionOptions => ({ id: "ledger-created", version: "1", runtime: "node", steps: scaffoldSteps,
  result: { record: { status: { exit: 0 }, paths: { tree: { under: "out" } }, version: { json: { file: "out/package.json", path: ["version"] } }, kind: { json: { file: "out/package.json", path: ["kind"] } } } } });
const rejected = (): CliSessionOptions => ({ id: "ledger-rejected", version: "1", runtime: "node", fixture: [{ file: "out/keep.txt", text: "keep" }], steps: scaffoldSteps,
  result: { record: { status: { exit: 0 }, unchanged: { unchanged: {} }, paths: { tree: { under: "out" } } } } });
const registered = (): CliSessionOptions => ({ id: "ledger-registered", version: "1", runtime: "node", fixture: [{ json: "package.json", value: { name: "root", workspaces: [] } }],
  steps: [{ args: ["register", "a"] }, { args: ["register", "b"] }],
  result: { record: { status: { exit: 1 }, workspaces: { json: { file: "package.json", path: ["workspaces"], as: "strings" } },
    kinds: { each: { list: { file: "package.json", path: ["workspaces"], as: "strings" }, file: "package.json", path: ["kind"] } } } } });

const domain = (observe: ReturnType<typeof cliSession>) => examples({ observe, cases: { domain: "Scaffolder.requests" } });

test("a real CLI runs from bare bindings: inventory, metadata, rejection status, byte preservation and nested registration", async (t) => {
  const p = await project(t, ledger()); await withLog(p);
  const inventory = await p.run("Scaffolder.Created", domain(cliSession(created())));
  assert.deepEqual([inventory.verdict, inventory.basis], ["passed", "empirical"]);
  assert.deepEqual((inventory.detail as { coverage: unknown }).coverage, { kind: "enumerated-domain", declaration: "Scaffolder.requests", enumerated: 4, regressions: 0, cases: 4 });
  const preserved = await p.run("Scaffolder.Rejected", domain(cliSession({ ...rejected(), result: { record: { status: { exit: 0 }, unchanged: { unchanged: {} }, paths: { tree: { under: "out" } } } } })));
  assert.deepEqual([preserved.verdict], ["passed"]);
  const nested = await p.run("Scaffolder.Registered", examples({ observe: cliSession(registered()), cases: [{ name: "two units", args: [] }] }));
  assert.equal(nested.verdict, "passed");
});

test("a rejected command that mutates existing data, a wrong version and a changed script are refuted", async (t) => {
  const mutated = await project(t, ledger({ mutateOnReject: true })); await withLog(mutated);
  const result = await mutated.run("Scaffolder.Rejected", domain(cliSession(rejected())));
  assert.equal(result.verdict, "refuted", "the right exit status with changed bytes is not enough");
  assert.match(String((result.detail as { actual: string }).actual), /unchanged/u);
  const wrongVersion = await project(t, ledger({ version: "0.2.0" })); await withLog(wrongVersion);
  const version = await wrongVersion.run("Scaffolder.Created", domain(cliSession(created())));
  assert.equal(version.verdict, "refuted");
  assert.match((version.detail as { actual: string }).actual, /0\.2\.0/u);
  const root = await project(t, ledger()); await withLog(root);
  const wiring = cliSession({ id: "wiring", version: "1", runtime: "node", steps: [{ args: ["register", "x"] }],
    fixture: [{ json: "package.json", value: { name: "root", workspaces: [] } }],
    result: { json: { file: "package.json", path: ["scripts", "scaffold"], from: "project", absent: "none" } } });
  assert.equal((await root.run("Scaffolder.Wiring", examples({ observe: wiring, cases: [{ name: "script", args: [] }] }))).verdict, "refuted");
  await root.write("package.json", JSON.stringify({ scripts: { scaffold: "node tools/ledger.mjs scaffold" } }));
  assert.equal((await root.run("Scaffolder.Wiring", examples({ observe: wiring, cases: [{ name: "script", args: [] }] }))).verdict, "passed");
});

// ---- Application two: another layout, grammar and spec, with no code in the binding ----

const notes: Layout = { script: "src/bin/notes.js", spec: `module Notes
  type titles: point Set(String) = set["alpha", "beta"] end type
  type Stored(title: String): point product status: Int, files: Set(String), count: Int end product =
    record status: 0, files: set[title ++ ".md"], count: 1 end record end type
end module`,
  code: `import { appendFileSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
const [action, title] = process.argv.slice(2);
if (action === 'new') { mkdirSync('notes', { recursive: true }); writeFileSync('notes/' + title + '.md', '# ' + title); }
console.log(String(readdirSync('notes').length));` };

test("a second application with another layout and grammar uses the same protocol", async (t) => {
  const p = await project(t, notes);
  const stored = cliSession({ id: "notes", version: "1", runtime: "node", steps: [{ args: ["new", { arg: 0 }] }, { args: ["count"] }],
    result: { record: { status: { exit: 0 }, files: { tree: { under: "notes" } }, count: { stdout: 1, as: "int" } } } });
  const result = await p.run("Notes.Stored", examples({ observe: stored, cases: { domain: "Notes.titles" } }));
  assert.equal(result.verdict, "passed");
  assert.equal((result.detail as { coverage: { enumerated: number } }).coverage.enumerated, 2);
  await p.edit(notes.spec.replace("count: 1", "count: 2"));
  assert.equal((await p.run("Notes.Stored", examples({ observe: stored, cases: { domain: "Notes.titles" } }))).verdict, "refuted");
});

// ---- Faults, limits, cleanup, listing and identity ----

test("a hung, killed, noisy or oversized command is a fault, a missing file is not a pass and every workspace is removed", async (t) => {
  const run = async (flaws: Parameters<typeof ledgerCode>[0], options: Partial<CliSessionOptions> = {}) => {
    const p = await project(t, ledger(flaws)); await withLog(p);
    const verdict = await p.run("Scaffolder.Created", domain(cliSession({ ...created(), ...options })));
    return { p, verdict };
  };
  const hung = await run({ hang: true }, { timeoutMs: 3000 });
  assert.equal(hung.verdict.verdict, "execution-fault");
  assert.equal((await run({ crash: true })).verdict.verdict, "execution-fault");
  assert.equal((await run({ flood: true }, { maxOutputBytes: 1000 })).verdict.verdict, "execution-fault");
  const many = await run({ many: true }, { maxTreeEntries: 5 });
  assert.equal(many.verdict.verdict, "execution-fault");
  // Every workspace that was created is gone, whatever the outcome.
  for (const { p } of [hung, many]) {
    const log = (await readFile(`${p.root}/launched.log`, "utf8")).trim().split("\n");
    assert.ok(log.length >= 1);
    for (const directory of log) assert.equal(existsSync(directory), false, directory);
  }
  const missing = await project(t, ledger());
  await rm(`${missing.root}/tools/ledger.mjs`);
  assert.equal((await missing.run("Scaffolder.Created", domain(cliSession(created())))).verdict, "inconclusive");
  const unreadable = await run({}, { result: { json: { file: "out/absent.json", path: ["version"] } } });
  assert.equal(unreadable.verdict.verdict, "inconclusive");
  const notExecutable = await project(t, ledger());
  assert.equal((await notExecutable.run("Scaffolder.Created", domain(cliSession({ ...created(), runtime: "direct" })))).verdict, "execution-fault");
});

test("listing neither sets up nor launches, and stored results are stale when the protocol, the program or a tracked input changes", async (t) => {
  const p = await project(t, ledger(), { files: { "tools/fixture-data.txt": "one" } }); await withLog(p);
  const verifier = (options: Partial<CliSessionOptions> = {}) => domain(cliSession({ ...created(), inputs: ["tools/fixture-data.txt"], ...options }));
  const state = async (v = verifier()) => (await readVerificationState(await p.plan("Scaffolder.Created", v)))[0];
  assert.equal((await state()).freshness, "not-run");
  assert.equal(existsSync(`${p.root}/launched.log`), false, "reading state does not launch the program");
  await executeVerificationPlan({ plan: () => p.plan("Scaffolder.Created", verifier()) });
  const launched = (await readFile(`${p.root}/launched.log`, "utf8")).trim().split("\n").length;
  assert.equal(launched, 4);
  assert.equal((await state()).freshness, "current");
  assert.equal((await readFile(`${p.root}/launched.log`, "utf8")).trim().split("\n").length, launched, "listing again launches nothing");
  const changes: [string, ReturnType<typeof verifier>][] = [
    ["argument template", verifier({ steps: [{ args: ["scaffold", { field: [0, "kind"] }, "out"] }] })],
    ["selector", verifier({ result: { record: { status: { exit: 0 }, paths: { tree: { under: "out" } }, version: { json: { file: "out/package.json", path: ["version"] } }, kind: { json: { file: "out/package.json", path: ["name"] } } } } })],
    ["fixture", verifier({ fixture: [{ dir: "elsewhere" }] })],
    ["limit", verifier({ timeoutMs: 20_000 })],
    ["version", verifier({ version: "2" })],
  ];
  for (const [name, v] of changes) assert.equal((await state(v)).freshness, "stale", name);
  await p.write("tools/fixture-data.txt", "two");
  assert.equal((await state()).freshness, "stale", "tracked input edited");
  await p.write("tools/fixture-data.txt", "one");
  assert.equal((await state()).freshness, "current");
  await p.write("tools/ledger.mjs", `${await readFile(`${p.root}/tools/ledger.mjs`, "utf8")}\n// edited`);
  assert.equal((await state()).freshness, "stale", "the program itself edited");
  assert.equal((await stat(`${p.root}/tools/ledger.mjs`)).isFile(), true);
});

test("an invalid protocol is rejected before anything runs", () => {
  const base = created();
  const invalid: [string, unknown, RegExp][] = [
    ["an unknown key", { ...base, extra: 1 }, /exactly the keys/u],
    ["no steps", { ...base, steps: [] }, /1 to 32 steps/u],
    ["a selector for a missing step", { ...base, result: { exit: 3 } }, /does not exist/u],
    ["a traversal path", { ...base, fixture: [{ file: "../escape", text: "" }] }, /Invalid fixture path/u],
    ["two selector kinds", { ...base, result: { exit: 0, tree: {} } }, /one kind/u],
    ["a stdout selector with a file", { ...base, result: { stdout: 0, file: "x", as: "text" } }, /exactly the keys/u],
    ["a user function", { ...base, steps: [{ args: [() => "x"] }] }, /must be an object/u],
    ["an unknown runtime", { ...base, runtime: "sh" }, /runtime/u],
    ["an unsupported selector", { ...base, result: { shell: "ls" } }, /not a supported selector/u],
  ];
  for (const [name, options, pattern] of invalid) assert.throws(() => cliSession(options as CliSessionOptions), pattern, name);
});
