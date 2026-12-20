import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import * as check from "@archeonis/unvibe-verification";
import * as lint from "@archeonis/unvibe-verification/oxlint";

// Contract: spec/check/obligations.uv.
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

test("Oxlint project mode verifies the project's own TypeScript config, plugin rules and globbed files", {
  skip: !process.env.UNVIBE_TEST_OXLINT,
}, async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-bind-oxlint-project-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const { mkdir } = await import("node:fs/promises");
  await mkdir(join(projectRoot, "src"));
  await writeFile(join(projectRoot, "plugin.mjs"), 'export default { meta: { name: "local" }, rules: { "no-foo": { create(context) { return { Identifier(node) { if (node.name === "foo") context.report({ node, message: "no foo" }); } }; } } } };');
  const config = (rules: object) => `export default { categories: { correctness: "off" }, jsPlugins: ["./plugin.mjs"], rules: ${JSON.stringify(rules)} };`;
  await writeFile(join(projectRoot, "oxlint.config.ts"), config({ "no-debugger": "error", "typescript/no-explicit-any": "error", "local/no-foo": "error" }));
  await writeFile(join(projectRoot, "src/a.ts"), "export const a = 1;");
  await writeFile(join(projectRoot, "src/b.ts"), "export const b = 2;");
  const base = { id: "lint", executable: process.env.UNVIBE_TEST_OXLINT!, config: "oxlint.config.ts", project: true as const, files: ["src/**/*.ts"], inputs: ["plugin.mjs"] };
  const run = (options: object = {}) => lint.bindOxlint({ ...base, ...options }).run({ projectRoot });
  assert.equal(await run(), "passed");
  assert.equal(await run({ rules: ["no-debugger", "typescript/no-explicit-any", "local/no-foo"] }), "passed");
  assert.equal(await run({ rules: ["no-debugger"] }), "inconclusive", "the asserted rules must be exactly the active rules");
  assert.deepEqual(lint.bindOxlint(base).files, ["oxlint.config.ts", "src/**/*.ts", "plugin.mjs"]);
  await writeFile(join(projectRoot, "src/b.ts"), "export const foo: any = 2;\ndebugger;");
  assert.equal(await run(), "violation");
  const fixtures = { mode: "rule-contract" as const, files: ["src/a.ts", "src/b.ts"], expected: [
    { file: "src/b.ts", rule: "no-debugger" }, { file: "src/b.ts", rule: "typescript/no-explicit-any" }, { file: "src/b.ts", rule: "local/no-foo" }] };
  assert.equal(await run({ ...fixtures, files: fixtures.files }), "passed");
  assert.equal(await run({ ...fixtures, expected: fixtures.expected.slice(1) }), "violation");
  await writeFile(join(projectRoot, "oxlint.config.ts"), config({ "no-debugger": "warn" }));
  assert.equal(await run(), "inconclusive", "warning-level rules cannot corroborate");
  await writeFile(join(projectRoot, "oxlint.config.ts"), config({ "no-debugger": "off" }));
  assert.equal(await run(), "inconclusive", "an empty rule set proves nothing");
  await writeFile(join(projectRoot, "oxlint.config.ts"), config({ "no-debugger": "error" }));
  await writeFile(join(projectRoot, "src/b.ts"), "// eslint-disable-next-line no-debugger\ndebugger;");
  assert.equal(await run(), "inconclusive", "inline overrides are not accepted");
});
