import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../bin/unvibe.mjs", import.meta.url));
const verification = fileURLToPath(new URL("../../verification", import.meta.url));
const workflow = `
  const status = { inventoryChanged: false, obligations: [{ relationId: "r", obligationId: "o", kind: "verified", assessment: "corroborated", bindings: [] }] };
  export default { list: () => [], status: async () => status, evaluate: async () => status.obligations, review: async () => status.obligations };
`;

async function project(prefix: string) {
  const cwd = await mkdtemp(join(tmpdir(), prefix));
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, "obligations", ...args], { cwd, encoding: "utf8" });
  return { cwd, run };
}

test("obligations commands load exactly one TypeScript or JavaScript configuration", async (t) => {
  const { cwd, run } = await project("unvibe-cli-config-");
  t.after(() => rm(cwd, { recursive: true, force: true }));
  assert.match(run("status").stderr, /No specification entries found/);
  await writeFile(join(cwd, "obligations.config.ts"), `const x: string = "typed"; ${workflow}`);
  const ok = run("status");
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Corroborated: o/);
  await writeFile(join(cwd, "obligations.config.mjs"), workflow);
  const ambiguous = run("status");
  assert.equal(ambiguous.status, 2);
  assert.match(ambiguous.stderr, /Ambiguous obligations configuration/);
});

test("specifications give reasoned obligations, annotations attach verified ones, and review closes them", async (t) => {
  const { cwd, run } = await project("unvibe-cli-auto-");
  t.after(() => rm(cwd, { recursive: true, force: true }));
  for (const directory of ["spec", "src", "tests"]) await mkdir(join(cwd, directory));
  await writeFile(join(cwd, "spec/counter.uv"), "module Counter type Start : point Int = 0 end type type Step(n : Int) : point Int = n + 1 end type end module");
  await writeFile(join(cwd, "src/step.ts"), "export const step = (n: number): number => n + 1;");
  await writeFile(join(cwd, "tests/step.test.ts"), [
    'import { test } from "node:test";', 'import assert from "node:assert/strict";', 'import { step } from "../src/step.ts";',
    "/** @unvibe-verifies Counter.Step */", 'test("steps by one", () => assert.equal(step(1), 2));',
  ].join("\n"));
  const listed = run("list");
  assert.equal(listed.status, 0, listed.stderr);
  assert.match(listed.stdout, /\(1 bound, 0 unbound, 2 reasoned\)/);
  assert.match(listed.stdout, /conformance:\["Counter","Step"\]: tests:tests\/step\.test\.ts/);
  assert.match(listed.stdout, /reasoning:\["Counter","Start"\]: reasoned/);
  assert.equal(run("status").status, 1);
  const evaluated = run("evaluate");
  assert.equal(evaluated.status, 0, evaluated.stderr);
  assert.match(evaluated.stdout, /tests:tests\/step\.test\.ts: passed; not reviewed/);
  assert.match(evaluated.stdout, /reasoning:\["Counter","Start"\]: needs reasoning/);
  assert.equal(run("review", "Counter", 'conformance:["Counter","Step"]', "tests:tests/step.test.ts").status, 0);
  const open = run("status", "--allow-unbound");
  assert.equal(open.status, 1, "unreviewed reasoning stays open even when unbound verifiers are tolerated");
  for (const name of ["Start", "Step"]) assert.equal(run("review", "Counter", `reasoning:["Counter","${name}"]`).status, 0);
  const closed = run("status");
  assert.equal(closed.status, 0, closed.stdout + closed.stderr);
  assert.match(closed.stdout, /\(1 corroborated, 2 reasoned, 0 challenged, 0 unknown\)/);
  await writeFile(join(cwd, "spec/counter.uv"), "module Counter type Start : point Int = 1 end type type Step(n : Int) : point Int = n + 1 end type end module");
  const reopened = run("status");
  assert.equal(reopened.status, 1);
  assert.match(reopened.stdout, /reasoning:\["Counter","Start"\]: reasoning outdated \(reference changed\)/);
  assert.doesNotMatch(reopened.stdout, /reasoning:\["Counter","Step"\]: (needs|outdated)/);
  await writeFile(join(cwd, "unvibe.json"), JSON.stringify({ verifcation: [] }));
  assert.match(run("status").stderr, /unknown setting verifcation/);
  await writeFile(join(cwd, "unvibe.json"), JSON.stringify({ specification: ["other/**/*.uv"] }));
  assert.match(run("status").stderr, /No specification entries found/);
});

