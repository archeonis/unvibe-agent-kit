import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildVerificationPlan, executeVerificationPlan, readVerificationState, refinement, runVerifier, source, specification } from "@archeonis/unvibe-verification";
import { examples } from "@archeonis/unvibe-verification/examples";
import { callSession, typescriptFacts, type TypeScriptFactsOptions } from "@archeonis/unvibe-verification/typescript";
import { project, type Layout } from "./support/pipeline-project.ts";

// A second project with its own vocabulary: nothing here names components, boundaries or attachments.
// The compiler is TypeScript 5.9 from the repository's own tooling; the repository's TypeScript 7 has no compiler API.
const compiler = fileURLToPath(new URL("../../../../node_modules/archunit/node_modules/typescript", import.meta.url));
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
  assert.match(await nonpassing("a compiler without an API (TypeScript 7)", base(calls, { typescript: fileURLToPath(new URL("../../../../node_modules/typescript", import.meta.url)) })), /: inconclusive:/u);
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
    const text = spec.replace("end module", `type Outcome(s: Spec): point product outcome: String, class: String end product = record outcome: "returned", class: "accepted" end record end type\nend module`);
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
