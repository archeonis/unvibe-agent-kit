import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseSpecification, SpecificationSyntaxError } from "@archeonis/unvibe-language";

const parse = (source: string) => parseSpecification(source, "demo.uv");

test("the syntax skill's examples illustrate parser acceptance and rejection", () => {
  const guide = readFileSync(new URL("../../agents/skills/unvibe-syntax/references/syntax.md", import.meta.url), "utf8");
  const examples = [...guide.matchAll(/^```(uv|uv-invalid)\r?\n([\s\S]*?)^```\r?$/gm)];
  assert.ok(examples.some(([, kind]) => kind === "uv"), "No valid syntax examples");
  assert.ok(examples.some(([, kind]) => kind === "uv-invalid"), "No invalid syntax examples");
  for (const [, kind, source] of examples) {
    if (kind === "uv") assert.doesNotThrow(() => parse(source), source);
    else assert.throws(() => parse(source), SpecificationSyntaxError, source);
  }
});

test("parse v7 declarations, imports, metadata and source-order identities", () => {
  const source = `// 😀\r\nimport "./support.uv"\nimport Core.*
  describe "A demo"
  module Demo
    description "A bound"
    type Bound = Restricted(Int, x => x < 5) end type
    term One:Bound = 1 end term
    predicate Valid(x:Bound) = x>0 end predicate
    refinement R abstract: Int concrete: Bound abstraction concrete end abstraction end refinement
  end module
  /* another module */ module Other end module`;
  const doc = parse(source);
  assert.deepEqual(doc.imports.map((imp) => "path" in imp ? imp.path : imp.module), ["./support.uv", "Core"]);
  assert.deepEqual(doc.declarations.map(({ kind, segments, description }) => [kind, segments, description]), [
    ["module", ["Demo"], "A demo"], ["type", ["Demo", "Bound"], "A bound"],
    ["term", ["Demo", "One"], undefined], ["predicate", ["Demo", "Valid"], undefined],
    ["refinement", ["Demo", "R"], undefined], ["module", ["Other"], undefined],
  ]);
  assert.deepEqual(doc.comments.map(({ type, text }) => [type, text]), [["LINE_COMMENT", "// 😀"], ["BLOCK_COMMENT", "/* another module */"]]);
  assert.deepEqual(doc.imports[0].span.start, { offset: source.indexOf('"./support.uv"'), line: 2, column: 8 });
});

test("reject removed declarations, invalid token spelling and incomplete input", () => {
  for (const source of [
    "external module X adapter: \"x\" end external module",
    ...["operation", "typestate", "session", "role", "composition", "constraint", "law"].map((form) => `module X ${form} Item end ${form} end module`),
    "module X type T int where self < 5 end type end module",
    "module X provides Y:Int end provides type Y = Int end type end module",
    "module X type T = 05 end type end module",
    'module X term T:String = "\\x" end term end module',
    "module X type T = Int end type",
    "module X predicate P = 0 < 1 < 2 end predicate end module",
    "module X end module garbage",
  ]) assert.throws(() => parse(source), SpecificationSyntaxError, source);
});
