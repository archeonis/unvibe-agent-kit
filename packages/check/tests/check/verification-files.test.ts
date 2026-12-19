import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import * as api from "@archeonis/unvibe-check";

// Contract: spec/check/verification-plan.uv, VerificationPlan.LockMatches.
async function fixture(t: TestContext) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-verification-files-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const source = "module Domain predicate Accepted = true end predicate end module";
  await writeFile(join(projectRoot, "domain.uv"), source);
  const specification = { specification: "domain.uv", target: ["Domain", "Accepted"] };
  const reviewedSpecificationFingerprint = await api.readSpecificationFingerprint({ ...specification, projectRoot });
  const binding = { id: "observer", adapter: "tool", reviewedSpecificationFingerprint, options: { z: 1, a: ["a.ts", "b.ts"] } };
  const obligation = { id: "DOMAIN", specification, scope: "Two source files", bindings: [binding] };
  return { projectRoot, source, obligation, binding };
}

test("lock is deterministic, reports scope changes and never writes on check", async (t) => {
  const { projectRoot, obligation, binding } = await fixture(t);
  const options = { projectRoot };
  const unbound = { ...obligation, id: "UNBOUND", bindings: [] };
  const original = [obligation, unbound];
  assert.equal((await api.checkVerificationLock(original, options)).status, "missing");
  await assert.rejects(readFile(join(projectRoot, "proof-obligations.lock")), { code: "ENOENT" });
  const path = await api.writeVerificationLock(original, options);
  const contents = await readFile(path, "utf8");
  const lock = JSON.parse(contents);
  assert.deepEqual(lock.obligations.map(({ id, entry, targetId }: { id: string; entry: string; targetId: string }) => [id, entry, targetId]),
    [["DOMAIN", "domain.uv", '["Domain","Accepted"]'], ["UNBOUND", "domain.uv", '["Domain","Accepted"]']]);
  assert.deepEqual(lock.obligations[1].bindings, []);
  assert.ok(!contents.includes(projectRoot));
  const reordered = { ...obligation, bindings: [{ ...binding, options: { a: ["a.ts", "b.ts"], z: 1 } }] };
  assert.equal((await api.checkVerificationLock([unbound, reordered], options)).status, "matches");
  const narrowed = { ...reordered, bindings: [{ ...binding, options: { a: ["a.ts"], z: 1 } }] };
  const diff = await api.checkVerificationLock([narrowed, { ...unbound, id: "ADDED" }], options);
  assert.deepEqual(diff, { path, status: "changed", added: ["ADDED"], removed: ["UNBOUND"], changed: ["DOMAIN"] });
  assert.equal(await readFile(path, "utf8"), contents);
});

test("writing a lock after source changes never refreshes a review or stores execution", async (t) => {
  const { projectRoot, source, obligation, binding } = await fixture(t);
  const options = { projectRoot };
  const plan = [obligation];
  const path = await api.writeVerificationLock(plan, options);
  await writeFile(join(projectRoot, "domain.uv"), `// changed\n${source}`);
  assert.equal((await api.checkVerificationLock(plan, options)).status, "changed");
  await api.writeVerificationLock(plan, options);
  const contents = await readFile(path, "utf8");
  const [locked] = JSON.parse(contents).obligations;
  assert.equal(locked.bindings[0].reviewedSpecificationFingerprint, binding.reviewedSpecificationFingerprint);
  assert.notEqual(locked.currentFingerprint, binding.reviewedSpecificationFingerprint);
  assert.ok(!contents.includes('"assessment"'));
  const results = await api.runVerificationPlan([{ ...obligation, specification: { ...obligation.specification, projectRoot } }], {});
  const reportPath = await api.writeVerificationReport(results, options);
  assert.equal(dirname(reportPath), join(projectRoot, ".unvibe", "runs"));
  assert.match(basename(reportPath), /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z-\d{3}\.json$/);
  assert.equal(JSON.parse(await readFile(reportPath, "utf8")).obligations[0].bindings[0].status, "stale");
  assert.equal(await readFile(path, "utf8"), contents);
});

test("lock-backed runs require explicit review and never borrow it for changed bindings", async (t) => {
  const { projectRoot, source, obligation, binding } = await fixture(t);
  const options = { projectRoot };
  const plan = [{ ...obligation, bindings: [{ id: binding.id, adapter: binding.adapter, options: binding.options }] }];
  let calls = 0;
  const adapters = { tool: () => { calls++; return { status: "passed" as const, evidence: {} }; } };
  const run = async (input = plan) => (await api.runLockedVerificationPlan(input, adapters, options))[0];
  assert.equal((await run()).bindings[0].status, "not-run");
  await api.writeVerificationLock(plan, options);
  assert.equal((await run()).bindings[0].status, "not-run");
  const review = { ...options, review: [{ obligationId: obligation.id, bindingId: binding.id }] };
  await api.writeVerificationLock(plan, review);
  assert.equal((await api.checkVerificationLock(plan, options)).status, "matches");
  assert.equal((await run()).assessment, "corroborated");
  const changed = [{ ...plan[0], scope: "Different scope" }];
  assert.equal((await run(changed)).bindings[0].status, "not-run");
  const narrowed = [{ ...plan[0], bindings: [{ ...plan[0].bindings[0], options: { z: 1, a: ["a.ts"] } }] }];
  assert.equal((await run(narrowed)).bindings[0].status, "not-run");
  await writeFile(join(projectRoot, "domain.uv"), `// newer\n${source}`);
  assert.equal((await run()).bindings[0].status, "stale");
  await api.writeVerificationLock(plan, options);
  assert.equal((await run()).bindings[0].status, "stale");
  assert.equal(calls, 1);
  await api.writeVerificationLock(plan, review);
  assert.equal((await run()).assessment, "corroborated");
});

test("reports from the same instant get separate files without overwriting", async (t) => {
  const { projectRoot } = await fixture(t);
  const now = "2026-12-19T09:10:11.123Z";
  t.mock.timers.enable({ apis: ["Date"], now: new Date(now) });
  const first = [{ id: "FIRST", scope: "One file", assessment: "unknown" as const, bindings: [] }];
  const second = [{ ...first[0], id: "SECOND" }];
  const [a, b] = await Promise.all([first, second].map((results) => api.writeVerificationReport(results, { projectRoot })));
  assert.deepEqual([basename(a), basename(b)].sort(), ["2026-12-19T09-10-11.123Z-000.json", "2026-12-19T09-10-11.123Z-001.json"]);
  assert.deepEqual(JSON.parse(await readFile(a, "utf8")), { version: 1, createdAt: now, obligations: first });
  assert.deepEqual(JSON.parse(await readFile(b, "utf8")), { version: 1, createdAt: now, obligations: second });
});
