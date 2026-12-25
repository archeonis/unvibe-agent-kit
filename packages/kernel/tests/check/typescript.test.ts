import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { createRequire } from "node:module";
import { buildVerificationPlan, executeVerificationPlan, readVerificationState, refinement, runVerifier, source, specification } from "@archeonis/unvibe-verification";
import { examples } from "@archeonis/unvibe-verification/examples";
import { recordPoint } from "@archeonis/unvibe-language";
import { callSession, typescriptFacts, type TypeScriptFactsOptions } from "@archeonis/unvibe-verification/typescript";
import { project, type Layout } from "./support/pipeline-project.ts";

// A second project with its own vocabulary: nothing here names components, boundaries or attachments.
// The compiler is TypeScript 6.0 from the repository's own tooling; the repository's TypeScript 7 has no compiler API.
const compiler = dirname(createRequire(new URL("../../../../plugins/plugin-typescript/package.json", import.meta.url)).resolve("typescript/package.json"));
const library = { "lib/package.json": '{"name":"@acme/wire","type":"module","exports":{".":"./index.ts"}}',
  "lib/index.ts": "export function wire<T>(left: { slot: string; take: (x: T) => number }, right: { slot: string; give: NoInfer<T> }): number { return left.take(right.give); }\n" };
const spec = `module Acme
  type Fixture = Map(String, String) end type
  type Spec = product slot: String, give: String, param: String, extra: String end product end type
  type pieces(s: Spec): point Map(String, String) = map
    "tsconfig.json" -> "{\\"compilerOptions\\":{\\"module\\":\\"NodeNext\\",\\"moduleResolution\\":\\"NodeNext\\",\\"strict\\":true,\\"noEmit\\":true,\\"types\\":[]},\\"include\\":[\\"app/**/*.ts\\"]}",
    "app/use.ts" -> "import { wire } from '@acme/wire';\\nexport const n = wire({ slot: '" ++ s.slot ++ "', take: (x: " ++ s.param ++ ") => 0 }, { slot: 'right', give: " ++ s.give ++ " });\\n",
    "app/types.ts" -> "export type Id = string;\\nexport const make = () => 1;\\nexport type { Id as Alias };\\n",
    "app/barrel.ts" -> "export type * from './types.js';\\nexport { make } from './types.js';\\n"
  end map end type
  type specs: point Set(Spec) = set[
    record slot: "left", give: "'abc'", param: "string", extra: "" end record,
    record slot: "left", give: "123", param: "string", extra: "" end record] end type
  type Calls(s: Spec): point List(product file: String, line: Int, slot: Union(String, Null), fits: Union(Bool, Null) end product) =
    [record file: "app/use.ts", line: 2, slot: s.slot, fits: (if s.give = "'abc'" then true else false) end record] end type
  type Errors(s: Spec): point Set(product file: String, line: Int, code: Int end product) =
    if s.give = "'abc'" then set[] else set[record file: "app/use.ts", line: 2, code: 2322 end record] end type
  type Stmt = product line: Int, kind: String, typeOnly: Bool end product end type
  type Reexport = product target: String, typeOnly: Bool, star: Bool, named: List(String) end product end type
  type Shape(s: Spec): point product statements: List(Stmt), exports: Map(String, String), forwards: List(Reexport), imports: List(product target: String, typeOnly: Bool end product), files: Set(String) end product =
    record statements: [record line: 1, kind: "TypeAliasDeclaration", typeOnly: true end record, record line: 2, kind: "VariableStatement", typeOnly: false end record, record line: 3, kind: "ExportDeclaration", typeOnly: true end record],
      exports: map "Alias" -> "app/types.ts#Id", "Id" -> "app/types.ts#Id", "make" -> "app/types.ts#make" end map,
      forwards: [record target: "app/types.ts", typeOnly: true, star: true, named: [] end record, record target: "app/types.ts", typeOnly: false, star: false, named: ["make"] end record],
      imports: [record target: "project:lib/index.ts", typeOnly: false end record],
      files: set["app/barrel.ts", "app/types.ts", "app/use.ts"] end record end type
end module`;
const layout: Layout = { script: "lib/check.mjs", spec, code: "" };
const files = { ...library, "lib/check.mjs": "export const inspect = (root) => ({ tools: { list: () => { throw new Error('bad layout: ' + root.length); } } });\nexport const fine = () => 1;\nexport const fail = (kind) => { throw new Error(kind); };\n" };
const base = (query: TypeScriptFactsOptions["query"], extra: Partial<TypeScriptFactsOptions> = {}): TypeScriptFactsOptions => ({ id: "acme", version: "1", files: { declaration: "Acme.pieces" },
  modules: { "@acme/wire": "lib" }, typescript: compiler, query, ...extra });
