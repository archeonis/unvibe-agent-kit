import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { compileDeclaration, loadSpecification } from "@archeonis/unvibe-language";

const projectRoot = fileURLToPath(new URL("../packages/language/", import.meta.url));
const entries = (await Promise.all(["stdlib", "examples"].map(async (dir) =>
  (await readdir(join(projectRoot, dir))).filter((name) => name.endsWith(".uv")).sort().map((name) => `${dir}/${name}`),
))).flat();
const spec = await loadSpecification({ projectRoot, specification: entries });
const expected = JSON.parse(await readFile(join(projectRoot, "tests/fixtures/refinement-migration/bundle.json"), "utf8"));
if (process.argv.includes("--strict")) {
  const actual = spec.files.flatMap(({ path, ast }) => ast.modules.map((module) => ({
    path, module: module.name.name, declarations: module.declarations.length,
    exports: spec.exports.filter(({ moduleId }) => moduleId === module.id).map(({ name }) => name).sort(),
  })));
  const byPath = (a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
  const observationModules = JSON.parse(await readFile(join(projectRoot, "tests/fixtures/plugin-stdlib-inventory.json"), "utf8"));
  assert.deepEqual(actual.sort(byPath), [...expected.files, ...observationModules].sort(byPath));
}
const rows = new Map();
for (const { path, ast } of spec.files) for (const module of ast.modules) for (const declaration of module.declarations) {
  const name = `${module.name.name}.${declaration.name.name}`;
  const result = compileDeclaration(spec, declaration.id);
  rows.set(name, { path, name, result });
}

const selection = JSON.parse(await readFile(join(projectRoot, "reference/verification-selections.json"), "utf8"));
const subjects = selection.selection.truthClaims.map(({ symbol }) => symbol);
console.log("file\tdeclaration\tformation\tdiagnostic");
for (const { path, name, result } of [...rows.values()].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
  const message = "reason" in result ? `${result.span.file}:${result.span.start.line}:${result.span.start.column}: ${result.reason}` : "-";
  console.log([path, name, result.kind, message].join("\t"));
}
for (const name of subjects) {
  const subject = rows.get(name);
  if (!subject) throw new Error(`Unknown selection ${name}`);
  console.error(`Selection ${name}: ${subject.result.kind}; not evaluated in formation inventory`);
}
const formed = [...rows.values()].filter(({ result }) => result.kind === "formed").length;
console.error(`${formed}/${rows.size} bundled declarations formed`);
if (process.argv.includes("--strict") && formed !== rows.size) process.exitCode = 1;
