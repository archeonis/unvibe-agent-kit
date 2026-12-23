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
}