const run = async (t: Parameters<typeof project>[0], claim: string, options: TypeScriptFactsOptions, extraFiles: Record<string, string> = {}, extraPieces: Record<string, string> = {}) => {
  const added = Object.entries(extraPieces).map(([path, text]) => `,\n    "${path}" -> "${text.replaceAll("\n", "\\n").replaceAll('"', '\\"')}"`).join("");
  const p = await project(t, { ...layout, spec: added ? spec.replace('\n  end map end type\n  type specs', `${added}\n  end map end type\n  type specs`) : spec }, { files: { ...files, ...extraFiles } });
  return { p, result: await p.run(claim, examples({ observe: typescriptFacts(options), cases: { domain: "Acme.specs" } })) };
};
const calls = { calls: { callee: { module: { project: "lib/index.ts" }, export: "wire" }, fields: { slot: { arg: 0, property: "slot" } },
  relations: { fits: { assignable: { from: { argProperty: { arg: 1, property: "give" } }, to: { paramOf: { arg: 0, property: "take", index: 0 } } } } } } } as const;

test("a project with its own vocabulary: calls to a tracked export, their literal fields and the compiler's own type relation", async (t) => {
  assert.equal((await run(t, "Acme.Calls", base(calls))).result.verdict, "passed");
  const errors = await run(t, "Acme.Errors", base({ diagnostics: {} }));
  assert.equal(errors.result.verdict, "passed", "a wrong-typed value is a compile error with no checker involved");
  const unconstrained = await run(t, "Acme.Errors", base({ diagnostics: {} }), { "lib/index.ts": library["lib/index.ts"].replace("NoInfer<T>", "unknown") });
  assert.equal(unconstrained.result.verdict, "refuted", "when the contract no longer constrains the value, the compiler no longer reports the error");
});

test("statements, exports, re-exports, imports and program membership are observed, and a different truth is refuted", async (t) => {
  const everything = base({ record: { statements: { statements: { file: "app/types.ts" } }, exports: { exports: { file: "app/barrel.ts" } }, forwards: { forwards: { file: "app/barrel.ts" } },
    imports: { imports: { file: "app/use.ts" } }, files: { programFiles: {} } } });
  assert.equal((await run(t, "Acme.Shape", everything)).result.verdict, "passed");
  const extra = await run(t, "Acme.Shape", everything, {}, { "app/extra.ts": "export {};\n" });
  assert.equal(extra.result.verdict, "refuted", "an extra source file is a different program");
  assert.match(JSON.stringify(extra.result.detail), /extra/u);
  const shadowed = await project(t, { ...layout, spec: spec.replace("export { make } from './types.js';\\n\"", "export { make } from './types.js';\\nexport type Id = number;\\n\"") }, { files });
  const shadow = await shadowed.run("Acme.Shape", examples({ observe: typescriptFacts(everything), cases: { domain: "Acme.specs" } }));
  assert.equal(shadow.verdict, "refuted", "a local export shadows the forwarded one and the origin map shows it");
  assert.match(JSON.stringify(shadow.detail), /exports/u);
});

