import assert from "node:assert/strict";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { bindOxlint } from "@archeonis/unvibe-verification/oxlint";

// Contract: spec/check/obligations.uv, AdmitsSelectedObservation.
async function project(t: TestContext) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-oxlint-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const put = (file: string, contents: string) => writeFile(join(projectRoot, file), contents);
  return { projectRoot, put };
}
const binding = (executable: string, extra: object = {}) =>
  bindOxlint({ id: "lint", executable, config: "verify.json", rule: "no-debugger", files: ["actual.ts", "second.ts"], ...extra });

test("the binding verifies the local executable's config and file inventory before accepting its report", { skip: process.platform === "win32" }, async (t) => {
  const { projectRoot, put } = await project(t);
  const executable = join(projectRoot, "project-oxlint");
  await put("verify.json", '{"categories":{"correctness":"off"},"rules":{"no-debugger":"error"}}');
  await put("actual.ts", "export {};\n");
  await put("second.ts", "export {};\n");
  await put("project-oxlint", `#!${process.execPath}
const { readFileSync } = require("node:fs");
const mode = readFileSync("mode", "utf8");
const args = process.argv.slice(2);
if (args.includes("--version")) console.log("Version: 1.98.0");
else if (args.includes("--print-config")) console.log(JSON.stringify({ rules: { "no-debugger": mode === "off" ? "allow" : "deny" } }));
else if (args.includes("--debug=files")) console.log(mode === "ignored" ? "second.ts" : "actual.ts\\nsecond.ts");
else if (mode === "bad-report") console.log("{}");
else console.log(JSON.stringify({ diagnostics: [], number_of_files: 2, number_of_rules: 1 }));
`);
  await chmod(executable, 0o755);
  for (const [mode, outcome] of [["clean", "passed"], ["off", "inconclusive"], ["ignored", "inconclusive"], ["bad-report", "inconclusive"]]) {
    await put("mode", mode);
    assert.equal(await binding(executable).run({ projectRoot }), outcome, mode);
  }
  assert.throws(() => binding("relative/oxlint"), /absolute path/);
  assert.equal(await binding(join(projectRoot, "missing")).run({ projectRoot }), "inconclusive");
});

test("Oxlint finds violations and fails closed on missing coverage, overrides and parse errors", { skip: !process.env.UNVIBE_TEST_OXLINT }, async (t) => {
  const { projectRoot, put } = await project(t);
  const run = (extra: object = {}) => binding(process.env.UNVIBE_TEST_OXLINT!, extra).run({ projectRoot });
  const config = (severity: string, extra = {}) => JSON.stringify({ categories: { correctness: "off" }, rules: { "no-debugger": severity }, ...extra });
  await put("verify.json", config("error"));
  await put("actual.ts", "export const value = 1;\n");
  await put("second.ts", "export const value = 2;\n");
  assert.equal(await run(), "passed");
  await put("actual.ts", "debugger;\n");
  assert.equal(await run(), "violation");
  await put("verify.json", config("off"));
  assert.equal(await run(), "inconclusive");
  await put("verify.json", config("error", { ignorePatterns: ["actual.ts"] }));
  assert.equal(await run(), "inconclusive");
  await put("verify.json", config("error"));
  await put("actual.ts", "// eslint-disable-next-line no-debugger\ndebugger;\n");
  assert.equal(await run(), "inconclusive");
  await put("actual.ts", "export const value = ;\n");
  assert.equal(await run(), "inconclusive");
  await put("actual.ts", 'import "internal";\n');
  await put("verify.json", JSON.stringify({ categories: { correctness: "off" }, rules: { "no-restricted-imports": ["error", { paths: ["internal"] }] } }));
  assert.equal(await run({ rule: "no-restricted-imports" }), "violation");
});
