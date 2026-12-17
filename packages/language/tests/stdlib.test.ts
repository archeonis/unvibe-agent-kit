import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { selectDeclaration, validateProject } from "@archeonis/unvibe-language";

const root = new URL("../", import.meta.url);
const modules = ["Architecture", "Behavior", "Collection", "Composition", "Graph", "Operation", "Quality", "Relation", "Role", "Session", "Source", "Strings"];

test("all v7 standard library modules and examples parse and link as ordinary source", async () => {
  const library = (await readdir(new URL("stdlib/", root))).sort();
  assert.deepEqual(library, modules.map((name) => `${name.toLowerCase()}.uv`));
  const examples = (await readdir(new URL("examples/", root))).sort();
  assert.deepEqual(examples, ["account.uv", "choice.uv", "component.uv", "core.uv", "handshake.uv", "quality.uv"]);
  const entries = [...library.map((file) => `stdlib/${file}`), ...examples.map((file) => `examples/${file}`)];
  const projectRoot = fileURLToPath(root);
  const spec = await validateProject({ projectRoot, entries });
  assert.equal(spec.entries.length, 18);
  for (const name of modules) {
    const entry = `stdlib/${name.toLowerCase()}.uv`;
    assert.equal(selectDeclaration(spec, { module: [name] }, entry).target.kind, "module");
  }
  for (const entry of entries) await validateProject({ projectRoot, entries: [entry] });
});