test("unsupported and incomplete cases are never a pass", async (t) => {
  const nonpassing = async (name: string, options: TypeScriptFactsOptions, extra: Record<string, string> = {}) => {
    const { result } = await run(t, "Acme.Calls", options, extra);
    assert.notEqual(result.verdict, "passed", name);
    return `${name}: ${result.verdict}: ${result.reason ?? ""}`;
  };
  assert.match(await nonpassing("a file that is not in the program", base({ statements: { file: "app/missing.ts" } })), /: inconclusive:/u);
  assert.match(await nonpassing("the files argument is not a map", base(calls, { files: { arg: 0 } })), /: inconclusive:/u);
  assert.match(await nonpassing("the module directory does not exist", base(calls, { modules: { "@acme/wire": "nowhere" } })), /: inconclusive:/u);
  assert.match(await nonpassing("the tracked export's module does not exist", base({ calls: { callee: { module: { project: "lib/none.ts" }, export: "wire" } } })), /: inconclusive:/u);
  assert.match(await nonpassing("a compiler without an API (TypeScript 7)", base(calls, { typescript: dirname(createRequire(import.meta.url).resolve("typescript/package.json")) })), /: inconclusive:/u);
  assert.match(await nonpassing("no compiler package", base(calls, { typescript: "/nonexistent/typescript" })), /: inconclusive:/u);
  assert.match(await nonpassing("too many files", base(calls, { maxFiles: 2 })), /: inconclusive:/u);
  assert.match(await nonpassing("too many bytes", base(calls, { maxBytes: 10 })), /: inconclusive:/u);
  // A call whose arguments cannot be read statically is reported as unknown, not guessed.
  const dynamic = await project(t, { ...layout, spec: spec.replace('"app/use.ts" -> "import { wire }', '"app/use.ts" -> "const slot = \'left\';\\nimport { wire }').replace("wire({ slot: '", "wire({ slot, ...{ take: (x: ") },
    { files });
  const dynamicResult = await dynamic.run("Acme.Calls", examples({ observe: typescriptFacts(base(calls)), cases: { domain: "Acme.specs" } }));
  assert.notEqual(dynamicResult.verdict, "passed");
  // Invalid protocols are rejected before anything runs.
  for (const [name, options, pattern] of [
    ["an unknown query", base({ nothing: {} } as never), /not a supported query/u],
    ["two queries at once", base({ statements: { file: "a.ts" }, exports: { file: "a.ts" } } as never), /one query/u],
    ["a file path that leaves the workspace", base({ statements: { file: "../x.ts" } }), /Invalid fixture path/u],
    ["a module directory that leaves the project", base(calls, { modules: { x: "../outside" } }), /Invalid fixture path/u],
    ["an unknown key", { ...base(calls), extra: 1 } as never, /exactly the keys/u],
    ["a field and a relation with one name", base({ calls: { callee: { module: { project: "a.ts" }, export: "f" }, fields: { n: { arg: 0 } }, relations: { n: { exists: { declared: { file: "a", name: "b" } } } } } }), /both a field and a relation/u],
  ] as const) assert.throws(() => typescriptFacts(options as TypeScriptFactsOptions), pattern, name);
});

test("a call session runs the tracked module's exports, classifies what is thrown and treats anything else as inconclusive", async (t) => {
  const session = (steps: Parameters<typeof callSession>[0]["steps"], classes: { name: string; pattern: string }[] = []) => callSession({ id: "s", version: "1", files: { declaration: "Acme.pieces" }, typescript: compiler, steps, classes });
  const p = await project(t, layout, { files });
  const outcome = async (steps: Parameters<typeof callSession>[0]["steps"], classes?: { name: string; pattern: string }[]) => {
    const claim = "Acme.Outcome";
    const text = spec.replace("end module", `type Outcome(s: Spec): point product outcome: String, classes: Set(String) end product = record outcome: "returned", classes: set["accepted"] end record end type\nend module`);
    await p.edit(text);
    return p.run(claim, examples({ observe: session(steps, classes), cases: { domain: "Acme.specs" } }));
  };
  assert.equal((await outcome([{ call: "fine" }])).verdict, "passed");
  const thrown = await outcome([{ call: "fail", args: ["boom"] }], [{ name: "boom-class", pattern: "boom" }]);
  assert.equal(thrown.verdict, "refuted");
  assert.match(JSON.stringify(thrown.detail), /boom-class/u);
  assert.match(JSON.stringify((await outcome([{ call: "fail", args: ["other"] }], [{ name: "boom-class", pattern: "boom" }])).detail), /unclassified/u);
  const chained = await outcome([{ call: "inspect", args: ["abc"], as: "r" }, { call: { ref: "r", method: "tools" } }]);
  assert.equal(chained.verdict, "inconclusive", "a method that does not exist is not a verdict");
  assert.equal((await outcome([{ call: "missing" }])).verdict, "inconclusive");
  assert.throws(() => session([{ call: { ref: "nothing", method: "x" } }]), /unknown result/u);
  assert.throws(() => session([]), /1 to 16 steps/u);
  assert.throws(() => session([{ call: "fine", args: [{ ref: "nothing" }] }]), /unknown result/u);
  assert.throws(() => callSession({ id: "s", version: "1", files: { declaration: "x" }, steps: [{ call: "f" }], classes: [{ name: "n", pattern: "(".repeat(300) }] }), /short pattern/u);
});

