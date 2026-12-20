import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import { parseSpecification, parseV8Specification, rules, SpecificationSyntaxError } from "@archeonis/unvibe-language";

for (const [directory, count] of [["stdlib", 13], ["examples", 6]] as const) {
  test(`v8 candidate parser recognizes every bundled ${directory} source`, async () => {
    const root = new URL(`../v8/${directory}/`, import.meta.url);
    const files = (await readdir(root)).filter((file) => file.endsWith(".uv8"));
    assert.equal(files.length, count);
    for (const file of files) {
      const path = `${directory}/${file}`;
      const parsed = parseV8Specification(await readFile(new URL(file, root), "utf8"), path);
      assert.equal(parsed.path, path);
      assert.ok(parsed.declarations.some(({ kind }) => kind === "type"), path);
      assert.ok(parsed.declarations.every(({ kind }) => kind === "module" || kind === "type"), path);
    }
  });
}

test("v8 retains point annotations, record nodes, trivia and UTF-16 spans", () => {
  const file = "demo.uv8";
  const source = `// 😀\nmodule Demo\n  describe "A point"\n  type Entry(x : Int) : product item: Int end product = record item: x end record end type\nend module`;
  const parsed = parseV8Specification(source, file);
  const declaration = parsed.declarations.find(({ name }) => name === "Entry")!;
  const [annotation] = rules(declaration.syntax, "valueExpression");
  const [body] = rules(declaration.syntax, "expression");
  const text = ({ span }: typeof body) => source.slice(span.start.offset, span.end.offset);
  assert.equal(text(annotation), "product item: Int end product");
  assert.equal(text(body), "record item: x end record");
  assert.equal(declaration.description, "A point");
  assert.equal(parsed.comments[0].span.end.offset, "// 😀".length);
});

test("v7 and v8 parsers do not silently accept the other revision's declarations", () => {
  const v7 = "module Demo term F(x : Int) : Int = x end term end module";
  const v8 = "module Demo type F(x : Int) : Int = x end type end module";
  assert.equal(parseSpecification(v7, "demo.uv").declarations[1].kind, "term");
  assert.throws(() => parseV8Specification(v7, "demo.uv8"), SpecificationSyntaxError);
  assert.throws(() => parseSpecification(v8, "demo.uv"), SpecificationSyntaxError);
  assert.throws(() => parseV8Specification("module Demo type T = product a: Int b: Int end product end type end module", "demo.uv8"), SpecificationSyntaxError);
});
