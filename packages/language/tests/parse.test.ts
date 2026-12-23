import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import pluginSources from "./fixtures/plugin-stdlib-inventory.json" with { type: "json" };
import fc from "fast-check";
import { parseSpecification, rules, SpecificationSyntaxError, type Position, type SyntaxNode, type TokenNode } from "@archeonis/unvibe-language";

const file = "generated.uv";
const identifier = fc.nat().map((n) => `Symbol${n}₀`);
const text = fc.array(fc.constantFrom("a", "\"", "\\", "😀", "\uD800", "\r", "\n", "\t", "\u0000", "é"), { maxLength: 12 }).map((xs) => xs.join(""));
const leaf = fc.oneof(fc.nat().map(String), text.map((value) => JSON.stringify(value)), identifier, fc.constantFrom("true", "false", "null", "unit", "Int", "U₀")).map((s) => [s]);
const separators = fc.constantFrom(" ", "\t", "\r", "\r\n", "\n", "/* 😀 */", " \t// comment 😀\r\n", "\n// side note\r");
const wrap = (expr: string[]) => ["(", ...expr, ")"];
const around = (expr: string[]) => ["module", "Demo", "type", "Item", "=", ...expr, "end", "type", "end", "module"];
const lexemes = (node: SyntaxNode): TokenNode[] => node.kind === "token" ? [node] : node.children.flatMap(lexemes);
function position(source: string, offset: number): Position {
  const lines = source.slice(0, offset).split(/\r\n|\r|\n/);
  return { offset, line: lines.length, column: lines.at(-1)!.length + 1 };
}
function assertTape(words: readonly string[], gaps: readonly string[]) {
  const source = gaps[0] + words.map((word, i) => word + gaps[(i + 1) % gaps.length]).join("");
  const document = parseSpecification(source, file);
  const tokens = lexemes(document.syntax);
  assert.deepEqual(tokens.map(({ text }) => text), words);
  for (const token of [...tokens, ...document.trivia].sort((a, b) => a.span.start.offset - b.span.start.offset)) {
    assert.equal(token.span.file, file);
    assert.deepEqual(token.span.start, position(source, token.span.start.offset));
    assert.deepEqual(token.span.end, position(source, token.span.end.offset));
    assert.equal(source.slice(token.span.start.offset, token.span.end.offset), token.text);
  }
  const tape = [...tokens, ...document.trivia].sort((a, b) => a.span.start.offset - b.span.start.offset);
  let offset = 0;
  for (const token of tape) {
    assert.equal(token.span.start.offset, offset);
    offset = token.span.end.offset;
  }
  assert.equal(offset, source.length);
  assert.deepEqual(document.comments, document.trivia.filter(({ type }) => type !== "WS"));
  return document;
}

