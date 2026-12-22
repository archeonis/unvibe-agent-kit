// A consumer scenario for the shared observation paths, written for an installed set of packages (tarballs or the registry). The project holds
// only a specification, a binding and implementation files; the adapters come from the installed Verification package and the explicitly
// installed tools (Oxlint and a TypeScript compiler with a program API). Every path is run with an accepting and a refuting case.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const tool = `import { mkdirSync, writeFileSync } from 'node:fs';
const [command, name] = process.argv.slice(2);
if (command === 'show') { console.log('hello'); process.exit(0); }
if (command !== 'make') process.exit(2);
mkdirSync(name);
writeFileSync(name + '/index.txt', 'hello');
`;
const implementation = `export const check = (value) => { if (value === 'bad') throw new Error('rejected: ' + value); };
export const apply = (fn, value) => fn(value);
export const make = () => ({ run: (value) => { if (value === 'bad') throw new Error('ran: ' + value); return 'ok'; } });
`;
const plugin = `export default { meta: { name: 'shared' }, rules: { 'no-todo': { create(context) { return { CallExpression(node) {
  if (node.callee.type === 'Identifier' && node.callee.name === 'todo') context.report({ node, message: 'todo call' });
} }; } } } };
`;
const specification = String.raw`module Shared
  type Made: point product status: Int, paths: Set(String) end product = record status: 0, paths: set["index.txt"] end record end type
  type commands: point Set(List(String)) = set[["show"]] end type
  type Shown(command: List(String)): point product status: Int, stdout: String, note: String, k: Int, unchanged: Bool end product =
    record status: 0, stdout: "hello", note: "x", k: 1, unchanged: true end record end type
  type LintCase = product requirement: String, source: String, expect: List(Int) end product end type
  type lintCases: point Set(LintCase) = set[
    record requirement: "NO-DEBUGGER", source: "debugger;\nconst a = 1;\n", expect: [1] end record,
    record requirement: "NO-DEBUGGER", source: "const a = 1;\n", expect: [] end record,
    record requirement: "SHARED-TODO", source: "todo();\nconst a = 1;\n", expect: [1] end record,
    record requirement: "SHARED-TODO", source: "const a = 1;\n", expect: [] end record] end type
  type Diagnosed(c: LintCase): point List(Int) = c.expect end type
  type MessageCase = product requirement: String, source: String, expect: List(product line: Int, message: String end product) end product end type
  type messageCases: point Set(MessageCase) = set[record requirement: "SHARED-TODO", source: "todo();\n", expect: [record line: 1, message: "todo call" end record] end record] end type
  type Messages(c: MessageCase): point List(product line: Int, message: String end product) = c.expect end type
  type requirements: point Set(String) = set["NO-DEBUGGER", "SHARED-TODO"] end type
  type Screen(selected: Set(String)): point Int = 0 end type
  type Inventory: point product requirements: Set(String), cleanCovered: Set(String), violatingCovered: Set(String), unmapped: Set(String), missing: Set(String) end product =
    record requirements: requirements, cleanCovered: requirements, violatingCovered: requirements, unmapped: set[], missing: set[] end record end type
  type Spec = product value: String end product end type
  type specs: point Set(Spec) = set[record value: "good" end record, record value: "bad" end record] end type
  type files(s: Spec): point Map(String, String) = map
    "tsconfig.json" -> "{\"compilerOptions\":{\"module\":\"NodeNext\",\"moduleResolution\":\"NodeNext\",\"strict\":true,\"noEmit\":true,\"types\":[]},\"include\":[\"app/**/*.ts\"]}",
    "app/types.ts" -> "export type T = string;\nexport type Items = readonly unknown[];\n",
    "app/index.ts" -> "export type * from './types.js';\n",
    "app/use.ts" -> "import type { T } from './types.js';\nexport const v: T = '" ++ s.value ++ "';\nexport const list: string[] = [];\nlist.push(v);\n" end map end type
  type Facts(s: Spec): point product statements: List(product line: Int, kind: String, typeOnly: Bool end product), exports: Map(String, String),
      forwards: List(product target: String, typeOnly: Bool, star: Bool, named: List(String) end product), imports: List(product target: String, typeOnly: Bool end product),
      pushes: List(product file: String, line: Int, name: String, array: Union(Bool, Null) end product), diagnostics: Set(product file: String, line: Int, code: Int end product),
      files: Set(String) end product =
    record statements: [record line: 1, kind: "ImportDeclaration", typeOnly: true end record, record line: 2, kind: "VariableStatement", typeOnly: false end record,
        record line: 3, kind: "VariableStatement", typeOnly: false end record, record line: 4, kind: "ExpressionStatement", typeOnly: false end record],
      exports: map "list" -> "app/use.ts#list", "v" -> "app/use.ts#v" end map,
      forwards: [record target: "app/types.ts", typeOnly: true, star: true, named: [] end record],
      imports: [record target: "app/types.ts", typeOnly: true end record],
      pushes: [record file: "app/use.ts", line: 4, name: "push", array: true end record], diagnostics: set[],
      files: set["app/index.ts", "app/types.ts", "app/use.ts"] end record end type
  type Outcome(s: Spec): point product outcome: String, classes: Set(String) end product =
    record outcome: if s.value = "bad" then "threw" else "returned", classes: set[if s.value = "bad" then "rejected" else "accepted"] end record end type
  type Applied(s: Spec): point product outcome: String, classes: Set(String), result: String end product =
    record outcome: "returned", classes: set["accepted"], result: "3" end record end type
  type Chained(s: Spec): point product outcome: String, classes: Set(String), result: String end product =
    record outcome: if s.value = "bad" then "threw" else "returned", classes: set[if s.value = "bad" then "ran" else "accepted"], result: if s.value = "bad" then "" else "\"ok\"" end record end type
