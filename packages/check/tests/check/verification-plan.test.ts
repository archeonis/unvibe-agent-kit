import assert from "node:assert/strict";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { readSpecificationFingerprint, runVerificationPlan } from "@archeonis/unvibe-check";
import { createOxlintAdapter } from "@archeonis/unvibe-check/oxlint";

// Contract: spec/check/verification-plan.uv, Corroborates and AdmitsLint.
async function fixture(t: TestContext) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-plan-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const put = (file: string, contents: string) => writeFile(join(projectRoot, file), contents);
  await put("main.uv", "module Project predicate NoDebug = true end predicate end module");
  const specification = { projectRoot, specification: "main.uv", target: ["Project", "NoDebug"] };
  const reviewedSpecificationFingerprint = await readSpecificationFingerprint(specification);
  const binding = { id: "lint", adapter: "oxlint", reviewedSpecificationFingerprint,
    options: { config: "verify.json", rule: "no-debugger", files: ["actual.ts", "second.ts"] } };
  const obligation = { id: "NO-DEBUG", specification, scope: "Direct debugger statements in the two selected sources", bindings: [binding] };
  return { put, obligation, binding };
}

test("lists obligations with resolved declarations, including unbound, missing and stale evidence", async (t) => {
  const { obligation, binding, put } = await fixture(t);
  const plan = [obligation, { ...obligation, id: "UNBOUND", bindings: [] }];
  const before = await runVerificationPlan(plan, {});
  assert.deepEqual(before.map(({ assessment, bindings }) => [assessment, bindings.map(({ status }) => status)]),
    [["unknown", ["not-run"]], ["unknown", []]]);
  assert.equal(before[1].targetId, '["Project","NoDebug"]');
  await put("main.uv", "// Revised\nmodule Project predicate NoDebug = true end predicate end module");
  const fail = () => assert.fail("adapter called for stale binding");
  const [stale] = await runVerificationPlan(plan, { oxlint: fail });
  assert.equal(stale.bindings[0].status, "stale");
  assert.notEqual(stale.currentFingerprint, binding.reviewedSpecificationFingerprint);
  assert.equal(stale.assessment, "unknown");
  await assert.rejects(runVerificationPlan([obligation, obligation], {}), /duplicate/i);
});

test("combines required results without claiming proof and retains missing declarations", async (t) => {
  const { obligation, binding } = await fixture(t);
  const adapters = {
    oxlint: async () => ({ status: "passed" as const, evidence: { files: 2 } }),
    other: async () => ({ status: "violation" as const, evidence: { edge: "a -> b" } }),
  };
  const [pass, challenged, missing] = await runVerificationPlan([
    obligation,
    { ...obligation, id: "BOTH", bindings: [binding, { ...binding, id: "graph", adapter: "other" }] },
    { ...obligation, id: "MISSING", specification: { ...obligation.specification, target: ["Project", "Missing"] } },
  ], adapters);
  assert.equal(pass.assessment, "corroborated");
  assert.deepEqual(pass.bindings[0].evidence, { files: 2 });
  assert.equal(challenged.assessment, "challenged");
  assert.deepEqual(challenged.bindings.map(({ status }) => status), ["passed", "violation"]);
  assert.equal(missing.assessment, "unknown");
  assert.equal(missing.bindings[0].status, "invalid");
});

test("adapter verifies the local executable's config and file inventory before accepting its report", { skip: process.platform === "win32" }, async (t) => {
  const { obligation, put } = await fixture(t);
  const executable = join(obligation.specification.projectRoot, "project-oxlint");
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
  const adapters = { oxlint: createOxlintAdapter({ executable }) };
  for (const [mode, status] of [["clean", "passed"], ["off", "inconclusive"], ["ignored", "inconclusive"], ["bad-report", "inconclusive"]]) {
    await put("mode", mode);
    const [result] = await runVerificationPlan([obligation], adapters);
    assert.equal(result.bindings[0].status, status, JSON.stringify(result));
  }
});

const externalOxlint = process.env.UNVIBE_TEST_OXLINT;
test("Oxlint corroborates actual sources, finds violations and fails closed on missing coverage", { skip: !externalOxlint }, async (t) => {
  const { obligation, put } = await fixture(t);
  const adapters = { oxlint: createOxlintAdapter({ executable: externalOxlint! }) };
  const run = async () => (await runVerificationPlan([obligation], adapters))[0];
  const config = (severity: string, extra = {}) => JSON.stringify({ categories: { correctness: "off" }, rules: { "no-debugger": severity }, ...extra });
  await put("verify.json", config("error"));
  await put("actual.ts", "export const value = 1;\n");
  await put("second.ts", "export const value = 2;\n");
  const clean = await run();
  assert.equal(clean.assessment, "corroborated", JSON.stringify(clean));
  assert.deepEqual(clean.bindings[0].evidence?.files, ["actual.ts", "second.ts"]);
  await put("actual.ts", "debugger;\n");
  assert.equal((await run()).bindings[0].status, "violation");
  await put("verify.json", config("off"));
  assert.equal((await run()).bindings[0].status, "inconclusive");
  await put("verify.json", config("error", { ignorePatterns: ["actual.ts"] }));
  assert.equal((await run()).bindings[0].status, "inconclusive");
  await put("verify.json", config("error"));
  await put("actual.ts", "// eslint-disable-next-line no-debugger\ndebugger;\n");
  assert.equal((await run()).bindings[0].status, "inconclusive");
  await put("actual.ts", "export const value = ;\n");
  assert.equal((await run()).bindings[0].status, "inconclusive");

  const original = obligation.bindings[0];
  const imports = { ...obligation, bindings: [{ ...original, options: { ...original.options, rule: "no-restricted-imports" } }] };
  await put("actual.ts", 'import "internal";\n');
  await put("verify.json", JSON.stringify({ categories: { correctness: "off" }, rules: { "no-restricted-imports": ["error", { paths: ["internal"] }] } }));
  assert.equal((await runVerificationPlan([imports], adapters))[0].bindings[0].status, "violation");
});
