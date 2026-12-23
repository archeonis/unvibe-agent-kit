import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripVTControlCharacters } from "node:util";

const path = process.argv[2];
const reportJson = process.argv[3];
assert.ok(path && (reportJson === undefined || reportJson === "--stdlib-json") && !process.argv[4], "Expected a workspace test log path and optional --stdlib-json");
const log = stripVTControlCharacters(await readFile(path, "utf8"));
const results = [...log.matchAll(/^ℹ (tests|pass|fail|skipped|todo|cancelled) (\d+)\s*$/gm)];
const summaries = [];
for (const [, kind, count] of results) {
  if (kind === "tests") summaries.push(new Map());
  const summary = summaries.at(-1);
  assert.ok(summary && !summary.has(kind), `Duplicate or misplaced test statistic: ${kind}`);
  summary.set(kind, Number(count));
}
assert.equal(summaries.length, 5, "Missing or duplicated workspace test suites (Language, CLI, Verification, Pi plugin, scenarios)");
for (const summary of summaries) {
  assert.ok(summary.get("tests") > 0);
  assert.equal(summary.get("pass"), summary.get("tests"));
  for (const kind of ["fail", "skipped", "todo", "cancelled"]) assert.equal(summary.get(kind), 0, `Unexpected or missing ${kind} count`);
}
assert.match(log, /^Acceptance inventory passed:/m, "Missing semantic acceptance inventory");
console.log(`No-skip gate passed: ${summaries.reduce((n, summary) => n + summary.get("tests"), 0)} tests across ${summaries.length} suites.`);
const { auditStdlibVerification } = await import("./audit-stdlib-verification.mjs");
const report = await auditStdlibVerification(log);
if (reportJson) console.log(JSON.stringify(report,null,2));
