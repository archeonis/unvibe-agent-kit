import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { nameOf, rules, SpecificationSyntaxError, tokens, type RuleNode, type SyntaxNode, type TokenNode } from "../src/model.ts";
import { parseSpecification } from "../src/parse.ts";

const file = "spec/main.unvibe";
function parse(source: string) {
  return parseSpecification(source, file);
}
function wrap(body: string): string {
  return `module Test ${body} end module`;
}
function leaves(node: SyntaxNode): TokenNode[] {
  return node.kind === "token" ? [node] : node.children.flatMap(leaves);
}
function descendants(node: SyntaxNode, rule: string): RuleNode[] {
  return node.kind === "token" ? [] : [...(node.rule === rule ? [node] : []), ...node.children.flatMap((child) => descendants(child, rule))];
}
function spelling(node: SyntaxNode): string {
  return leaves(node).map(({ text }) => text).join(" ");
}
function location(source: string, start: number, end: number) {
  function position(offset: number) {
    return { offset, line: source.slice(0, offset).split("\n").length, column: offset - source.slice(0, offset).lastIndexOf("\n") };
  }
  return { file, start: position(start), end: position(end) };
}

for (const [fixture, names] of [
  ["v624-section15-account", ["AccountExample", "Amount", "Increment", "Status"]],
  ["v624-section15-validation", ["Validation", "Between", "Percentage"]],
] as const) {
  test(`parses complete reference example ${fixture}`, () => {
    const path = new URL(`../fixtures/${fixture}.unvibe`, import.meta.url);
    assert.deepEqual(parseSpecification(readFileSync(path, "utf8"), path.pathname).declarations.map(({ name }) => name), names);
  });
}

test("preserves ownership, module metadata, clauses and every declaration kind", () => {
  const source = String.raw`import "./other.unvibe"
    description "module description"
    module "A.B"
      requires "Outside.Module"."Type.Name" Outside.Other end requires
      description "member description"
      type C int end type
      operation Transmit
        context state: C tenant: string requires f: "Outside.Module".Other end requires end context
        input: C next: C output: int
        equation context.requires.f(context: {"state": context.state}, input: input) end equation
      end operation
      provides C Transmit end provides
      typestate Machine states: C initial: C terminal: never operations sendValue: Transmit end operations invariant true end invariant end typestate
      session Transfer participants A, B send A -> B: Transmit end session
      role Sender send B: Transmit end role
      refinement Link abstract: Sender concrete: Machine gluing abstract = concrete end gluing actions sendValue: "send:B:Transmit" quiet: silent end actions end refinement
      composition Pair session: Transfer participants A: Link B: Link end participants end composition
      constraint Observation variables amount: C end variables equation reachable Machine from 0 to amount end equation end constraint
      predicate Ready() progress Machine and deadlock_free Machine and terminates Machine end predicate
    end module
    import "./second.unvibe"
    description "foreign"
    external module A
      type "B.C" int end type
      provides "B.C" end provides
      adapter: "opaque:😀\uD800\n"
    end external module`;
  const document = parse(source);
  const [module, type, operation, , , , refinement, , , predicate, external, externalType] = document.declarations;
  assert.deepEqual(document.imports.map((imported) => "path" in imported ? imported.path : undefined), ["./other.unvibe", "./second.unvibe"]);
  assert.deepEqual(document.declarations.map(({ kind }) => kind), ["module", "type", "operation", "typestate", "session", "role", "refinement", "composition", "constraint", "predicate", "externalModule", "type"]);
  assert.deepEqual(document.declarations.map(({ ownerId }) => ownerId), [null, ...Array(9).fill(module.id), null, external.id]);
  assert.equal(module.description, "module description");
  assert.equal(type.description, "member description");
  assert.equal(operation.description, undefined);
  assert.equal(external.description, "foreign");
  assert.deepEqual(type.segments, ["A.B", "C"]);
  assert.deepEqual(externalType.segments, ["A", "B.C"]);
  assert.deepEqual([module.id, type.id, external.id, externalType.id], ['["A.B"]', '["A.B","C"]', '["A"]', '["A","B.C"]']);
  assert.equal(parseSpecification('module "A.B" type "C" int end type end module', "moved.unvibe").declarations[1].id, type.id);
  assert.equal(parse('module A type C int end type end module').declarations[0].id, external.id);
  assert.ok(external.kind === "externalModule");
  assert.equal(external.adapter, "opaque:😀\uD800\n");
  const members = rules(module.syntax, "moduleMember");
  assert.deepEqual(members.map(({ children }) => children[0].kind === "rule" && children[0].rule), ["moduleRequires", "declaration", "declaration", "moduleProvides", ...Array(7).fill("declaration")]);
  assert.deepEqual(rules(rules(members[0], "moduleRequires")[0], "name").map(nameOf), ["Outside.Module", "Type.Name", "Outside", "Other"]);
  assert.deepEqual(rules(rules(members[3], "moduleProvides")[0], "name").map(nameOf), ["C", "Transmit"]);
  assert.equal(spelling(rules(operation.syntax, "context")[0]), 'context state : C tenant : string requires f : "Outside.Module" . Other end requires end context');
  assert.equal(spelling(descendants(operation.syntax, "requiresCall")[0]), 'context . requires . f ( context : { "state" : context . state } , input : input )');
  assert.equal(spelling(rules(refinement.syntax, "actions")[0]), 'actions sendValue : "send:B:Transmit" quiet : silent end actions');
  assert.equal(spelling(rules(predicate.syntax, "predicate")[0]), "progress Machine and deadlock_free Machine and terminates Machine");
  assert.deepEqual(JSON.parse(JSON.stringify(document)), document);
});