test("listing launches nothing and identity covers the protocol and the compiler", async (t) => {
  const p = await project(t, layout, { files });
  const verifier = (options: TypeScriptFactsOptions) => examples({ observe: typescriptFacts(options), cases: { domain: "Acme.specs" } });
  const state = async (options: TypeScriptFactsOptions) => (await readVerificationState(await p.plan("Acme.Calls", verifier(options))))[0].freshness;
  assert.equal(await state(base(calls, { typescript: "/nonexistent/typescript" })), "not-run", "listing never loads the compiler");
  await executeVerificationPlan({ plan: () => p.plan("Acme.Calls", verifier(base(calls))) });
  assert.equal(await state(base(calls)), "current");
  assert.equal(await state(base(calls, { version: "2" })), "stale");
  assert.equal(await state(base({ ...calls, calls: { ...calls.calls, fields: {} } } as never)), "stale", "the query is part of the identity");
  assert.equal(await state(base(calls, { modules: { "@acme/wire": "lib", "@acme/other": "lib" } })), "stale");
  assert.equal(await state(base(calls, { options: { strict: false } })), "stale");
  assert.equal(await state(base(calls, { files: { declaration: "Acme.other" } })), "stale");
  await mkdir(join(p.root, "lib"), { recursive: true });
  await writeFile(join(p.root, "lib/index.ts"), `${library["lib/index.ts"]}// edited\n`);
  assert.equal(await state(base(calls, { inputs: ["lib/index.ts"] })), "stale", "a tracked input edited");
  void buildVerificationPlan; void refinement; void runVerifier; void source; void specification;
});

// ---- Closure tests for the baseline findings ----

const recordPointFor = (slot: string) => recordPoint({ slot, give: "x", param: "y", extra: "" });
const acmeProject = async (t: Parameters<typeof project>[0], claim: string, pieces: Record<string, string>, extraSpec: string, extraFiles: Record<string, string> = {}) => {
  const body = Object.entries(pieces).map(([path, text]) => `    "${path}" -> "${text.replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll('"', '\\"')}"`).join(",\n");
  const text = `module Acme
  type Spec = product slot: String end product end type
  type pieces(s: Spec): point Map(String, String) = map\n${body}\n  end map end type
  type specs: point Set(Spec) = set[record slot: "left" end record] end type
${extraSpec}
end module`;
  const p = await project(t, { script: "lib/check.mjs", code: "", spec: text }, { files: { ...files, ...extraFiles } });
  return { p, text };
};
const tsconfig = '{"compilerOptions":{"module":"NodeNext","moduleResolution":"NodeNext","strict":true,"noEmit":true,"types":[]},"include":["app/**/*.ts"]}';
const verbatim = '{"compilerOptions":{"module":"NodeNext","moduleResolution":"NodeNext","strict":true,"noEmit":true,"types":[],"verbatimModuleSyntax":true},"include":["app/**/*.ts"]}';

test("T05-F08: type-only statements follow the stated definition under both module settings", async (t) => {
  const source = "import type { A } from './a.js';\nimport { type B } from './a.js';\nimport { type C, D } from './a.js';\nexport {};\nexport type { A };\nexport { type B };\nimport type E = require('./a.js');\nexport const v = 1;\n";
  const claim = (typeOnly: string) => `  type Row = product line: Int, kind: String, typeOnly: Bool end product end type
  type Shape(s: Spec): point List(Row) = [${typeOnly}] end type`;
  const kinds = ["ImportDeclaration", "ImportDeclaration", "ImportDeclaration", "ExportDeclaration", "ExportDeclaration", "ExportDeclaration", "ImportEqualsDeclaration", "VariableStatement"];
  const rows = (flags: boolean[]) => flags.map((flag, index) => `record line: ${index + 1}, kind: "${kinds[index]}", typeOnly: ${flag} end record`).join(", ");
  const query = base({ statements: { file: "app/use.ts" } });
  // Inline `type` specifiers are type-only without verbatimModuleSyntax and retained as imports with it; `export {}` is a module marker and never a value.
  for (const [config, flags] of [[tsconfig, [true, true, false, true, true, true, true, false]], [verbatim, [true, false, false, true, true, true, true, false]]] as const) {
    const { p } = await acmeProject(t, "Acme.Shape", { "tsconfig.json": config, "app/use.ts": source, "app/a.ts": "export type A = string;\nexport type B = string;\nexport type C = string;\nexport const D = 1;\nexport type E = string;\n" }, claim(rows([...flags])));
    const result = await p.run("Acme.Shape", examples({ observe: typescriptFacts({ ...query, files: { declaration: "Acme.pieces" } }), cases: { domain: "Acme.specs" } }));
    assert.equal(result.verdict, "passed", `${config === verbatim ? "verbatimModuleSyntax" : "default"}: ${JSON.stringify(result.detail).slice(0, 600)}`);
  }
});

