import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { loadSpecification, type Expression } from "@archeonis/unvibe-language";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const fixtures = new URL("fixtures/refinement-migration/", import.meta.url);
const read = async (path: string) => JSON.parse(await readFile(new URL(path, fixtures), "utf8"));
const { changes } = await read("deltas.json");
const { files } = await read("bundle.json");
const spec = await loadSpecification({projectRoot, specification: files.map(({path}: {path:string}) => path)});
const modules = new Map(spec.files.flatMap(({ast})=>ast.modules.map((m)=>[m.name.name,m])));
const bundled = new Set(spec.files.map(({path})=>path));

function resultRecords(expr: Expression): readonly (readonly string[])[] {
  if (expr.kind === "record") return [expr.fields.map(({label})=>label).sort()];
  if (expr.kind === "let") return resultRecords(expr.body);
  if (expr.kind === "match") return expr.cases.flatMap(({body})=>resultRecords(body));
  return [];
}

test("delta-by-delta check of candidate library and example migration", async (t) => {
  assert.equal(new Set(changes.map(({check}: {check:string})=>check)).size, changes.length);
  for (const delta of changes) await t.test(delta.check, async () => {
    assert.equal(delta.owner,"04");
    const module = modules.get(delta.module);
    if (delta.kind === "source-remove") {
      assert.equal(module,undefined);
      assert.ok(!bundled.has(delta.path));
      await assert.rejects(stat(join(projectRoot,delta.path)),{code:"ENOENT"});
      return;
    }
    assert.ok(module);
    if (delta.kind === "source-add") {
      const file = spec.files.find(({path})=>path===delta.path);
      assert.ok(file?.ast.modules.includes(module));
      return;
    }
    const declarations = new Map(module.declarations.map((d)=>[d.name.name,d]));
    const exports = new Set(spec.exports.filter(({moduleId})=>moduleId===module.id).map(({name})=>name));
    if (delta.kind === "export-add" || delta.kind === "export-rename" || delta.kind === "declaration-rename") {
      assert.ok(declarations.has(delta.to));
      assert.ok(!declarations.has(delta.from));
      if (delta.kind !== "declaration-rename") {
        assert.ok(exports.has(delta.to));
        assert.ok(!exports.has(delta.from));
      }
      return;
    }
    assert.equal(delta.kind,"field-rename");
    const declaration = declarations.get(delta.declaration);
    assert.equal(declaration?.body.kind,"call");
    const [product, restriction] = declaration.body.arguments;
    assert.equal(product.kind,"product");
    assert.equal(restriction.kind,"call");
    const fields = restriction.arguments[0];
    assert.equal(fields.kind,"set");
    assert.ok(fields.items.every((item)=>item.kind==="string"));
    const expected = [...delta.fields].sort();
    assert.deepEqual(product.fields.map(({label})=>label).sort(),expected);
    assert.deepEqual(fields.items.map((item)=>item.kind==="string" && item.value).sort(),expected);
    assert.ok(expected.includes(delta.to) && !expected.includes(delta.from));
    const example = modules.get("HandshakeExample")!.declarations.find(({name})=>name.name===delta.example)!;
    assert.deepEqual(resultRecords(example.body),[expected]);
  });
});