test("exact JSON, raw comments and half-open UTF-16 spans survive astral text", () => {
  const path = String.raw`"./😀\uD800\u0000.unvibe"`;
  const quoted = String.raw`"😀\uD83D\uDE00\uDFFF\/\\\"\b\f\n\r\t e\u0301 # (* *)"`;
  const source = `# 😀 lead\r\nimport ${path} (* 😀\n block *) module M ${'type ' + quoted} literal "🦊" end type # same\r\n# same\nend module (*tail*)`;
  const document = parse(source);
  const [, type] = document.declarations;
  const [imported] = document.imports;
  assert.ok("path" in imported);
  assert.equal(imported.path, "./😀\uD800\0.unvibe");
  assert.equal(type.name, '😀😀\uDFFF/\\"\b\f\n\r\t e\u0301 # (* *)');
  const commentSpans = document.comments.map(({ type, text, span }) => [type, text, span]);
  assert.deepEqual(commentSpans, [
    ["HASH_COMMENT", "# 😀 lead", location(source, 0, 9)],
    ["BLOCK_COMMENT", "(* 😀\n block *)", location(source, source.indexOf("(* 😀"), source.indexOf("*) module") + 2)],
    ["HASH_COMMENT", "# same", location(source, source.indexOf("# same"), source.indexOf("# same") + 6)],
    ["HASH_COMMENT", "# same", location(source, source.lastIndexOf("# same"), source.lastIndexOf("# same") + 6)],
    ["BLOCK_COMMENT", "(*tail*)", location(source, source.length - 8, source.length)],
  ]);
  const lexemes = leaves(document.syntax);
  assert.deepEqual(lexemes.map(({ text }) => text), ["import", path, "module", "M", "type", quoted, "literal", '"🦊"', "end", "type", "end", "module"]);
  let after = 0;
  for (const token of lexemes) {
    const start = source.indexOf(token.text, after);
    after = start + token.text.length;
    assert.deepEqual(token.span, location(source, start, after), token.text);
  }
  assert.deepEqual(document.imports[0].span, lexemes[1].span);
  assert.deepEqual(type.syntax.span, location(source, source.indexOf("type "), source.indexOf("end type") + 8));
  assert.deepEqual(JSON.parse(JSON.stringify(document)), document);
  const empty = "(*😀*)\n# trailing";
  assert.deepEqual(parse(empty).syntax, { kind: "rule", rule: "program", children: [], span: location(empty, empty.length, empty.length) });
});