test("T05-F13: declared types, existence, a workspace callee, include, and every call-session argument form", async (t) => {
  const own = "export function pair<T>(left: { tag: string; take: (x: T) => number }, right: { give: NoInfer<T> }): number { return left.take(right.give); }\n";
  const use = "import { pair } from './own.js';\nexport const n = pair({ tag: 'one', take: (x: string) => 0 }, { give: 'abc' });\n";
  const rowOf = (fields: string) => `  type R = product ${fields} end product end type`;
  const { p } = await acmeProject(t, "Acme.Own", { "tsconfig.json": tsconfig, "app/own.ts": own, "app/use.ts": use, "app/types.ts": "export type Id = string;\nexport type N = number;\n" },
    `${rowOf("file: String, line: Int, tag: Union(String, Null), idExists: Bool, nopeExists: Bool, idFits: Union(Bool, Null), nFits: Union(Bool, Null), idAny: Union(Bool, Null)")}
  type Own(s: Spec): point List(R) = [record file: "app/use.ts", line: 2, tag: "one", idExists: true, nopeExists: false, idFits: true, nFits: false, idAny: false end record] end type
  type Program(s: Spec): point Set(String) = set["app/use.ts"] end type`);
  const relation = { callee: { module: { workspace: "app/own.ts" }, export: "pair" }, fields: { tag: { arg: 0, property: "tag" } }, relations: {
    idExists: { exists: { declared: { file: "app/types.ts", name: "Id" } } }, nopeExists: { exists: { declared: { file: "app/types.ts", name: "Nope" } } },
    idFits: { assignable: { from: { declared: { file: "app/types.ts", name: "Id" } }, to: { paramOf: { arg: 0, property: "take", index: 0 } } } },
    nFits: { assignable: { from: { declared: { file: "app/types.ts", name: "N" } }, to: { paramOf: { arg: 0, property: "take", index: 0 } } } },
    idAny: { isAny: { declared: { file: "app/types.ts", name: "Id" } } } } } as const;
  const observe = (options: TypeScriptFactsOptions) => examples({ observe: typescriptFacts({ ...options, files: { declaration: "Acme.pieces" }, typescript: compiler }), cases: { domain: "Acme.specs" } });
  const first = await p.run("Acme.Own", observe({ ...base({ calls: relation }) }));
  assert.equal(first.verdict, "passed", `a callee written in the staged project: ${first.reason} ${JSON.stringify(first.detail).slice(0, 2500)}`);
  const wrong = await p.run("Acme.Own", observe({ ...base({ calls: { ...relation, relations: { ...relation.relations, nFits: { assignable: { from: { declared: { file: "app/types.ts", name: "Id" } }, to: { paramOf: { arg: 0, property: "take", index: 0 } } } } } } }) }));
  assert.equal(wrong.verdict, "refuted", "the compiler says a string is assignable where the specification says it is not");
  assert.equal((await p.run("Acme.Program", observe({ ...base({ programFiles: {} }), include: ["app/use.ts"] }))).verdict, "refuted", "include also pulls in what the file imports");
});

test("T05-F14: a reference to the tracked export other than a direct call is unsupported, never an empty answer", async (t) => {
  const forms = {
    "an alias of the same name": "import { wire } from '@acme/wire';\nconst alias = wire;\nexport const n = alias({ slot: 'a', take: (x: string) => 0 }, { slot: 'b', give: 'c' });\n",
    "a renamed import used as a value": "import { wire as w } from '@acme/wire';\nconst f = w;\nexport const n = f({ slot: 'a', take: (x: string) => 0 }, { slot: 'b', give: 'c' });\n",
    "a namespace element access": "import * as ns from '@acme/wire';\nexport const n = ns['wire']({ slot: 'a', take: (x: string) => 0 }, { slot: 'b', give: 'c' });\n",
  };
  for (const [name, text] of Object.entries(forms)) {
    const { p } = await acmeProject(t, "Acme.Own", { "tsconfig.json": tsconfig, "app/use.ts": text }, `  type Own(s: Spec): point List(Int) = [] end type`);
    const result = await p.run("Acme.Own", examples({ observe: typescriptFacts(base(calls, { files: { declaration: "Acme.pieces" } })), cases: { domain: "Acme.specs" } }));
    assert.equal(result.verdict, "inconclusive", name);
    assert.match(result.reason ?? "", /direct call/u, name);
  }
  const renamedCall = "import { wire as w } from '@acme/wire';\nexport const n = w({ slot: 'a', take: (x: string) => 0 }, { slot: 'b', give: 'c' });\n";
  const direct = await acmeProject(t, "Acme.Own", { "tsconfig.json": tsconfig, "app/use.ts": renamedCall }, `  type Row = product file: String, line: Int, slot: Union(String, Null), fits: Union(Bool, Null) end product end type
  type Own(s: Spec): point List(Row) = [record file: "app/use.ts", line: 2, slot: "a", fits: true end record] end type`);
  assert.equal((await direct.p.run("Acme.Own", examples({ observe: typescriptFacts(base(calls, { files: { declaration: "Acme.pieces" } })), cases: { domain: "Acme.specs" } }))).verdict, "passed", "a renamed import that is called directly is still observed");
});

