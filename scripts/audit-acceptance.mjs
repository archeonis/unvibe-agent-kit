import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadSpecification } from "@archeonis/unvibe-language";

const language = new URL("../packages/language/", import.meta.url);
const fixture = new URL("tests/fixtures/refinement-migration/", language);
const read = async (path) => JSON.parse(await readFile(new URL(path, fixture), "utf8"));
const expected = await read("acceptance.json"), bundle = await read("bundle.json"), deltas = await read("deltas.json");
const spec = await loadSpecification({projectRoot: fileURLToPath(language), specification: bundle.files.map(({path}) => path)});
const declarations = spec.files.flatMap(({ast}) => ast.modules.flatMap((module) => module.declarations.map(({name}) => `${module.name.name}.${name.name}`)));
assert.deepEqual(declarations.sort(), Object.keys(expected.declarations).sort(), "Every declaration must be classified");
const selections = Object.entries(expected.declarations).flatMap(([name, value]) => {
  if (value === "formation-only") return [];
  assert.ok(value.assumptions.trim(), `${name} requires assumptions`);
  assert.ok(value.checks.length, `${name} requires executable checks`);
  return value.checks;
});
const migration = deltas.changes.map(({check}) => check);
const termination = ["recursion/dense-matrix-oracle"];
const behavioral = ["refinement/behavior-input-preservation", "refinement/assignment-is-not-refinement"];
const prerequisiteChecks = ["refinement/scoped-quotation-preserves-prerequisites"];
const catalogChecks = ["refinement/scoped-universe-requires-catalog"];
const required = [...expected.registry, ...selections, ...migration, ...termination, ...behavioral, ...prerequisiteChecks, ...catalogChecks];
assert.equal(new Set(required).size, required.length, "Duplicate required acceptance ID");
const run = spawnSync(process.execPath, ["--test", "--test-reporter=tap", ...["equivalence", "registry", "semantic-acceptance", "semantics", "link", "migration-deltas", "size-change", "refinement-library"].map((file) => `tests/${file}.test.ts`)],
  {cwd: fileURLToPath(language), encoding: "utf8", maxBuffer: 8 * 1024 * 1024});
assert.equal(run.status, 0, (run.stdout ?? "") + (run.stderr ?? ""));
assert.doesNotMatch(run.stdout, /^\s*ok \d+ - .* # (?:SKIP|TODO)/im, "No skipped or todo acceptance tests");
assert.match(run.stdout, /^# skipped 0$/m);
const passed = [...run.stdout.matchAll(/^\s*ok \d+ - (.+)$/gm)].map(([,name]) => name);
for (const name of required) assert.equal(passed.filter((id) => id === name).length, 1, `Missing or duplicated executable acceptance check: ${name}`);
const seenRegistry = passed.filter((name) => /^(?:registry|selection|migration|recursion|refinement)\//.test(name));
assert.deepEqual(seenRegistry.sort(), [...required].sort(), "Runnable registry cases must be listed in the gate");
for (let index = 1; index <= expected.minimumCases; index++) {
  assert.equal(passed.filter((name) => name.startsWith(`semantics §12/${index}:`)).length, 1, `Missing or duplicated normative case ${index}`);
}
assert.equal(passed.filter((name) => name.startsWith("semantics §12/")).length, expected.minimumCases);
console.log(`Acceptance inventory passed: ${expected.minimumCases} normative cases, ${expected.registry.length} registry boundaries, ${selections.length} executable selections, ${migration.length} exact deltas, ${termination.length} independent termination oracle, ${behavioral.length} behavioral distinctions, ${prerequisiteChecks.length} quotation prerequisite check, ${catalogChecks.length} scoped catalog check, and ${declarations.length} classified declarations.`);
