import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import fc from "fast-check";
import { parseSpecification, parseSpecificationFile } from "@archeonis/unvibe-language";

const identifier = fc.nat().map((n) => `D${n}`);

test("declaration AST distinguishes annotations, lexical binders, postfix chains and precedence", () => {
  fc.assert(fc.property(identifier, fc.nat(), fc.nat(), fc.string(), (name, a, b, label) => {
    const source = `module M type ${name}(x:Int): point Int = let y = ${a} + x * ${b} in f(y, (i, acc) => i + acc).${JSON.stringify(label)}[x] end type end module`;
    const parsed = parseSpecification(source, "generated.uv");
    const [module] = parsed.ast.modules;
    const [decl] = module.declarations;
    assert.equal(decl.name.name, name);
    assert.equal(decl.id, parsed.declarations[1].id);
    assert.equal(decl.parameters[0].name.name, "x");
    assert.equal(decl.result?.kind, "point");
    assert.equal(decl.result.domain.kind, "identifier");
    assert.equal(source.slice(decl.result.span.start.offset, decl.result.span.end.offset), ": point Int");
    const { body } = decl;
    assert.equal(body.kind, "let");
    assert.equal(body.value.kind, "binary");
    assert.equal(body.value.operator, "+");
    assert.equal(body.value.left.kind, "integer");
    assert.equal(body.value.left.digits, String(a));
    assert.equal(body.value.right.kind, "binary");
    assert.equal(body.value.right.operator, "*");
    assert.equal(body.body.kind, "index");
    const projection = body.body.base;
    assert.equal(projection.kind, "projection");
    assert.equal(projection.label, label);
    assert.equal(source.slice(projection.labelSpan.start.offset, projection.labelSpan.end.offset), JSON.stringify(label));
    assert.equal(projection.base.kind, "call");
    const binder = projection.base.arguments[1];
    assert.equal(binder.kind, "binder");
    assert.deepEqual(binder.parameters.map(({ name }) => name), ["i", "acc"]);
  }));
});

test("annotation-syntax: the result kind and span do not affect parameter domains", () => {
  const source = `module M type A(x:Int) = x end type type B(x:Int): Int = Int end type type C(x:Int): point Int = x end type end module`;
  const [a, b, c] = parseSpecification(source, "annotations.uv").ast.modules[0].declarations;
  assert.deepEqual([a.result?.kind, b.result?.kind, c.result?.kind], [undefined, "inclusion", "point"]);
  for (const [declaration, annotation] of [[b, ": Int"], [c, ": point Int"]] as const) {
    assert.equal(declaration.result?.domain.kind, "identifier");
    const { start, end } = declaration.result.span;
    assert.equal(source.slice(start.offset, end.offset), annotation);
  }
  for (const declaration of [a, b, c]) assert.equal(declaration.parameters[0].domain.kind, "identifier");
  assert.throws(() => parseSpecification(`module M type point = Int end type end module`, "reserved.uv"));
});

test("extension-rejection: the candidate suffix is not a loader mode", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-extension-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, "main.uv8"), "module M end module");
  await assert.rejects(parseSpecificationFile(join(root, "main.uv8")), /must use the .uv extension/);
});

test("file parser follows one entry's import closure and exposes AST and resolved references", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-ast-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "nested"));
  const entry = join(root, "nested", "main.uv");
  await writeFile(join(root, "unrelated.uv"), "not parseable");
  await fc.assert(fc.asyncProperty(identifier, fc.nat(), async (name, n) => {
    await writeFile(entry, `import "../dep.uv" module Main requires Dep.${name} end requires type Result: point Int = Dep.${name} end type end module`);
    await writeFile(join(root, "dep.uv"), `import Tail.* module Dep requires Tail.Value end requires provides ${name} end provides type ${name}: point Int = Tail.Value end type end module`);
    await writeFile(join(root, "tail.uv"), `module Tail provides Value end provides type Value: point Int = ${n} end type end module`);
    const graph = await parseSpecificationFile("nested/main.uv", { projectRoot: root, moduleSources: new Map([["Tail", "tail.uv"]]) });
    assert.deepEqual(graph.entries, ["nested/main.uv"]);
    assert.deepEqual(graph.files.map(({ path }) => path).sort(), ["dep.uv", "nested/main.uv", "tail.uv"]);
    const [main] = graph.files.find(({ path }) => path === graph.entry)!.ast.modules;
    const [dep] = graph.files.find(({ path }) => path === "dep.uv")!.ast.modules;
    const body = main.declarations[0].body;
    assert.equal(body.kind, "projection");
    assert.equal(body.label, name);
    assert.ok(graph.references.some(({ targetId, span }) => targetId === dep.declarations[0].id && span.start.offset === body.span.start.offset && span.file === body.span.file));
  }), { numRuns: 20 });
  await assert.rejects(parseSpecificationFile(entry), /escapes project root/);
  await writeFile(entry, "module Main end module");
  assert.equal((await parseSpecificationFile(entry)).entry, "main.uv");
});