test("T05-F06: a staged file whose name starts with external is observed like any other", async (t) => {
  const { p } = await acmeProject(t, "Acme.Own", { "tsconfig.json": '{"compilerOptions":{"module":"NodeNext","moduleResolution":"NodeNext","strict":true,"noEmit":true,"types":[]},"include":["external/**/*.ts"]}',
    "external/use.ts": "import { wire } from '@acme/wire';\nexport const n = wire({ slot: 'a', take: (x: string) => 0 }, { slot: 'b', give: 'c' });\n" },
    `  type Own(s: Spec): point List(product file: String, line: Int, slot: Union(String, Null), fits: Union(Bool, Null) end product) = [record file: "external/use.ts", line: 2, slot: "a", fits: true end record] end type`);
  assert.equal((await p.run("Acme.Own", examples({ observe: typescriptFacts(base(calls, { files: { declaration: "Acme.pieces" } })), cases: { domain: "Acme.specs" } }))).verdict, "passed");
});

test("T05-F05/F12: a call session reports every matching class, runs in a child with a deadline and leaves no state behind", async (t) => {
  const check = "let count = 0;\nexport const echo = (...values) => { throw new Error('echo:' + JSON.stringify(values)); };\nexport const both = () => { throw new Error('alpha beta'); };\nexport const spin = () => { for (;;) { /* never returns */ } };\nexport const quit = () => { process.exit(0); };\nexport const state = () => { count += 1; if (count > 1) throw new Error('state leaked'); };\nexport const make = () => ({ run: (value) => { throw new Error('ran:' + value); } });\n";
  const { p } = await acmeProject(t, "Acme.Outcome", { "tsconfig.json": tsconfig, "app/x.ts": "export {};\n" },
    `  type Outcome(s: Spec): point product outcome: String, classes: Set(String) end product = record outcome: "returned", classes: set["accepted"] end record end type`, { "lib/check.mjs": check });
  const run = (steps: Parameters<typeof callSession>[0]["steps"], classes: { name: string; pattern: string }[] = [], extra: Record<string, unknown> = {}) =>
    p.run("Acme.Outcome", examples({ observe: callSession({ id: "s", version: "1", files: { declaration: "Acme.pieces" }, typescript: compiler, steps, classes, ...extra }), cases: { domain: "Acme.specs" } }));
  const classOf = async (steps: Parameters<typeof callSession>[0]["steps"], classes: { name: string; pattern: string }[]) => { const r = await run(steps, classes); return JSON.stringify(r.detail ?? r.reason); };
  assert.match(await classOf([{ call: "both" }], [{ name: "a", pattern: "alpha" }, { name: "b", pattern: "beta" }, { name: "c", pattern: "gamma" }]), /\\"string\\",\\"a\\"\],\[\\"string\\",\\"b\\"\]/u, "every matching class, not the first");
  // Every argument form reaches the call.
  const forms = await classOf([{ call: "echo", args: [{ field: [0, "slot"] }, { workspace: "tsconfig.json" }, { record: { n: 1, flag: true } }, { list: ["x", null] }, "lit", 7] }],
    [{ name: "all", pattern: 'echo:\\[.*"left".*tsconfig\\.json.*\\{"n":1,"flag":true\\}.*\\["x",null\\].*"lit",7\\]' }]);
  assert.match(forms, /\\"string\\",\\"all\\"\]/u);
  assert.match(await classOf([{ call: "make", as: "thing" }, { call: { ref: "thing", method: "run" }, args: [{ ref: "thing" }, "v"] }], [{ name: "ref-method", pattern: "ran:\\[object Object\\]" }]), /ref-method/u);
  // Bounded execution: a call that never returns, one that ends the process, and state that would leak between observations.
  const hung = await run([{ call: "spin" }], [], { timeoutMs: 500 });
  assert.equal(hung.verdict, "inconclusive");
  assert.match(hung.reason ?? "", /limits/u);
  assert.equal((await run([{ call: "quit" }])).verdict, "inconclusive");
  assert.equal((await p.run("Acme.Outcome", examples({ observe: callSession({ id: "s2", version: "1", files: { declaration: "Acme.pieces" }, typescript: compiler, steps: [{ call: "state" }] }),
    cases: [{ name: "one", args: [recordPointFor("left")] }, { name: "two", args: [recordPointFor("left")] }] }))).verdict, "passed", "each observation is a fresh process");
  assert.throws(() => callSession({ id: "s", version: "1", files: { declaration: "x" }, steps: [{ call: "f" }], classes: [{ name: "n", pattern: "(a+)+" }] }), /nested quantifiers/u);
});