test("retains separate predicate calls, type applications, projections, selections and new terms", () => {
  const document = parse(wrap(`
    predicate Test(x: int) Service.Accept(x) and Ready() and self.items[9007199254740993]."pick" = x end predicate
    type Selection Service.Variants(1 + 2).pick("a.b", Plain) end type
    type Quoted Service."pick" end type
    type Both intersect int, literal -9007199254740993 end intersect end type
    type LegacySpelling any end type
    predicate Local() nonempty(filter x in transitive_closure(behavior_graph(Service.Flow)) where Test(x) end filter) end predicate
    predicate Constants() const list[null, true, false, "line\\n"] = const list[] end predicate
  `));
  const [, predicate, selection, quoted, both, legacySpelling, local, constants] = document.declarations;
  assert.deepEqual(descendants(predicate.syntax, "predicateCall").map(spelling), ["Service . Accept ( x )", "Ready ( )"]);
  assert.deepEqual(descendants(predicate.syntax, "projection").map(spelling), ["x", 'self . items [ 9007199254740993 ] . "pick"', "x"]);
  assert.deepEqual(leaves(predicate.syntax).filter(({ type }) => type === "UINT").map(({ value }) => value), ["9007199254740993"]);
  const [selectionExpr] = rules(selection.syntax, "typeExpr");
  assert.equal(spelling(rules(selectionExpr, "typeAtom")[0]), "Service . Variants ( 1 + 2 )");
  assert.deepEqual(rules(rules(selectionExpr, "names")[0], "name").map(nameOf), ["a.b", "Plain"]);
  assert.deepEqual(descendants(quoted.syntax, "reference").map((node) => rules(node, "name").map(nameOf)), [["Service", "pick"]]);
  assert.deepEqual(descendants(legacySpelling.syntax, "reference").map(spelling), ["any"], "any is a name, not a builtin type");
  assert.deepEqual(tokens(descendants(both.syntax, "signedScalar")[0]).map(({ text, value }) => [text, value]), [["-", undefined], ["9007199254740993", "9007199254740993"]]);
  assert.deepEqual(descendants(local.syntax, "termAtom").slice(0, 3).map((node) => tokens(node)[0].type), ["FILTER", "TRANSITIVE_CLOSURE", "BEHAVIOR_GRAPH"]);
  assert.deepEqual(descendants(local.syntax, "reference").map(spelling), ["Service . Flow", "Test"]);
  assert.deepEqual(leaves(constants.syntax).flatMap(({ value }) => value === undefined ? [] : [value]), [null, true, false, "line\n"]);
});

test("explicit abstraction and input gluing retain their term and predicate bodies", () => {
  const [, data, operation] = parse(wrap(`
    refinement Data abstract: A concrete: B abstraction concrete.balance end abstraction end refinement
    refinement Op abstract: F concrete: G gluing abstract.output = concrete.output end gluing
      inputs abstract.input = concrete.input end inputs end refinement
  `)).declarations;
  assert.equal(spelling(rules(rules(data.syntax, "gluing")[0], "term")[0]), "concrete . balance");
  assert.equal(spelling(rules(rules(operation.syntax, "gluing")[0], "predicate")[0]), "abstract . output = concrete . output");
  assert.equal(spelling(rules(rules(operation.syntax, "inputGluing")[0], "predicate")[0]), "abstract . input = concrete . input");
});

