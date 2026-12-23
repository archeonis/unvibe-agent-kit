import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export function runStaticPluginScenario({ root, verify }) {
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const entry = "spec/static.uv";
  const config = "unvibe.plugins.json";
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
  put(config, JSON.stringify({ plugins: ["@archeonis/unvibe-plugin-typescript"] }));
  put(source, sourceText);
  put("tsconfig.json", '{"compilerOptions":{"target":"ES2022","module":"NodeNext"},"include":["src/**/*.ts"]}');
  const baseline = `import Ast.*
import StaticRules.*
module StaticChecks
  requires Ast.* StaticRules.* end requires
  type sources: point String = "src/**/*.ts" end type
  type NoDebugger(node: Ast.Node) = not Ast.isKind(node, "DebuggerStatement") end type
  type rules: point Set(StaticRules.Rule) = set[
    record id:"no-debugger", observation:"typescript.ast", predicate:"StaticChecks.NoDebugger", mode:"each" end record
  ] end type
end module
`;
  const run = (status, ...args) => {
    const result = verify(...args);
    assert.ifError(result.error);
    assert.equal(result.status, status, result.stdout + result.stderr);
    return JSON.parse(result.stdout).obligations;
  };
  put(entry, baseline);
  assert.equal(run(0, "--list").find(({ key }) => key === "static:no-debugger").checks[0].freshness, "not-run");
  assert.equal(run(0).find(({ key }) => key === "static:no-debugger").assessment, "accepted");
  const lock = join(root, "proof-obligations.lock");
  const before = readFileSync(lock, "utf8");
  const guarded = [config, source, "tsconfig.json"];
  const originals = guarded.map((path) => readFileSync(join(root, path)));
  const withRule = baseline.replace("  type rules:", `  type OneStatementBody(body: Ast.ControlBody) = body.statementCount = 1 end type
  type rules:`).replace("mode:\"each\" end record", `mode:"each" end record,
    record id:"one-statement-body", observation:"typescript.controlBodies", predicate:"StaticChecks.OneStatementBody", mode:"each" end record`);
  put(entry, withRule);
  const listing = run(0, "--list");
  assert.equal(listing.find(({ key }) => key === "static:no-debugger").checks[0].freshness, "stale");
  assert.equal(readFileSync(lock, "utf8"), before);
  const rejected = run(1).find(({ key }) => key === "static:one-statement-body").checks[0].result;
  assert.equal(rejected.verdict, "refuted");
  assert.equal(rejected.detail.checked, 4);
  assert.deepEqual(rejected.detail.findings.map(({ location }) => location), [
    { file: source, line: 9, column: 12 }, { file: source, line: 11, column: 12 },
  ]);
  assert.ok(rejected.detail.findings.every(({ point }) => point.includes('"statementCount",["int","2"]')));
  put(entry, withRule.replace("statementCount = 1", "statementCount <= 2"));
  assert.equal(run(0, "--static", entry).find(({ key }) => key === "static:one-statement-body").assessment, "accepted");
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
  put(entry, `import Ast.*
import Metrics.*
import Dependency.*
import Call.*
import StaticRules.*
module StaticChecks
  requires Ast.* Metrics.* Dependency.* Call.* StaticRules.* end requires
  type sources: point String = "design/**/*.ts" end type
  type Direction(edge: Dependency.Edge) = edge.target != "design/infra/service.ts" end type
  type TypeBoundary(edge: Dependency.Edge) = edge.target != "design/domain/port.ts" or edge.typeOnly = true end type
  type Style(node: Ast.Node) = node.kind != "LetDeclaration" end type
  type Keywords(keyword: Ast.Keyword) = keyword.text != "let" end type
  type Cohesion(fn: Metrics.Function) = fn.totalPairs = 0 or fn.sharedPairs * 2 >= fn.totalPairs end type
  type NoArrayPush(call: Call.Member) = not (call.name = "push" and call.receiverIsArray = true) end type
  type rules: point Set(StaticRules.Rule) = set[
    record id:"direction", observation:"typescript.dependencies", predicate:"StaticChecks.Direction", mode:"each" end record,
    record id:"types-only", observation:"typescript.dependencies", predicate:"StaticChecks.TypeBoundary", mode:"each" end record,
    record id:"style", observation:"typescript.ast", predicate:"StaticChecks.Style", mode:"each" end record,
    record id:"keyword", observation:"typescript.keywords", predicate:"StaticChecks.Keywords", mode:"each" end record,
    record id:"cohesion", observation:"typescript.functions", predicate:"StaticChecks.Cohesion", mode:"each" end record,
    record id:"receiver", observation:"typescript.memberCalls", predicate:"StaticChecks.NoArrayPush", mode:"each" end record
  ] end type
end module`);
  const checks = Object.fromEntries(run(1, "--static", entry).map(({ key, checks: [check] }) => [key, check.result]));
  for (const id of ["direction", "style", "keyword", "cohesion", "receiver"]) {
    assert.equal(checks[`static:${id}`].verdict, "refuted", JSON.stringify(checks[`static:${id}`]));
    assert.equal(checks[`static:${id}`].detail.findings.length, 1, JSON.stringify(checks[`static:${id}`]));
  }
  assert.equal(checks["static:types-only"].verdict, "passed");
  assert.equal(checks["static:types-only"].detail.checked, 2);
  assert.equal(checks["static:direction"].detail.findings[0].location.file, "design/domain/export.ts");
  assert.match(checks["static:direction"].detail.findings[0].point, /design\/infra\/service.ts/u);
  assert.match(checks["static:cohesion"].detail.findings[0].point, /"sharedPairs",\["int","1"\]/u);
  assert.match(checks["static:cohesion"].detail.findings[0].point, /"totalPairs",\["int","3"\]/u);
  const oldConfig = readFileSync(join(root, "tsconfig.json"), "utf8");
  put("tsconfig.json", oldConfig.replace("./design/infra/*", "./missing/*"));
  const stale = run(0, "--list").find(({ key }) => key === "static:direction");
  assert.equal(stale.checks[0].freshness, "stale");
  assert.equal(run(1, "--obligation", "static:direction")[0].checks[0].result.verdict, "inconclusive");

}
