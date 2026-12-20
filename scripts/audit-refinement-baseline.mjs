import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { parseSpecification } from "@archeonis/unvibe-language";

const root = new URL("../", import.meta.url);
const fixtures = new URL("packages/language/tests/fixtures/refinement-migration/", root);
const read = async (name) => JSON.parse(await readFile(new URL(name, fixtures), "utf8"));
const ledger = await read("deltas.json"), candidate = await read("bundle.json"), annotations = await read("constructive-baseline.json");
const git = (...args) => execFileSync("git", args, {cwd: fileURLToPath(root), encoding: "utf8"});
const baseline = ledger.baseline;
const files = git("ls-tree", "-r", "--name-only", baseline, "packages/language/stdlib", "packages/language/examples")
  .trim().split("\n").filter((path) => path.endsWith(".uv"));
const before = new Map(), beforeFiles = new Map();
const afterFiles = new Map(candidate.files.map((file) => [file.path, file]));
const after = new Map(candidate.files.map((file) => [file.module, file]));
const exact = process.argv.includes("--before-migration");
for (const path of files) {
  const text = git("show", `${baseline}:${path}`);
  if (exact) assert.equal(await readFile(new URL(path, root), "utf8"), text, `${path} must not yet be migrated`);
  const relative = path.slice("packages/language/".length);
  const [{name, declarations, clauses}] = parseSpecification(text, relative).ast.modules;
  const module = { name: name.name, declarations,
    exports: clauses.filter(({kind}) => kind === "provides").flatMap(({names}) => names.map(({name})=>name)) };
  before.set(name.name, module);
  beforeFiles.set(relative, module);
}
assert.equal(beforeFiles.size, 19, "Baseline bundled sources");
assert.equal(afterFiles.size, 15, "Candidate bundled sources");
assert.equal(candidate.files.reduce((sum, file) => sum + file.declarations, 0), 240);
assert.equal(annotations.baseline, baseline);
assert.equal(annotations.files.reduce((sum, file) => sum + file.declarations.length, 0), 112);
assert.match(ledger.candidateChecksumManifestSha256, /^[0-9a-f]{64}$/);
const rowIds = new Set(ledger.changes.map(({check})=>check));
assert.equal(rowIds.size, ledger.changes.length);
const sourceDiff = (from, to) => [...from.keys()].filter((path) => !to.has(path)).sort();
assert.deepEqual(sourceDiff(beforeFiles, afterFiles), ledger.changes.filter(({kind})=>kind==="source-remove").map(({path})=>path).sort());
assert.deepEqual(sourceDiff(afterFiles, beforeFiles), ledger.changes.filter(({kind})=>kind==="source-add").map(({path})=>path).sort());
for (const [module, next] of after) {
  const previous = before.get(module);
  if (!previous) continue;
  const migrated = ledger.changes.filter((row)=>row.module===module);
  assert.deepEqual(previous.exports.filter((name)=>!next.exports.includes(name)).sort(),
    migrated.filter(({kind})=>kind==="export-rename").map(({from})=>from).sort(), `${module} removed exports`);
  assert.deepEqual(next.exports.filter((name)=>!previous.exports.includes(name)).sort(),
    migrated.filter(({kind})=>kind==="export-rename" || kind==="export-add").map(({to})=>to).sort(), `${module} new exports`);
}
for (const row of ledger.changes) {
  const previous = before.get(row.module);
  if (row.kind === "field-rename") {
    const declaration = previous?.declarations.find(({name})=>name.name===row.previousDeclaration);
    assert.equal(declaration?.body.kind,"call");
    const [product, restriction] = declaration.body.arguments;
    assert.equal(product.kind,"product");
    assert.equal(restriction.kind,"call");
    const fields = restriction.arguments[0];
    assert.equal(fields.kind,"set");
    const expected = row.fields.map((name)=>name===row.to ? row.from : name).sort();
    assert.deepEqual(product.fields.map(({label})=>label).sort(),expected,row.check);
    assert.deepEqual(fields.items.map(({value})=>value).sort(),expected,row.check);
  } else if (row.kind === "declaration-rename") {
    assert.ok(previous?.declarations.some(({name})=>name.name===row.from));
    assert.ok(!previous.declarations.some(({name})=>name.name===row.to));
  } else if (row.kind === "source-remove") {
    assert.equal(beforeFiles.get(row.path)?.name,row.module);
  } else if (row.kind === "source-add") {
    assert.equal(afterFiles.get(row.path)?.module,row.module);
  }
}
console.log(`Frozen baseline ${baseline}: ${ledger.changes.length} exact deltas, ${beforeFiles.size} original and ${afterFiles.size} candidate files, 112 original constructive annotations${exact ? "; unmigrated sources verified" : ""}.`);