// The source generator supplies token boundaries independently of the parser. Each production is
// exercised on every run; only its leaves and trivia vary. No semantic assumptions constrain it.
function productions(a: string[], b: string[]): [string, string[]][] {
  const x = wrap(a), y = wrap(b);
  return [
    ["letExpression", ["let", "x", "=", "if", ...x, "then", ...x, "else", ...y, "in", ...y]],
    ["ifExpression", ["if", ...x, "then", ...x, "else", ...y]],
    ["iffExpression", [...x, "iff", ...y]], ["implication", [...x, "implies", "if", ...x, "then", ...y, "else", ...x]],
    ["disjunction", [...x, "or", ...y]], ["conjunction", [...x, "and", ...y]], ["negation", ["not", ...x]],
    ...[...["=", "!=", "<", "<=", ">", ">=", "in"].map((op) => [op]), ["not", "in"], ["belongs", "to"], ["not", "belongs", "to"]]
      .map((op): [string, string[]] => ["comparison", [...x, ...op, ...y]]),
    ...["union", "intersection", "difference"].map((op): [string, string[]] => ["collectionExpression", [...x, op, ...y]]),
    ...["+", "-", "++"].map((op): [string, string[]] => ["additive", [...x, op, ...y]]),
    ["multiplicative", [...x, "*", ...y]], ["unary", ["-", ...x]],
    ["postfix", ["M", ".", "family", "(", "x", "=>", ...x, ",", "(", "i", ",", "acc", ")", "=>", ...y, ")", ".", '"record"', "[", ...y, "]"]],
    ["productBlock", ["product", "a", ":", ...x, ",", "unit", ":", ...y, "end", "product"]],
    ["recordBlock", ["record", '"a"', ":", ...x, ",", "b", ":", ...y, "end", "record"]],
    ["sumBlock", ["sum", '"Case"', ":", ...x, ",", "Other", ":", ...y, "end", "sum"]],
    ["recursiveType", ["recursive", "X", ".", ...x]],
    ["setLiteral", ["set", "[", ...x, ",", ...y, "]"]], ["listLiteral", ["[", ...x, ",", ...y, "]"]],
    ["mapBlock", ["map", ...x, "->", ...y, ",", ...y, "->", ...x, "end", "map"]],
    ["collectBlock", ["collect", "list", "x", "in", ...x, ",", '"Tag"', "(", "v", ")", "matches", ...y, "where", ...x, "yield", ...y, "end", "collect"]],
    ["collectBlock", ["collect", "map", "x", "in", ...x, "yield", ...x, "->", ...y, "end", "collect"]],
    ["collectBlock", ["collect", "set", "x", "in", ...x, "yield", ...x, "end", "collect"]],
    ["matchBlock", ["match", ...x, "case", "A", "(", "a", ")", "then", ...x, "end", "case", "case", '"B"', "then", ...y, "end", "case", "end", "match"]],
    ["forallBlock", ["forall", "x", ":", ...x, ",", "y", "in", ...y, "where", ...x, "end", "forall"]],
    ["existsBlock", ["exists", "x", "in", ...y, "where", ...x, "end", "exists"]],
  ];
}
const nested = fc.array(fc.nat(), { maxLength: 4 }).chain((indices) => fc.tuple(leaf, leaf).map(([a, b]) =>
  indices.reduce((expr, index) => {
    const forms = productions(expr, b);
    return forms[index % forms.length][1];
  }, a)));
function containsRule(node: SyntaxNode, name: string): boolean {
  return node.kind === "rule" && (node.rule === name || node.children.some((child) => containsRule(child, name)));
}

test("grammar productions preserve generated tokens and trivia with exact source positions", () => {
  fc.assert(fc.property(nested, leaf, fc.array(separators, { minLength: 1, maxLength: 16 }), (a, b, gaps) => {
    for (const [rule, expr] of productions(a, b)) {
      const doc = assertTape(around(expr), gaps);
      assert.ok(containsRule(doc.declarations[1].syntax, rule), rule);
    }
  }), { numRuns: 35 });
});

test("module projection retains independent names, import selectors, annotations and decoded texts", () => {
  fc.assert(fc.property(identifier, identifier, identifier, text, text, fc.boolean(), (module, member, imported, description, payload, annotated) => {
    const words = ["import", JSON.stringify(payload + ".uv"), "import", imported, ".", "*", "describe", JSON.stringify(description), "module", module,
      "requires", imported, ".", member, imported, ".", "*", "end", "requires", "provides", member, "end", "provides",
      "describe", JSON.stringify(description), "type", member, "(", "x", ":", "Int", ")", ...(annotated ? [":", "String"] : []), "=", JSON.stringify(payload), "end", "type", "end", "module"];
    const doc = assertTape(words, [" \r\n", "/* 😀 */"]);
    assert.deepEqual(doc.imports.map((imp) => "path" in imp ? imp.path : imp.module), [payload + ".uv", imported]);
    assert.deepEqual(doc.declarations.map(({ segments, description: docText }) => [segments, docText]), [[[module], description], [[module, member], description]]);
    const syntax = doc.declarations[1].syntax;
    assert.equal(rules(syntax, "valueExpression").length, Number(annotated));
    assert.equal(lexemes(rules(syntax, "expression")[0])[0].value, payload);
  }));
});