test("retains rule precedence, implication nesting and parenthesized terms and predicates", () => {
  const [, predicate] = parse(wrap(`predicate P()
    not --a * (b + c) - d - e < f and (g = 0 or h = 1) or i = 2 implies false implies true
  end predicate`)).declarations;
  const [outer] = rules(predicate.syntax, "predicate");
  const [right] = rules(outer, "predicate");
  assert.equal(spelling(right), "false implies true");
  assert.equal(spelling(rules(right, "predicate")[0]), "true");
  const [disjunction] = rules(outer, "disjunction");
  const [conjunction, alternative] = rules(disjunction, "conjunction");
  assert.equal(spelling(alternative), "i = 2");
  const [negated, grouped] = rules(conjunction, "negation");
  assert.equal(spelling(rules(negated, "negation")[0]), "- - a * ( b + c ) - d - e < f");
  assert.equal(spelling(descendants(grouped, "predicate")[0]), "g = 0 or h = 1");
  const [additive] = descendants(negated, "additive");
  assert.deepEqual(rules(additive, "multiplicative").map(spelling), ["- - a * ( b + c )", "d", "e"]);
  const [multiplicative] = rules(additive, "multiplicative");
  const [minus, termGroup] = rules(multiplicative, "unary");
  assert.equal(spelling(rules(minus, "unary")[0]), "- a");
  assert.equal(spelling(descendants(termGroup, "term")[0]), "b + c");
});

test("a valid module cannot mask malformed trailing input", () => {
  const prefix = 'module "😀" end module\n';
  const source = prefix + 'operation Stray end operation';
  assert.throws(() => parse(source), (error) => {
    assert.ok(error instanceof SpecificationSyntaxError);
    assert.deepEqual(error.span, location(source, prefix.length, prefix.length + "operation".length));
    return true;
  });
});

test("diagnostic spans identify lexer input, the parser's offending token and EOF in UTF-16", () => {
  const prefix = '(*😀*)\nmodule "😀" type T int end ';
  for (const [source, start, end] of [
    [prefix + "🦊", prefix.length, prefix.length + 2],
    [prefix + "operation end module", prefix.length, prefix.length + "operation".length],
    [prefix + "type # 😀", prefix.length + "type # 😀".length, prefix.length + "type # 😀".length],
  ] as const) {
    assert.throws(() => parse(source), (error) => {
      assert.ok(error instanceof SpecificationSyntaxError);
      assert.match(error.message, /^spec\/main\.unvibe:2:\d+: Syntax error:/);
      assert.deepEqual(error.span, location(source, start, end));
      return true;
    });
  }
});

for (const [kind, suffix, start, end] of [
  ["lexer", "🦊", { offset: 44, line: 4, column: 18 }, { offset: 46, line: 4, column: 20 }],
  ["parser token", "operation end module", { offset: 44, line: 4, column: 18 }, { offset: 53, line: 4, column: 27 }],
  ["parser EOF", "type\r", { offset: 49, line: 5, column: 1 }, { offset: 49, line: 5, column: 1 }],
] as const) {
  test(`${kind} diagnostics count CR, CRLF and LF once in mixed input`, () => {
    const source = '(*😀*)\r\n# lead\nmodule "😀"\r  type T int end ' + suffix;
    assert.throws(() => parse(source), (error) => {
      assert.ok(error instanceof SpecificationSyntaxError);
      assert.deepEqual(error.span, { file, start, end });
      assert.ok(error.message.startsWith(`${file}:${start.line}:${start.column}: Syntax error:`), error.message);
      return true;
    });
  });
}

test("raw comment and token spans preserve mixed line endings and UTF-16 offsets", () => {
  const source = '(*😀\rnext*)\r\n# 🦊\nmodule "😀"\rend module';
  const document = parse(source);
  assert.deepEqual(document.comments, [
    { type: "BLOCK_COMMENT", text: "(*😀\rnext*)", span: { file,
      start: { offset: 0, line: 1, column: 1 }, end: { offset: 11, line: 2, column: 7 } } },
    { type: "HASH_COMMENT", text: "# 🦊", span: { file,
      start: { offset: 13, line: 3, column: 1 }, end: { offset: 17, line: 3, column: 5 } } },
  ]);
  const [, name, end] = leaves(document.syntax);
  assert.equal(name.text, '"😀"');
  assert.deepEqual(name.span, { file,
    start: { offset: 25, line: 4, column: 8 }, end: { offset: 29, line: 4, column: 12 } });
  assert.equal(end.text, "end");
  assert.deepEqual(end.span, { file,
    start: { offset: 30, line: 5, column: 1 }, end: { offset: 33, line: 5, column: 4 } });
});

