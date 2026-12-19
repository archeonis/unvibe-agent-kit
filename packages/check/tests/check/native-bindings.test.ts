import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import * as check from "@archeonis/unvibe-check";
import * as lint from "@archeonis/unvibe-check/oxlint";

// Contract: VerificationPlan.AdmitsSelectedObservation.
test("Node binding admits only observed, exact, unskipped tests and classifies their failures", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-bind-node-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const file = "checks.test.mjs";
  await writeFile(join(projectRoot, file), `
    import { test, describe, beforeEach } from "node:test";
    import assert from "node:assert/strict";
    test("passes [exact]", () => assert.equal(1, 1));
    test("fails", () => assert.equal(1, 2));
    test("broken", () => { throw new Error("setup"); });
    test.skip("skipped", () => {});
    test("duplicate", () => {});
    test("duplicate", () => {});
    describe("hook failure", () => {
      beforeEach(() => assert.fail("not a test assertion"));
      test("hooked", () => {});
    });
    test("crash", () => process.exit(1));
    test("hang", () => new Promise(resolve => setTimeout(resolve, 10000)));
  `);
  const run = (tests: string[], timeoutMs = 3000) => check.bindNodeTest({ id: "node", file, tests, timeoutMs }).run({ projectRoot });
  assert.equal(await run(["passes [exact]"]), "passed");
  assert.equal(await run(["fails"]), "violation");
  for (const names of [["broken"], ["missing"], ["passes [exact]", "missing"], ["skipped"], ["duplicate"], ["hooked"], ["crash"]]) {
    assert.equal(await run(names), "inconclusive", names.join(", "));
  }
  assert.equal(await run(["hang"], 150), "inconclusive");
  await writeFile(join(projectRoot, file), "import './missing.mjs';");
  assert.equal(await run(["passes [exact]"]), "inconclusive");
});

test("Oxlint rule contracts distinguish expected fixture diagnostics from source violations", {
  skip: !process.env.UNVIBE_TEST_OXLINT,
}, async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-bind-oxlint-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "verify.json"), JSON.stringify({ categories: { correctness: "off" }, rules: { "no-debugger": "error", "no-restricted-imports": ["error", { paths: ["blocked"] }] } }));
  await writeFile(join(projectRoot, "good.ts"), "export const x = 1;");
  await writeFile(join(projectRoot, "bad.ts"), "import 'blocked';\ndebugger;");
  const base = { id: "lint", executable: process.env.UNVIBE_TEST_OXLINT!, config: "verify.json", rules: ["no-debugger", "no-restricted-imports"], files: ["good.ts", "bad.ts"] };
  const expected = [{ file: "bad.ts", rule: "no-debugger" }, { file: "bad.ts", rule: "no-restricted-imports" }];
  assert.equal(await lint.bindOxlint(base).run({ projectRoot }), "violation");
  assert.equal(await lint.bindOxlint({ ...base, mode: "rule-contract", expected }).run({ projectRoot }), "passed");
  assert.equal(await lint.bindOxlint({ ...base, mode: "rule-contract", expected: expected.slice(0, 1) }).run({ projectRoot }), "violation");
  await writeFile(join(projectRoot, "bad.ts"), "let ===");
  assert.equal(await lint.bindOxlint({ ...base, mode: "rule-contract", expected }).run({ projectRoot }), "inconclusive");
});
