import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import * as api from "@archeonis/unvibe-verification";

// Contract: spec/check/obligations.uv.
const spec = `module Accounts
  type Balance = Restricted(Int, n => n >= 0) end type
  type Open : point Balance = 0 end type
  type Deposit(n : Balance) : point Balance = n + 1 end type
  type Positive(n : Int) = n > 0 end type
  type Small = Restricted(Int, n => n < 10) end type
  type Scaled(concrete : Int) = concrete < 10 end type
end module`;

const accountTests = (second = "adds one") => [
  'import { test } from "node:test";',
  'import assert from "node:assert/strict";',
  'import { deposit } from "../src/deposit.ts";',
  "/**",
  " * @unvibe-verifies Accounts.Deposit",
  " * @unvibe-observes the value returned by deposit",
  " */",
  `test("${second}", () => assert.equal(deposit(1), 2));`,
  "for (const start of [0, 5]) {",
  "  /**",
  "   * @unvibe-verifies Accounts.Open",
  "   * @unvibe-subject src/open.ts",
  "   */",
  "  test(`opens at ${start}`, () => assert.ok(start >= 0));",
  "}",
].join("\n");

async function project(t: TestContext) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-auto-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const files: Record<string, string> = {
    "spec/accounts.uv": spec,
    "src/deposit.ts": "export const deposit = (n: number): number => n + 1;",
    "src/open.ts": "export const open = 0;",
    "tests/accounts.test.ts": accountTests(),
  };
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(projectRoot, path)), { recursive: true });
    await writeFile(join(projectRoot, path), text);
  }
  return projectRoot;
}

const oid = (kind: string, name: string) => `${kind}:["Accounts","${name}"]`;

test("specifications give reasoned obligations and annotations attach verified ones without authored configuration", async (t) => {
  const projectRoot = await project(t);
  const workflow = await api.createAutoWorkflow({ projectRoot, truthClaims: ["Accounts.Scaled"] });
  const [relation] = await workflow.inventory();
  assert.equal(relation.id, "Accounts");
  assert.deepEqual(relation.subject, ["src/deposit.ts", "src/open.ts"]);
  assert.deepEqual(relation.obligations.map(({ id }) => id).sort(), [
    oid("conformance", "Deposit"), oid("conformance", "Open"), oid("reasoning", "Deposit"), oid("reasoning", "Open"), oid("truth", "Scaled")]);
  const bound = Object.fromEntries(relation.obligations.map(({ id, bindings }) => [id, bindings.map(({ id }) => id)]));
  assert.deepEqual(bound[oid("conformance", "Deposit")], ["tests:tests/accounts.test.ts"]);
  assert.deepEqual(bound[oid("reasoning", "Deposit")], [], "a reasoned obligation has no verifier");
  const deposit = relation.obligations.find(({ id }) => id === oid("conformance", "Deposit"))!;
  assert.equal(deposit.correspondence?.subject, "the value returned by deposit");
  assert.equal(deposit.correspondence?.reference, "Accounts.Deposit");
  assert.match(deposit.statement, /^Observed behavior corresponds to Accounts\.Deposit/);

  await workflow.evaluate();
  const bindingId = "tests:tests/accounts.test.ts";
  await workflow.review(["Deposit", "Open"].map((name) => ({ relationId: "Accounts", obligationId: oid("conformance", name), bindingId })));
  await workflow.review([{ relationId: "Accounts", obligationId: oid("reasoning", "Deposit"), bindingId: "reasoning" }]);
  const after = Object.fromEntries((await workflow.status()).obligations.map(({ obligationId, assessment }) => [obligationId, assessment]));
  assert.deepEqual(after, {
    [oid("conformance", "Deposit")]: "corroborated", [oid("conformance", "Open")]: "corroborated",
    [oid("reasoning", "Deposit")]: "reasoned", [oid("reasoning", "Open")]: "unknown", [oid("truth", "Scaled")]: "unknown",
  });
  assert.match(await readFile(join(projectRoot, "proof-obligations.lock"), "utf8"), /unvibe-relation-lock-v3/);

  await writeFile(join(projectRoot, "src/deposit.ts"), "export const deposit = (n: number): number => n + 2;");
  const drifted = (await (await api.createAutoWorkflow({ projectRoot, truthClaims: ["Accounts.Scaled"] })).status()).obligations;
  const state = (obligationId: string) => drifted.find((item) => item.obligationId === obligationId)!.bindings[0];
  assert.deepEqual(state(oid("conformance", "Deposit")).evaluationDrift, ["subject"]);
  assert.deepEqual(state(oid("conformance", "Open")).evaluationDrift, []);
  assert.deepEqual(state(oid("reasoning", "Deposit")).reviewDrift, [], "implementation changes do not reopen reasoning about the specification");
  await writeFile(join(projectRoot, "tests/accounts.test.ts"), accountTests("adds two"));
  const renamed = (await (await api.createAutoWorkflow({ projectRoot, truthClaims: ["Accounts.Scaled"] })).status()).obligations;
  const renamedState = renamed.find((item) => item.obligationId === oid("conformance", "Deposit"))!.bindings[0];
  assert.ok(renamedState.evaluationDrift.includes("verifier") && renamedState.reviewDrift.includes("verifier"));
});

test("a failing assertion challenges the obligation and unknown targets are errors", async (t) => {
  const projectRoot = await project(t);
  await writeFile(join(projectRoot, "src/deposit.ts"), "export const deposit = (n: number): number => n + 5;");
  const workflow = await api.createAutoWorkflow({ projectRoot, truthClaims: ["Accounts.Scaled"] });
  await workflow.evaluate();
  await workflow.review([{ relationId: "Accounts", obligationId: oid("conformance", "Deposit"), bindingId: "tests:tests/accounts.test.ts" }]);
  const deposit = (await workflow.status()).obligations.find(({ obligationId }) => obligationId === oid("conformance", "Deposit"))!;
  assert.equal(deposit.assessment, "challenged");
  await writeFile(join(projectRoot, "tests/accounts.test.ts"), accountTests().replace("Accounts.Deposit", "Accounts.Nothing"));
  await assert.rejects(api.createAutoWorkflow({ projectRoot, truthClaims: ["Accounts.Scaled"] }), /Accounts\.Nothing names no declaration/);
  await writeFile(join(projectRoot, "tests/accounts.test.ts"), accountTests().replace("@unvibe-verifies Accounts.Deposit", "@unvibe-verifies Accounts.Positive"));
  const predicate = (await (await api.createAutoWorkflow({ projectRoot, truthClaims: ["Accounts.Scaled"] })).inventory())[0].obligations.find(({ id }) => id === 'conformance:["Accounts","Positive"]')!;
  assert.equal(predicate.declaration?.kind, "type");
  assert.match(predicate.correspondence?.comparison ?? "", /descriptor Positive/);
  await assert.rejects(api.createAutoWorkflow({ projectRoot, specification: ["missing/**/*.uv"] }), /No specification entries found/);
});
