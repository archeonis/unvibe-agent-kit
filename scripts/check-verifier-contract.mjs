import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadModel, verifySelection } from "@archeonis/unvibe-language";

const contract = await readFile(new URL("../REFINEMENT-VERIFIER-CONTRACT.md", import.meta.url), "utf8");
const text = /```uv\n([\s\S]+?)```/.exec(contract)?.[1];
assert.ok(text, "Missing static claim fixtures");
const result = await loadModel({ roots: [{ id: "static-fixture.uv", text }], resolver: {
  async byPath() { return undefined; },
  async byModule() { return []; },
} });
assert.equal(result.status, "loaded", JSON.stringify(result));
for (const name of ["LayerBoundaries", "NoDebugger", "NoHttpImport"]) {
  const report = verifySelection(result.model.specification, {
    target: ["StaticFixture", name], judgment: "point-contract",
  });
  assert.equal(report.status, "verified", JSON.stringify(report));
}
console.log("Three documented static claim fixtures form and satisfy their point contracts.");