test("mixed arithmetic and logic retain their precedence", () => {
  fc.assert(fc.property(fc.tuple(fc.nat(), fc.nat(), fc.nat(), fc.nat()), ([a, b, c, d]) => {
    const doc = parseSpecification(`module Demo type Claim = ${a} + ${b} * ${c} > ${d} and not Never or Unit end type end module`, file);
    const find = (node: SyntaxNode, kind: string): SyntaxNode | undefined => {
      if (node.kind !== "rule") return undefined;
      if (node.rule === kind && node.children.length > 1) return node;
      return node.children.map((child) => find(child, kind)).find(Boolean);
    };
    const body = rules(doc.declarations[1].syntax, "expression")[0];
    const operatorNodes = ["multiplicative", "additive", "comparison", "conjunction", "disjunction"].map((rule) => find(body, rule)!);
    // Their token ranges are strictly nested from the product to the entire formula.
    let last = 0;
    for (const [index, rule] of operatorNodes.entries()) {
      const count = lexemes(rule).length;
      if (index === 0) assert.deepEqual(lexemes(rule).map(({ text }) => text), [String(b), "*", String(c)]);
      assert.ok(count > last);
      last = count;
    }
  }));
});

test("rejects malformed input and legacy declaration syntax with a located error", () => {
  fc.assert(fc.property(identifier, fc.nat(), fc.constantFrom("term", "predicate", "refinement"), (name, value, legacy) => {
    const inputs = [
      `module ${name} ${legacy} Old = Int end ${legacy} end module`,
      `module ${name} type T = product a: Int b: Int end product end type end module`,
      `module ${name} type T = exact product a: Int end product end type end module`,
      `module ${name} type T = ${value} iff Unit iff Never end type end module`,
      `module ${name} type T = 0${value} end type end module`,
      `module ${name} type T = "\\x" end type end module`,
      `module ${name} type T = ${value} end type`,
      `module ${name} end module @`,
    ];
    for (const input of inputs) assert.throws(() => parseSpecification(input, file), (error) =>
      error instanceof SpecificationSyntaxError && error.span.file === file && error.span.start.offset <= input.length && error.span.end.offset >= error.span.start.offset, input);
    const formerKeyword = assertTape(["module", name, "type", legacy, "=", "record", legacy, ":", "unit", "end", "record", "end", "type", "end", "module"], [" "]);
    assert.equal(formerKeyword.declarations[1].name, legacy);
    const invalidToken = `/* 😀 */\rmodule ${name} end module @`;
    assert.throws(() => parseSpecification(invalidToken, file), (error) => error instanceof SpecificationSyntaxError &&
      error.span.start.offset === invalidToken.indexOf("@") && error.span.start.line === 2);
    const truncated = `/* 😀 */\r\nmodule ${name} end`;
    assert.throws(() => parseSpecification(truncated, file), (error) => error instanceof SpecificationSyntaxError &&
      error.span.start.offset === truncated.length && error.span.start.line === 2);
  }));
});

test("empty programs retain trivia and integer tokens never lose precision", () => {
  fc.assert(fc.property(fc.array(separators, { minLength: 1, maxLength: 16 }), fc.bigInt({ min: 2n ** 54n, max: 2n ** 1024n }), (gaps, n) => {
    const empty = parseSpecification(gaps.join(""), file);
    assert.deepEqual(empty.declarations, []);
    assert.equal(empty.trivia.map(({ text }) => text).join(""), gaps.join(""));
    const digits = n.toString();
    const doc = assertTape(around([digits]), gaps);
    const [token] = lexemes(rules(doc.declarations[1].syntax, "expression")[0]);
    assert.equal(token.type, "INTEGER");
    assert.equal(token.value, digits);
  }));
});

test("parser accepts every bundled source in arbitrary order", async () => {
  const contents = await Promise.all(["stdlib", "examples"].map(async (dir) => {
    const files = (await readdir(new URL(`../${dir}/`, import.meta.url))).filter((name) => name.endsWith(".uv"));
    return Promise.all(files.map(async (name) => {
      const path = `${dir}/${name}`;
      return { path, source: await readFile(new URL(`../${path}`, import.meta.url), "utf8") };
    }));
  }));
  const sources = contents.flat();
  assert.equal(sources.length, 15 + pluginSources.length);
  for (const { path } of pluginSources) assert.ok(sources.some((source) => source.path === path), path);
  fc.assert(fc.property(fc.shuffledSubarray(sources, { minLength: sources.length, maxLength: sources.length }), (order) => {
    for (const { path, source } of order) {
      const doc = parseSpecification(source, path);
      assert.equal(doc.path, path);
      assert.ok(doc.declarations.some(({ kind }) => kind === "type"), path);
      assert.ok(doc.declarations.every(({ kind }) => kind === "type" || kind === "module"), path);
    }
  }), { numRuns: 2 });
});