test("T05-F10/F11: linked modules and the callee are tracked, and a staging or module name cannot reach outside", async (t) => {
  const p = await project(t, layout, { files: { ...files, "lib/other.ts": "export {};\n" } });
  const verifier = (options: TypeScriptFactsOptions) => examples({ observe: typescriptFacts(options), cases: { domain: "Acme.specs" } });
  const state = async (options: TypeScriptFactsOptions) => (await readVerificationState(await p.plan("Acme.Calls", verifier(options))))[0].freshness;
  await executeVerificationPlan({ plan: () => p.plan("Acme.Calls", verifier(base(calls))) });
  assert.equal(await state(base(calls)), "current");
  await writeFile(join(p.root, "lib/other.ts"), "export const changed = 1;\n");
  assert.equal(await state(base(calls)), "stale", "a file of a linked module directory");
  await writeFile(join(p.root, "lib/other.ts"), "export {};\n");
  assert.equal(await state(base(calls)), "current");
  for (const bad of ["../escape", "a/../b", "Bad Name", "@scope", "x/y/z", ""]) assert.throws(() => typescriptFacts(base(calls, { modules: { [bad]: "lib" } })), /Invalid module specifier/u, bad);
  for (const bad of ["../x/**", "/abs/*", "a//b"]) assert.throws(() => typescriptFacts(base(calls, { include: [bad] })), /Invalid include pattern/u, bad);
  const escape = await project(t, layout, { files });
  const reaching = (config: string) => escape.p === undefined ? undefined : undefined;
  void reaching;
  const outside = await project(t, { ...layout, spec: spec.replace('"tsconfig.json" -> "{\\"compilerOptions\\"', '"tsconfig.json" -> "{\\"extends\\":\\"../outside.json\\",\\"compilerOptions\\"') }, { files });
  const extended = await outside.run("Acme.Calls", verifier(base(calls)));
  assert.equal(extended.verdict, "inconclusive");
  assert.match(extended.reason ?? "", /reaches outside/u);
  const include = await project(t, { ...layout, spec: spec.replace('\\"include\\":[\\"app/**/*.ts\\"]', '\\"include\\":[\\"../**/*.ts\\"]') }, { files });
  assert.match((await include.run("Acme.Calls", verifier(base(calls)))).reason ?? "", /reaches outside/u);
  const referenced = await project(t, { ...layout, spec: spec.replace('\\"include\\":[\\"app/**/*.ts\\"]', '\\"references\\":[{\\"path\\":\\"../other\\"}],\\"include\\":[\\"app/**/*.ts\\"]') }, { files });
  assert.match((await referenced.run("Acme.Calls", verifier(base(calls)))).reason ?? "", /reaches outside/u, "a project reference outside the workspace");
  const callee = await project(t, layout, { files });
  assert.throws(() => typescriptFacts(base({ calls: { callee: { module: { project: "lib/../../x.ts" }, export: "wire" } } })), /Invalid fixture path/u);
});

test("T05-F09: a compiler outside the project is identified by its content, not only its version", async (t) => {
  const stub = await mkdtemp(join(tmpdir(), "uv-compiler-"));
  t.after(() => rm(stub, { recursive: true, force: true }));
  await mkdir(join(stub, "lib"));
  await writeFile(join(stub, "package.json"), '{"name":"typescript","version":"5.9.9","main":"lib/typescript.js"}');
  const entry = join(stub, "lib/typescript.js");
  await writeFile(entry, `module.exports = require(${JSON.stringify(compiler)});\n`);
  const p = await project(t, layout, { files });
  const verifier = (options: TypeScriptFactsOptions) => examples({ observe: typescriptFacts(options), cases: { domain: "Acme.specs" } });
  const state = async () => (await readVerificationState(await p.plan("Acme.Calls", verifier(base(calls, { typescript: stub })))))[0].freshness;
  await executeVerificationPlan({ plan: () => p.plan("Acme.Calls", verifier(base(calls, { typescript: stub }))) });
  assert.equal(await state(), "current");
  await writeFile(entry, `module.exports = require(${JSON.stringify(compiler)}); // same version, different code\n`);
  assert.equal(await state(), "stale", "the entry module changed while the version did not");
});

