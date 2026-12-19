import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import * as api from "@archeonis/unvibe-check";

// Contract: VerificationPlan.DerivesResultMembership.
test("derive unbound result membership from the selected entry, not its bindings or imports", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-membership-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "helper.uv"), "module Helper term Count : Int = 1 end term end module");
  const path = join(projectRoot, "accounts.uv");
  const source = `import "helper.uv"
module Accounts
  type Balance = Int end type
  predicate Positive(n : Balance) = n > 0 end predicate
  term Open : Balance = 0 end term
  term Deposit(n : Balance) : Balance = n + 1 end term
end module`;
  await writeFile(path, source);
  const options = { projectRoot, specification: "accounts.uv" };
  const plan = await api.deriveResultMembershipPlan(options);
  const id = 'result-membership:["Accounts","Deposit"]';
  assert.deepEqual(plan.map(({ id }) => id).sort(), [id, 'result-membership:["Accounts","Open"]']);
  assert.ok(plan.every(({ bindings, scope }) => !bindings.length && scope.includes("Balance")));
  const lock = await api.writeVerificationLock(plan, { projectRoot });
  assert.equal(JSON.parse(await readFile(lock, "utf8")).obligations.length, 2);
  const binding = { id: "test", adapter: "test", options: null };
  await assert.rejects(api.deriveResultMembershipPlan({ ...options, bindings: { typo: [binding] } }), /unknown obligation/i);
  const bound = await api.deriveResultMembershipPlan({ ...options, bindings: { [id]: [binding] } });
  assert.deepEqual(bound.find((entry) => entry.id === id)?.bindings, [binding]);
  await writeFile(path, source.replace("term Deposit(n : Balance) : Balance", "term Deposit(n : Balance) : Int"));
  const changed = await api.deriveResultMembershipPlan(options);
  assert.match(changed.find((entry) => entry.id === id)!.scope, /Int/);
  assert.equal((await api.checkVerificationLock(changed, { projectRoot })).status, "changed");
  await writeFile(path, "module Accounts type Balance = Int end type end module");
  const empty = await api.deriveResultMembershipPlan(options);
  assert.deepEqual(empty, []);
  assert.deepEqual(await api.checkVerificationLock(empty, { projectRoot }), {
    path: lock, status: "changed", added: [], removed: [id, 'result-membership:["Accounts","Open"]'], changed: [],
  });
});

test("derive workflow obligations and bind verifiers by module and term name", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-membership-workflow-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "accounts.uv"), `module Accounts
  type Balance = Int end type
  term Open : Balance = 0 end term
  term Deposit(n : Balance) : Balance = n + 1 end term
end module`);
  const binding = { id: "named-tests", files: ["accounts.uv"], run: () => "passed" as const };
  const options = { projectRoot, specification: "accounts.uv" };
  const derived = await api.deriveResultMembershipObligations({ ...options, bindings: { "Accounts.Deposit": [binding] },
    correspondence: ({ term }) => ({ subject: `Observed ${term}`, reference: term, comparison: "Result type membership" }) });
  assert.deepEqual(derived.map(({ id, bindings }) => [id, bindings.length]).sort(), [
    ['result-membership:["Accounts","Deposit"]', 1], ['result-membership:["Accounts","Open"]', 0],
  ]);
  assert.equal(derived.find(({ id }) => id.endsWith('"Deposit"]'))?.correspondence?.subject, "Observed Accounts.Deposit");
  const workflow = api.createObligationWorkflow({ projectRoot, relations: [{
    id: "accounts", relation: "Accounts conform", subject: ["accounts.uv"], reference: ["accounts.uv"], obligations: derived,
  }] });
  assert.equal(workflow.list()[0].obligations.length, 2);
  await assert.rejects(api.deriveResultMembershipObligations({ ...options, bindings: { "Accounts.Missing": [binding] } }), /unknown obligations/i);
  await assert.rejects(api.deriveResultMembershipObligations({ ...options, bindings: {
    "Accounts.Deposit": [binding], 'result-membership:["Accounts","Deposit"]': [binding] } }), /more than once/);
});
