import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { check, CheckError, createAutoWorkflow, createObligationWorkflow, readSpecificationFingerprint, scaffoldPropertyTest, type CheckDefinition } from "@archeonis/unvibe-check";

const source = "module Example type Point : Int = 1 end type end module";

test("explicit v8 bindings link manual checks and workflows without using v7 review fingerprints", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-v8-binding-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const file = join(projectRoot, "main.uv8");
  await writeFile(file, source);
  const declaration = { projectRoot, revision: "v8", specification: "main.uv8", target: ["Example", "Point"] } as const;
  const definition: CheckDefinition = { ...declaration, method: "consistency", oracle: "independent-model", scope: {} };
  const reviewedSpecificationFingerprint = await readSpecificationFingerprint(definition);
  assert.match(reviewedSpecificationFingerprint, /^uv8-source-v1:[0-9a-f]{64}$/);
  let runs = 0;
  const callback = ({ spec }: { spec: { revision?: string } }) => { assert.equal(spec.revision, "v8"); runs++; };
  await check({ ...definition, reviewedSpecificationFingerprint }, callback);
  await assert.rejects(check({ ...definition, reviewedSpecificationFingerprint: reviewedSpecificationFingerprint.replace("uv8-", "uv-") }, callback),
    (error) => error instanceof CheckError && error.failure.stage === "freshness");
  const workflow = createObligationWorkflow({ projectRoot, relations: [{ id: "rel", relation: "Manual v8 example", obligations: [
    { id: "point", statement: "Observe the point", declaration, bindings: [{ id: "verifier", files: ["main.uv8"], run: () => "passed" }] },
  ] }] });
  const [inventory] = await workflow.inventory();
  assert.equal(inventory.obligations[0].declaration?.revision, "v8");
  await workflow.evaluate();
  await workflow.review([{ relationId: "rel", obligationId: "point", bindingId: "verifier" }]);
  assert.equal((await workflow.status()).obligations[0].assessment, "corroborated");
  await writeFile(file, source.replace("= 1", "= 2"));
  assert.ok((await workflow.status()).obligations[0].bindings[0].reviewDrift.includes("reference"));
  await assert.rejects(check({ ...definition, reviewedSpecificationFingerprint }, callback), CheckError);
  assert.equal(runs, 1);
});


test("v8 discovery distinguishes point contracts, selected truth claims and artifact evidence", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-v8-discovery-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await mkdir(join(projectRoot, "spec"));
  await writeFile(join(projectRoot, "spec/main.uv8"), `module Example
    type Point : Int = 1 end type
    type Selected = Never end type
    type Reusable = Unit end type
  end module`);
  await writeFile(join(projectRoot, "point.test.mjs"), `import { test } from "node:test";
/** @unvibe-verifies Example.Point */
test("point", () => {});
`);
  const settings = { projectRoot, revision: "v8", truthClaims: ["Example.Selected"] } as const;
  const workflow = await createAutoWorkflow(settings);
  const [inventory] = await workflow.inventory();
  assert.deepEqual(inventory.obligations.map(({ id }) => id), [
    'conformance:["Example","Point"]', 'reasoning:["Example","Point"]', 'truth:["Example","Selected"]',
  ]);
  assert.ok(inventory.obligations.every(({ declaration }) => declaration?.revision === "v8"));
  assert.match(inventory.obligations[1].statement, /annotated result domain/);
  const evaluated = await workflow.evaluate();
  assert.equal(evaluated[0].bindings[0].outcome, "passed");
  assert.ok(evaluated.slice(1).every(({ assessment }) => assessment === "unknown"));
  await assert.rejects(createAutoWorkflow({ ...settings, truthClaims: ["Example.Missing"] }), /Unknown truth claim/);
  await assert.rejects(createAutoWorkflow({ ...settings, truthClaims: ["Example.Selected", "Example.Selected"] }), /distinct/);
  await assert.rejects(scaffoldPropertyTest({ ...settings, declaration: "Example.Point", implementation: "src/point.ts#point" }), /v8 is not supported/);
});
