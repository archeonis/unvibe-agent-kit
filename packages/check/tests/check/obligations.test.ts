import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createObligationWorkflow } from "@archeonis/unvibe-check";

// Contract: VerificationPlan.AdmitsCurrentEvidence.
test("tracks subject, reference and verifier drift independently of evaluation and review", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-obligations-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  for (const path of ["abstract.uv", "concrete.uv", "check.test.ts"]) await writeFile(join(projectRoot, path), path);
  let calls = 0;
  const workflow = createObligationWorkflow({ projectRoot, relations: [{ id: "refines", relation: "weak simulation", subject: ["concrete.uv"], reference: ["abstract.uv"], obligations: [
    { id: "step", statement: "Every visible step can be matched", bindings: [{ id: "test", files: ["check.test.ts"], run: () => { calls++; return "passed"; } }] },
    { id: "initial", statement: "Every initial state has a counterpart" },
  ] }] });
  assert.equal(workflow.list()[0].obligations.length, 2);
  assert.equal((await workflow.status()).obligations[0].assessment, "unknown");
  assert.equal(calls, 0);
  await workflow.review([{ relationId: "refines", obligationId: "step", bindingId: "test" }]);
  assert.equal(calls, 0);
  await workflow.evaluate();
  const get = async () => (await workflow.status()).obligations.find(({ obligationId }) => obligationId === "step")!;
  assert.equal((await get()).assessment, "corroborated");
  assert.equal((await workflow.status()).inventoryChanged, false);
  assert.equal((await createObligationWorkflow({ projectRoot, relations: [] }).status()).inventoryChanged, true);
  await writeFile(join(projectRoot, "abstract.uv"), "changed reference");
  await writeFile(join(projectRoot, "check.test.ts"), "changed test");
  const lock = join(projectRoot, "proof-obligations.lock");
  const before = await readFile(lock, "utf8");
  assert.deepEqual((await get()).bindings[0].evaluationDrift, ["reference", "verifier"]);
  assert.equal(await readFile(lock, "utf8"), before);
  await workflow.evaluate();
  const current = await get();
  assert.deepEqual(current.bindings[0].reviewDrift, ["reference", "verifier"]);
  assert.deepEqual(current.bindings[0].evaluationDrift, []);
  assert.equal(current.bindings[0].outcome, "passed");
  assert.equal(current.assessment, "unknown");
  assert.equal(calls, 2);
  assert.equal((await workflow.status()).inventoryChanged, false);
  const contents = await readFile(lock, "utf8");
  const unstable = createObligationWorkflow({ projectRoot, relations: [{
    id: "refines", relation: "weak simulation", subject: ["concrete.uv"], reference: ["abstract.uv"], obligations: [{
      id: "step", statement: "Every visible step can be matched", bindings: [{ id: "test", files: ["check.test.ts"], async run() {
        await writeFile(join(projectRoot, "concrete.uv"), "changed during evaluation");
        return "passed";
      } }],
    }],
  }] });
  await assert.rejects(unstable.evaluate(), /tracked inputs changed/i);
  assert.equal(await readFile(lock, "utf8"), contents);
  await writeFile(join(projectRoot, "concrete.uv"), "concrete.uv");
  const changedMapping = createObligationWorkflow({ projectRoot, relations: [{
    id: "refines", relation: "weak simulation", subject: ["concrete.uv"], reference: ["abstract.uv"], obligations: [{
      id: "step", statement: "Every visible step can be matched",
      correspondence: { subject: "Concrete.Step", reference: "Abstract.Step", comparison: "Hide internal events" },
      bindings: [{ id: "test", files: ["check.test.ts"], run: () => "passed" }],
    }],
  }] });
  const status = await changedMapping.status();
  assert.equal(status.inventoryChanged, true);
  assert.deepEqual(status.obligations[0].bindings[0].evaluationDrift, ["definition"]);
  assert.equal(changedMapping.list()[0].obligations[0].correspondence?.comparison, "Hide internal events");
});