test("a call session stands in for a function argument and can report what the last call returned", async (t) => {
  const check = "export const apply = (fn, value) => fn(value);\nexport const none = () => undefined;\nexport const boom = () => { throw new Error('x'); };\n";
  const { p } = await acmeProject(t, "Acme.Outcome", { "tsconfig.json": tsconfig, "app/x.ts": "export {};\n" },
    `  type Result(s: Spec): point product outcome: String, classes: Set(String), result: String end product = record outcome: "returned", classes: set["accepted"], result: "3" end record end type`, { "lib/check.mjs": check });
  const observe = (steps: Parameters<typeof callSession>[0]["steps"], extra: Record<string, unknown> = { result: true }) =>
    examples({ observe: callSession({ id: "r", version: "1", files: { declaration: "Acme.pieces" }, typescript: compiler, steps, ...extra }), cases: { domain: "Acme.specs" } });
  assert.equal((await p.run("Acme.Result", observe([{ call: "apply", args: [{ stub: { returns: 3 } }, "v"] }]))).verdict, "passed", "a stub that returns a value");
  assert.equal((await p.run("Acme.Result", observe([{ call: "apply", args: [{ stub: { echo: 0 } }, 3] }]))).verdict, "passed", "a stub that returns its argument");
  assert.equal((await p.run("Acme.Result", observe([{ call: "apply", args: [{ stub: { returns: 4 } }, 3] }]))).verdict, "refuted", "a different result is refuted");
  assert.equal((await p.run("Acme.Result", observe([{ call: "boom" }]))).verdict, "refuted", "a throw has no result");
  assert.equal((await p.run("Acme.Result", observe([{ call: "none" }]))).verdict, "refuted", "returning nothing is an empty result, not 3");
  for (const bad of [{ stub: {} }, { stub: { echo: -1 } }, { stub: { returns: 1, echo: 0 } }, { stub: { returns: () => 1 } }]) assert.throws(() => callSession({ id: "s", version: "1", files: { declaration: "x" }, steps: [{ call: "f", args: [bad as never] }] }), /stub|plain/u);
  assert.throws(() => callSession({ id: "s", version: "1", files: { declaration: "x" }, steps: [{ call: "f" }], result: "yes" as never }), /result must/u);
});

test("calls of a named method are observed with the compiler's relation about their receiver, and a computed member name is unsupported", async (t) => {
  const use = "const list: string[] = [];\nlist.push('a');\nconst queue = { push: (x: string) => x };\nqueue.push('b');\nconst seen = new Map<string, number>();\nseen.set('a', 1);\nlist['pop']();\n";
  const row = `  type Row = product file: String, line: Int, name: String, array: Union(Bool, Null), anyReceiver: Union(Bool, Null) end product end type
  type Calls(s: Spec): point List(Row) = [record file: "app/use.ts", line: 2, name: "push", array: true, anyReceiver: false end record,
    record file: "app/use.ts", line: 4, name: "push", array: false, anyReceiver: false end record, record file: "app/use.ts", line: 7, name: "pop", array: true, anyReceiver: false end record] end type`;
  const pieces = { "tsconfig.json": tsconfig, "app/use.ts": use, "app/types.ts": "export type Items = readonly unknown[];\n" };
  const query = { memberCalls: { names: ["push", "pop"], relations: { array: { assignable: { from: { receiver: {} }, to: { declared: { file: "app/types.ts", name: "Items" } } } }, anyReceiver: { isAny: { receiver: {} } } } } } as const;
  const observe = (options: Partial<TypeScriptFactsOptions>) => examples({ observe: typescriptFacts({ id: "m", version: "1", files: { declaration: "Acme.pieces" }, typescript: compiler, query, ...options } as TypeScriptFactsOptions), cases: { domain: "Acme.specs" } });
  const { p } = await acmeProject(t, "Acme.Calls", pieces, row);
  assert.equal((await p.run("Acme.Calls", observe({}))).verdict, "passed", "the receiver's type, not the method name, decides");
  const wrong = await p.run("Acme.Calls", observe({ query: { memberCalls: { names: ["push", "pop"], relations: { array: { assignable: { from: { receiver: {} }, to: { declared: { file: "app/types.ts", name: "Nothing" } } } }, anyReceiver: { isAny: { receiver: {} } } } } } }));
  assert.equal(wrong.verdict, "refuted", "a missing target type is a null fact, not false");
  const computed = await acmeProject(t, "Acme.Calls", { ...pieces, "app/use.ts": `${use}const method = 'push';\nlist[method]('c');\n` }, row);
  const open = await computed.p.run("Acme.Calls", observe({}));
  assert.equal(open.verdict, "inconclusive");
  assert.match(open.reason ?? "", /computed member name/u);
  assert.throws(() => typescriptFacts({ id: "m", version: "1", files: { declaration: "x" }, query: { memberCalls: { names: [] } } }), /1 to 32/u);
  assert.throws(() => typescriptFacts({ id: "m", version: "1", files: { declaration: "x" }, query: { memberCalls: { names: ["a"], relations: { line: { isAny: { receiver: {} } } } } } }), /reserved/u);
});