end module
`;
const binding = (compiler) => `import { resolve } from 'node:path';
import { refinement, source, specification } from '@archeonis/unvibe-verification';
import { examples } from '@archeonis/unvibe-verification/examples';
import { cliSession } from '@archeonis/unvibe-verification/cli-session';
import { lintInventory, lintObserver, lintScreen } from '@archeonis/unvibe-verification/oxlint-policy';
import { callSession, typescriptFacts } from '@archeonis/unvibe-verification/typescript';
const spec = specification('../shared/shared.uv');
const cliTool = source('../shared/tool.mjs'), implementation = source('../shared/impl.mjs'), pluginSource = source('../shared/plugin.mjs');
const typescript = ${JSON.stringify(compiler)};
const executable = resolve('node_modules/.bin/oxlint');
const requirements = { 'NO-DEBUGGER': { rule: 'no-debugger' }, 'SHARED-TODO': { rule: 'shared/no-todo' } };
const plugins = ['shared/plugin.mjs'];
const domain = { domain: 'Shared.specs' };
const workspace = { id: 'ts', version: '1', files: { declaration: 'Shared.files' }, typescript };
export default {
  cli: refinement(spec.claim('Shared.Made'), cliTool, { verifiers: { cases: examples({ cases: [{ name: 'make', args: [] }],
    observe: cliSession({ id: 'make', version: '1', runtime: 'node', steps: [{ args: ['make', 'out'] }], result: { record: { status: { exit: 0 }, paths: { tree: { under: 'out' } } } } }) }) } }),
  show: refinement(spec.claim('Shared.Shown'), cliTool, { verifiers: { cases: examples({ cases: { domain: 'Shared.commands' },
    observe: cliSession({ id: 'show', version: '1', runtime: 'node', fixture: [{ dir: 'in' }, { file: 'in/a.txt', text: 'x' }, { json: 'in/data.json', value: { k: 1 } }],
      steps: [{ args: [{ spread: { arg: 0 } }] }],
      result: { record: { status: { exit: 0 }, stdout: { stdout: 0 }, note: { file: 'in/a.txt', as: 'text' }, k: { json: { file: 'in/data.json', path: ['k'] } }, unchanged: { unchanged: { under: 'in' } } } } }) }) } }),
  lint: refinement(spec.claim('Shared.Diagnosed'), pluginSource, { verifiers: { cases: examples({ cases: { domain: 'Shared.lintCases' },
    observe: lintObserver({ id: 'lint', executable, plugins, requirements }) }) } }),
  messages: refinement(spec.claim('Shared.Messages'), pluginSource, { verifiers: { cases: examples({ cases: { domain: 'Shared.messageCases' },
    observe: lintObserver({ id: 'messages', executable, plugins, requirements, report: 'diagnostics' }) }) } }),
  screen: refinement(spec.claim('Shared.Screen'), implementation, { verifiers: { lint: lintScreen({ id: 'screen', executable, plugins, requirements, selection: 'Shared.requirements' }) } }),
  inventory: refinement(spec.claim('Shared.Inventory'), pluginSource, { verifiers: { inventory: examples({ cases: [{ name: 'plugin and mapping', args: [] }],
    observe: lintInventory({ id: 'inventory', executable, plugins, requirements, caseSets: ['Shared.lintCases'] }) }) } }),
  facts: refinement(spec.claim('Shared.Facts'), implementation, { verifiers: { cases: examples({ cases: domain,
    observe: typescriptFacts({ ...workspace, id: 'facts', query: { record: { statements: { statements: { file: 'app/use.ts' } }, exports: { exports: { file: 'app/use.ts' } },
      forwards: { forwards: { file: 'app/index.ts' } }, imports: { imports: { file: 'app/use.ts' } },
      pushes: { memberCalls: { names: ['push', 'pop'], relations: { array: { assignable: { from: { receiver: {} }, to: { declared: { file: 'app/types.ts', name: 'Items' } } } } } } },
      diagnostics: { diagnostics: {} }, files: { programFiles: {} } } } }) }) } }),
  call: refinement(spec.claim('Shared.Outcome'), implementation, { verifiers: { cases: examples({ cases: domain,
    observe: callSession({ ...workspace, id: 'call', classes: [{ name: 'rejected', pattern: 'rejected' }], steps: [{ call: 'check', args: [{ field: [0, 'value'] }] }] }) }) } }),
  applied: refinement(spec.claim('Shared.Applied'), implementation, { verifiers: { cases: examples({ cases: domain,
    observe: callSession({ ...workspace, id: 'applied', result: true, steps: [{ call: 'apply', args: [{ stub: { returns: 3 } }, 'x'] }] }) }) } }),
  chained: refinement(spec.claim('Shared.Chained'), implementation, { verifiers: { cases: examples({ cases: domain,
    observe: callSession({ ...workspace, id: 'chained', result: true, classes: [{ name: 'ran', pattern: 'ran: ' }],
      steps: [{ call: 'make', as: 'thing' }, { call: { ref: 'thing', method: 'run' }, args: [{ field: [0, 'value'] }] }] }) }) } }),
};
`;

/**
 * @param {{ consumer: string, unified: (...args: string[]) => { status: number | null, stdout: string, stderr: string }, compiler: string }} options
 * `unified(...args)` runs `unvibe verify --json` with the arguments in the consumer.
 */
export function runSharedPaths({ consumer, unified, compiler }) {
  const testFiles = () => readdirSync(consumer, { recursive: true }).map(String).filter((file) => !file.startsWith("node_modules") && /\.(?:test|spec)\.[cm]?[jt]sx?$/u.test(file)).sort();
  const testsBefore = testFiles();
  const write = (path, text) => { mkdirSync(join(consumer, path, ".."), { recursive: true }); writeFileSync(join(consumer, path), text); };
  write("shared/tool.mjs", tool);
  write("shared/impl.mjs", implementation);
  write("shared/plugin.mjs", plugin);
  write("shared/shared.uv", specification);
  write("refinements/shared.refinement.ts", binding(compiler));
  const run = (...args) => { const result = unified("--binding", "refinements/shared.refinement.ts", ...args); return { status: result.status, report: JSON.parse(result.stdout), raw: result }; };
  const verdicts = (report) => Object.fromEntries(report.obligations.map(({ key, checks }) => [key, checks.map(({ result }) => result.verdict)]));
  const keys = ["applied", "call", "chained", "cli", "facts", "inventory", "lint", "messages", "screen", "show"];
  const all = run();
  const brief = (report) => report.obligations.map(({ key, checks }) => `${key}: ${checks.map(({ result }) => `${result?.verdict} ${result?.reason ?? ""} ${JSON.stringify(result?.detail ?? "").slice(0, 700)}`).join("; ")}`).join("\n");
  assert.equal(all.status, 0, brief(all.report));
  assert.deepEqual(Object.keys(verdicts(all.report)).sort(), keys);
  for (const [key, list] of Object.entries(verdicts(all.report))) assert.ok(list.length && list.every((verdict) => verdict === "passed"), `${key}: ${list}`);

  // Each path refutes a deviating real implementation or a deviating expectation, by the specification alone.
  const original = { tool, implementation, plugin, specification };
  const refutes = (key, files, restore) => {
    for (const [path, text] of Object.entries(files)) assert.notEqual(text, readFileSync(join(consumer, path), "utf8"), `${key}: the deviation changes nothing`);
    for (const [path, text] of Object.entries(files)) write(path, text);
    const result = run("--obligation", key);
    for (const [path, text] of Object.entries(restore)) write(path, text);
    assert.equal(result.status, 1, `${key}: ${result.raw.stdout}${result.raw.stderr}`);
    assert.ok(verdicts(result.report)[key].includes("refuted"), `${key}: ${JSON.stringify(verdicts(result.report))}`);
  };
  const impl = { "shared/impl.mjs": original.implementation }, toolFile = { "shared/tool.mjs": original.tool }, pluginFile = { "shared/plugin.mjs": original.plugin }, spec = { "shared/shared.uv": original.specification };
  refutes("cli", { "shared/tool.mjs": original.tool.replace("index.txt", "other.txt") }, toolFile);
  refutes("show", { "shared/tool.mjs": original.tool.replace("console.log('hello')", "console.log('goodbye')") }, toolFile);
  refutes("call", { "shared/impl.mjs": original.implementation.replace("throw new Error('rejected: ' + value)", "undefined") }, impl);
  refutes("applied", { "shared/impl.mjs": original.implementation.replace("fn(value)", "0") }, impl);
  refutes("chained", { "shared/impl.mjs": original.implementation.replace("return 'ok'", "return 'no'") }, impl);
  refutes("lint", { "shared/plugin.mjs": original.plugin.replace("context.report", "void") }, pluginFile);
  refutes("messages", { "shared/plugin.mjs": original.plugin.replace("'todo call'", "'a todo'") }, pluginFile);
  refutes("screen", { "shared/impl.mjs": `debugger;\n${original.implementation}` }, impl);
  const withoutCleanTodo = original.specification.replace(`end record,\n    record requirement: "SHARED-TODO", source: "const a = 1;\\n", expect: [] end record]`, "end record]");
  assert.notEqual(withoutCleanTodo, original.specification);
  refutes("inventory", { "shared/shared.uv": withoutCleanTodo }, spec);
  refutes("facts", { "shared/shared.uv": original.specification.replace('kind: "ExpressionStatement"', 'kind: "EmptyStatement"') }, spec);

  const final = run();
  assert.equal(final.status, 0, final.raw.stdout + final.raw.stderr);
  // The project holds no verifier modules and no generated tests: the shared directory and the binding are all that this verification added.
  assert.deepEqual(readdirSync(join(consumer, "shared")).sort(), ["impl.mjs", "plugin.mjs", "shared.uv", "tool.mjs"]);
  assert.deepEqual(testFiles(), testsBefore, "verification generated no test files");
  return { obligations: keys, binding: readFileSync(join(consumer, "refinements/shared.refinement.ts"), "utf8") };
}
