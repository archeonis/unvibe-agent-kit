import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { check, CheckError, readSpecificationFingerprint, type CheckDefinition } from "@archeonis/unvibe-check";

// Contract: spec/check/specification-freshness.uv8, SpecificationFreshness.MayExecuteAfterSelection / IsStale.
const main = `import "./support.uv8"
module Main requires Support.Bound end requires
type Accept(n : Support.Bound) = Unit end type
type Other = Unit end type
end module`;
const support = `import Limits.*
module Support requires Limits.Maximum end requires
type Bound = Restricted(Int, x => x <= Limits.Maximum) end type
provides Bound end provides
end module`;
const limits = (max: number) => `module Limits type Maximum : Int = ${max} end type provides Maximum end provides end module`;

async function fixture(t: TestContext): Promise<CheckDefinition> {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-freshness-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await Promise.all([
    writeFile(join(projectRoot, "main.uv8"), main),
    writeFile(join(projectRoot, "support.uv8"), support),
    writeFile(join(projectRoot, "limits.uv8"), limits(100)),
    writeFile(join(projectRoot, "alternate-limits.uv8"), limits(100)),
    writeFile(join(projectRoot, "unrelated.uv8"), "module Unrelated end module"),
  ]);
  return {
    projectRoot, specification: ["main.uv8", "unrelated.uv8"], entry: "main.uv8", target: ["Main", "Accept"],
    moduleSources: new Map([["Limits", "limits.uv8"]]), method: "consistency", oracle: "independent-model", scope: {},
  };
}

test("a changed transitive import blocks stale reviews before observations and reports", async (t) => {
  const definition = await fixture(t);
  const reviewed = await readSpecificationFingerprint(definition);
  assert.match(reviewed, /^uv8-source-v1:[0-9a-f]{64}$/);
  let executions = 0;
  const pinned = { ...definition, reviewedSpecificationFingerprint: reviewed };
  await check(pinned, () => { executions++; });
  assert.equal(executions, 1);
  const path = join(definition.projectRoot!, "limits.uv8");
  await writeFile(path, limits(99));
  const current = await readSpecificationFingerprint(definition);
  assert.notEqual(current, reviewed);
  assert.equal(await readFile(path, "utf8"), limits(99));
  const never = () => assert.fail("Stale setup must stop before executing");
  await assert.rejects(check(pinned, { expected: never, specification: never, actual: never }, { onReport: never }), (error) => {
    assert.ok(error instanceof CheckError);
    assert.deepEqual(error.failure, { kind: "setup", stage: "freshness", entry: "main.uv8", targetId: '["Main","Accept"]',
      reviewedFingerprint: reviewed, currentFingerprint: current });
    assert.match(error.message, /review.*before updating/i);
    return true;
  });
  await check(definition, () => { executions++; });
  await check({ ...pinned, reviewedSpecificationFingerprint: current }, () => { executions++; });
  assert.equal(executions, 3);
});

test("fingerprints follow the selected binding, canonical sources and resolved paths", async (t) => {
  const definition = await fixture(t);
  const reviewed = await readSpecificationFingerprint(definition);
  const relocated = await fixture(t);
  assert.equal(await readSpecificationFingerprint(relocated), reviewed);
  await writeFile(join(definition.projectRoot!, "unrelated.uv8"), "module Unrelated type T = Int end type end module");
  assert.equal(await readSpecificationFingerprint({ ...definition, specification: ["unrelated.uv8", "main.uv8"] }), reviewed);
  assert.equal(await readSpecificationFingerprint({ ...definition, specification: "./main.uv8", entry: undefined, target: "Accept" }), reviewed);
  assert.notEqual(await readSpecificationFingerprint({ ...definition, target: ["Main", "Other"] }), reviewed);
  assert.notEqual(await readSpecificationFingerprint({ ...definition, moduleSources: new Map([["Limits", "alternate-limits.uv8"]]) }), reviewed);
  await writeFile(join(definition.projectRoot!, "main.uv8"), `// Comment changes are conservatively included.\n${main}`);
  assert.notEqual(await readSpecificationFingerprint(definition), reviewed);
});

test("a malformed review marker fails definition setup instead of running the test", async (t) => {
  const definition = await fixture(t);
  for (const reviewedSpecificationFingerprint of ["", "not-a-fingerprint", null as unknown as string]) {
    await assert.rejects(check({ ...definition, reviewedSpecificationFingerprint }, () => assert.fail("callback ran")), (error) => {
      assert.ok(error instanceof CheckError);
      assert.deepEqual(error.failure, { kind: "setup", stage: "definition" });
      assert.match(error.message, /reviewedSpecificationFingerprint/);
      return true;
    });
  }
});