for (const [name, source] of [
  ["unknown JSON escape", String.raw`import "bad\q"`],
  ["short Unicode escape", String.raw`description "bad\u123" module M end module`],
  ["non-hex Unicode escape", wrap(String.raw`type T string where matches(self, "\u0xx0") end type`)],
  ["raw tab", 'external module M adapter: "bad\ttext" end external module'],
  ["raw NUL", wrap('type "bad\0name" int end type')],
  ["raw newline", 'import "bad\npath"'],
  ["escaped raw newline", 'import "bad\\\npath"'],
  ["unclosed string", 'import "bad'],
  ["unclosed comment", "module M end module (* bad😀"],
  ["nested comment delimiters", "(* outer (* inner *) outer *)"],
  ["mismatched ends", wrap("type T int end operation")],
  ["comparison chain", wrap("type T int where 0 < self < 9 end type")],
  ["one-member intersection", wrap("type T intersect int end intersect end type")],
  ["leading-zero integer", wrap("type T literal 01 end type")],
  ["top-level declaration", "type T int end type"],
  ["nested module", wrap("module Inner end module")],
  ["nested external module", wrap('external module Inner adapter: "id" end external module')],
  ["nested import", wrap('import "inner.unvibe"')],
  ["legacy exports", wrap("exports alias: T end exports")],
  ["legacy uses", wrap("uses Alias: Other end uses")],
  ["legacy realizations", wrap("provides T end provides realizations X: T end realizations")],
  ["legacy role exposure", wrap("role R expose A as B actions end actions end role")],
  ["legacy refinement using", wrap("refinement R abstract: A using B end refinement")],
  ["predicate call in a term", wrap("refinement R abstract: A concrete: B abstraction P(1) end abstraction end refinement")],
  ["term call as comparison operand", wrap("predicate P() P(1) = 1 end predicate")],
  ["bare projection as predicate", wrap("predicate P(x: int) x end predicate")],
  ["empty type application", wrap("type T Named() end type")],
  ["empty required relation call", wrap("predicate P() context.requires.dep() end predicate")],
] as const) {
  test(`rejects ${name}`, () => assert.throws(() => parse(source), SpecificationSyntaxError));
}

test("parses satisfaction clauses on every eligible declaration kind", () => {
  const subjects = [
    ["type", "T int"],
    ["operation", "Op input: int"],
    ["typestate", "State states: int initial: int operations end operations"],
    ["session", "Wire participants A, B done"],
    ["role", "Client project Wire for A"],
    ["composition", "System session: Wire participants A: R end participants"],
    ["refinement", "R abstract: T concrete: T abstraction concrete end abstraction"],
    ["predicate", "P() true"],
  ];
  const { declarations } = parse(wrap(subjects.map(([kind, body]) => `${kind} ${body} satisfies C satisfies Q.C end ${kind}`).join("\n")));
  assert.deepEqual(declarations.filter(({ ownerId }) => ownerId !== null).map(({ syntax }) =>
    rules(syntax, "satisfiesClause").map(spelling)), subjects.map(() => ["satisfies C", "satisfies Q . C"]));
});

for (const source of [
  "satisfies C",
  "import A.B.*",
  wrap("provides A.* end provides"),
  wrap("operation Op context requires A.* end requires end context end operation"),
  wrap("type T int satisfies A.* end type"),
  wrap("constraint C variables end variables equation true end equation satisfies C end constraint"),
  wrap("type satisfies int end type"),
]) {
  test(`rejects invalid v6.25 syntax: ${source}`, () => assert.throws(() => parse(source), SpecificationSyntaxError));
}

test("invalid JSON token diagnostics span the raw literal after an astral name", () => {
  const literal = String.raw`"bad\q😀"`;
  const source = `external module "😀" adapter: ${literal} end external module`;
  const start = source.indexOf(literal);
  assert.throws(() => parse(source), (error) => {
    assert.ok(error instanceof SpecificationSyntaxError);
    assert.match(error.message, /Invalid JSON string/);
    assert.deepEqual(error.span, location(source, start, start + literal.length));
    return true;
  });
});
