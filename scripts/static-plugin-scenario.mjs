import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export function runStaticPluginScenario({ root, verify }) {
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const entry = "spec/static.uv";
  const types = {
    ast:"Ast.Node", controlBodies:"Ast.ControlBody", dependencies:"Dependency.Edge",
    keywords:"Ast.Keyword", functions:"Metrics.Function", memberCalls:"Call.Member",
  };
  put("package.json",JSON.stringify({unvibe:{plugins:["@archeonis/unvibe-plugin-typescript"]}}));
  const declaration = (id,predicate,observation) => `refinement ${id}
    abstract predicate StaticChecks.${predicate} end abstract
    observation ${types[observation]} scope StaticChecks.Scope
  end refinement`;
  const source = "src/control.ts";
  const sourceText = `declare const ready: boolean
declare function consume(value: number): void
declare function finish(): void
if (ready) {
  consume(
    1
  )
}
if (ready) { consume(2); finish() }
while (ready) consume(3)
if (ready) {
  consume(4)
  finish()
}
`;
  put(source, sourceText);
  put("tsconfig.json", '{"compilerOptions":{"target":"ES2022","module":"NodeNext"},"include":["src/**/*.ts"]}');
  const baseline = `import Ast.*
module StaticChecks
  requires Ast.* end requires
  type sources: point String = "src/**/*.ts" end type
  type NoDebugger(node: Ast.Node) = not Ast.isKind(node, "DebuggerStatement") end type
  type Scope:point product kind:String,sources:String end product = record kind:"each",sources:sources end record end type
  ${declaration("no_debugger","NoDebugger","ast")}
end module
`;
  const run = (status, ...args) => {
    const result = verify(...args);
    assert.ifError(result.error);
    assert.equal(result.status, status, result.stdout + result.stderr);
    return JSON.parse(result.stdout).obligations;
  };
  put(entry, baseline);
  assert.equal(run(0, "--list").find(({ key }) => key === "StaticChecks.no_debugger").checks[0].freshness, "not-run");
  assert.equal(run(0).find(({ key }) => key === "StaticChecks.no_debugger").assessment, "accepted");
  const lock = join(root, "proof-obligations.lock");
  const before = readFileSync(lock, "utf8");
  const guarded = [source,"tsconfig.json","package.json"];
  const originals = guarded.map((path) => readFileSync(join(root, path)));
  const withRule = baseline.replace("end module",`  type OneStatementBody(body: Ast.ControlBody) = body.statementCount = 1 end type
  ${declaration("one_statement_body","OneStatementBody","controlBodies")}
end module`);
  put(entry, withRule);
  const listing = run(0, "--list");
  assert.equal(listing.find(({ key }) => key === "StaticChecks.no_debugger").checks[0].freshness, "stale");
  assert.equal(readFileSync(lock, "utf8"), before);
  const check = run(1).find(({ key }) => key === "StaticChecks.one_statement_body").checks[0];
  assert.deepEqual(check.selection.observations,["Ast.ControlBody"]);
  assert.equal(check.selection.key,"static");
  const rejected = check.result;
  assert.equal(rejected.verdict, "refuted");
  assert.equal(rejected.detail.checked, 4);
  assert.deepEqual(rejected.detail.findings.map(({ location }) => location), [
    { file: source, line: 9, column: 12 }, { file: source, line: 11, column: 12 },
  ]);
  assert.ok(rejected.detail.findings.every(({ point }) => point.includes('"statementCount",["int","2"]')));
  put(entry, withRule.replace("statementCount = 1", "statementCount <= 2"));
  const accepted = run(0).find(({ key }) => key === "StaticChecks.one_statement_body");
  assert.equal(accepted.assessment,"accepted");
  assert.equal(accepted.checks[0].result.detail.observed,rejected.detail.observed);
  assert.equal(accepted.checks[0].result.detail.checked,rejected.detail.checked);
  assert.deepEqual(accepted.checks[0].result.detail.findings,[]);
  for (const [index, path] of guarded.entries()) assert.deepEqual(readFileSync(join(root, path)), originals[index]);
  put("tsconfig.json", JSON.stringify({ compilerOptions: { target: "ES2022", module: "ESNext",
    moduleResolution: "Bundler", paths: { "@infra/*": ["./design/infra/*"] } }, include: ["design/**/*.ts"] }));
  put("design/domain/export.ts", 'export { service } from "@infra/service"');
  put("design/domain/port.ts", "export type Port = string");
  put("design/infra/service.ts", 'import type { Port } from "../domain/port.js"\nexport const service: Port = "ok"');
  put("design/style.ts", `declare function use(value: number): void
let marker = 0
const literal = "let" // let in a comment
function loose(a: number, b: number) { use(a); use(a); use(b) }
function tight(a: number) { use(a); use(a); use(a) }
function arrayCall(xs: number[]) { xs.push(1) }
function customCall(custom: { push(n: number): void }) { custom.push(1) }
`);
  const policies = [
    ["direction","dependencies","Direction"],["types_only","dependencies","TypeBoundary"],["style","ast","Style"],
    ["keyword","keywords","Keywords"],["cohesion","functions","Cohesion"],["receiver","memberCalls","NoArrayPush"],
  ];
  put(entry, `import Ast.*
import Metrics.*
import Dependency.*
import Call.*
module StaticChecks
  requires Ast.* Metrics.* Dependency.* Call.* end requires
  type sources: point String = "design/**/*.ts" end type
  type Direction(edge: Dependency.Edge) = edge.target != "design/infra/service.ts" end type
  type TypeBoundary(edge: Dependency.Edge) = edge.target != "design/domain/port.ts" or edge.typeOnly = true end type
  type Style(node: Ast.Node) = node.kind != "LetDeclaration" end type
  type Keywords(keyword: Ast.Keyword) = keyword.text != "let" end type
  type Cohesion(fn: Metrics.Function) = fn.totalPairs = 0 or fn.sharedPairs * 2 >= fn.totalPairs end type
  type NoArrayPush(call: Call.Member) = not (call.name = "push" and call.receiverIsArray = true) end type
  type Scope:point product kind:String,sources:String end product = record kind:"each",sources:sources end record end type
  ${policies.map(([id,observation,predicate])=>declaration(id,predicate,observation)).join("\n  ")}
end module`);
  const checks = Object.fromEntries(run(1).map(({ key, checks: [check] }) => [key, check.result]));
  for (const id of ["direction", "style", "keyword", "cohesion", "receiver"]) {
    assert.equal(checks[`StaticChecks.${id}`].verdict, "refuted", JSON.stringify(checks[`StaticChecks.${id}`]));
    assert.equal(checks[`StaticChecks.${id}`].detail.findings.length, 1, JSON.stringify(checks[`StaticChecks.${id}`]));
  }
  assert.equal(checks["StaticChecks.types_only"].verdict, "passed");
  assert.equal(checks["StaticChecks.types_only"].detail.checked, 2);
  assert.equal(checks["StaticChecks.direction"].detail.findings[0].location.file, "design/domain/export.ts");
  assert.match(checks["StaticChecks.direction"].detail.findings[0].point, /design\/infra\/service.ts/u);
  assert.match(checks["StaticChecks.cohesion"].detail.findings[0].point, /"sharedPairs",\["int","1"\]/u);
  assert.match(checks["StaticChecks.cohesion"].detail.findings[0].point, /"totalPairs",\["int","3"\]/u);
  const oldConfig = readFileSync(join(root, "tsconfig.json"), "utf8");
  put("tsconfig.json", oldConfig.replace("./design/infra/*", "./missing/*"));
  const stale = run(0, "--list").find(({ key }) => key === "StaticChecks.direction");
  assert.equal(stale.checks[0].freshness, "stale");
  assert.equal(run(1, "--obligation", "StaticChecks.direction")[0].checks[0].result.verdict, "inconclusive");

}
