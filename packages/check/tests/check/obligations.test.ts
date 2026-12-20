import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createObligationWorkflow } from "@archeonis/unvibe-check";

// Contract: spec/check/obligations.uv8.
test("tracks subject, reference and verifier drift independently of evaluation and review", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-obligations-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  for (const path of ["abstract.uv8", "concrete.uv8", "check.test.ts"]) await writeFile(join(projectRoot, path), path);
  let calls = 0;
  const workflow = createObligationWorkflow({ projectRoot, relations: [{ id: "refines", relation: "weak simulation", subject: ["concrete.uv8"], reference: ["abstract.uv8"], obligations: [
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
  await writeFile(join(projectRoot, "abstract.uv8"), "changed reference");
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
    id: "refines", relation: "weak simulation", subject: ["concrete.uv8"], reference: ["abstract.uv8"], obligations: [{
      id: "step", statement: "Every visible step can be matched", bindings: [{ id: "test", files: ["check.test.ts"], async run() {
        await writeFile(join(projectRoot, "concrete.uv8"), "changed during evaluation");
        return "passed" as const;
      } }],
    }],
  }] });
  await assert.rejects(unstable.evaluate(), /tracked inputs changed/i);
  assert.equal(await readFile(lock, "utf8"), contents);
  await writeFile(join(projectRoot, "concrete.uv8"), "concrete.uv8");
  const changedMapping = createObligationWorkflow({ projectRoot, relations: [{
    id: "refines", relation: "weak simulation", subject: ["concrete.uv8"], reference: ["abstract.uv8"], obligations: [{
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

test("glob inputs resolve to a stable inventory and fail closed", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-globs-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const { mkdir } = await import("node:fs/promises");
  await mkdir(join(projectRoot, "src/nested"), { recursive: true });
  await mkdir(join(projectRoot, "node_modules/pkg"), { recursive: true });
  await writeFile(join(projectRoot, "src/a.ts"), "a");
  await writeFile(join(projectRoot, "src/nested/b.ts"), "b");
  await writeFile(join(projectRoot, "src/skip.test.ts"), "t");
  await writeFile(join(projectRoot, "node_modules/pkg/c.ts"), "c");
  await writeFile(join(projectRoot, "spec.uv8"), "spec");
  const make = (subject: string[]) => createObligationWorkflow({ projectRoot, relations: [{
    id: "r", relation: "r", subject, reference: ["spec.uv8"], obligations: [{ id: "o", statement: "s" }],
  }] });
  const workflow = make(["src/**/*.ts", "!src/**/*.test.ts"]);
  assert.deepEqual(workflow.list()[0].subject, ["src/a.ts", "src/nested/b.ts"]);
  await workflow.evaluate();
  assert.equal((await workflow.status()).inventoryChanged, false);
  await writeFile(join(projectRoot, "src/c.ts"), "c");
  assert.equal((await make(["src/**/*.ts", "!src/**/*.test.ts"]).status()).inventoryChanged, true);
  assert.deepEqual(make(["**/*.ts", "!**/*.test.ts"]).list()[0].subject, ["src/a.ts", "src/c.ts", "src/nested/b.ts"]);
  assert.throws(() => make(["missing/**/*.ts"]), /matched no files/);
  assert.throws(() => make(["src/**/*.ts", "src/**/*.ts"]), /distinct/);
  assert.throws(() => make(["!src/a.ts"]), /distinct|glob/);
  assert.throws(() => make(["../**/*.ts"]), /project-relative/);
});