test("scaffold writes a property test from the specification that the workflow can verify", async (t) => {
  const { cwd, run } = await project("unvibe-cli-scaffold-");
  t.after(() => rm(cwd, { recursive: true, force: true }));
  for (const directory of ["spec", "src", "node_modules/@archeonis"]) await mkdir(join(cwd, directory), { recursive: true });
  await symlink(verification, join(cwd, "node_modules/@archeonis/unvibe-verification"), "dir");
  await writeFile(join(cwd, "spec/accounts.uv"), `module Accounts
    type Balance = Restricted(Int, n => n >= 0) end type
    type Amount = Restricted(Int, n => n > 0 and n <= 100) end type
    type Deposit(balance : Balance, amount : Amount) : point Balance = balance + amount end type
    type Positive(n : Int) = n > 0 end type
    type Domain: Int = Int end type
  end module`);
  await writeFile(join(cwd, "src/deposit.ts"), "export const deposit = (balance: number, amount: number): number => balance + amount;");
  const scaffold = run("scaffold", "Accounts.Deposit", "--implementation", "src/deposit.ts#deposit", "--numbers");
  assert.equal(scaffold.status, 0, scaffold.stdout + scaffold.stderr);
  assert.match(scaffold.stdout, /Wrote tests\/unvibe\/accounts-deposit\.test\.ts/);
  assert.equal(run("scaffold", "Accounts.Deposit", "--implementation", "src/deposit.ts#deposit").status, 2, "an existing test is never overwritten");
  assert.match(run("scaffold", "Accounts.Positive", "--implementation", "src/deposit.ts#deposit").stderr, /has no point contract/);
  assert.match(run("scaffold", "Accounts.Domain", "--implementation", "src/deposit.ts#deposit").stderr, /has no point contract/);
  assert.match(run("scaffold", "Accounts.Missing", "--implementation", "src/deposit.ts#deposit").stderr, /not declared/);
  assert.match(run("scaffold", "Accounts.Deposit", "--implementation", "../outside.ts#x", "--out", "tests/x.test.ts").stderr, /inside the project/);
  assert.match(run("scaffold", "Accounts.Deposit").stderr, /Expected MODULE\.TERM --implementation/);
  const evaluated = run("evaluate");
  assert.equal(evaluated.status, 0, evaluated.stderr);
  assert.match(evaluated.stdout, /tests:tests\/unvibe\/accounts-deposit\.test\.ts: passed; not reviewed/);
  assert.equal(run("review", "Accounts", 'conformance:["Accounts","Deposit"]', "tests:tests/unvibe/accounts-deposit.test.ts").status, 0);
  await writeFile(join(cwd, "src/deposit.ts"), "export const deposit = (balance: number, amount: number): number => balance - amount;");
  const broken = run("evaluate");
  assert.match(broken.stdout, /tests:tests\/unvibe\/accounts-deposit\.test\.ts: violation; review drift: subject/);
  assert.equal(run("review", "Accounts", 'conformance:["Accounts","Deposit"]', "tests:tests/unvibe/accounts-deposit.test.ts").status, 0);
  const challenged = run("status");
  assert.equal(challenged.status, 1);
  assert.match(challenged.stdout, /conformance:\["Accounts","Deposit"\]: challenged/);
});
