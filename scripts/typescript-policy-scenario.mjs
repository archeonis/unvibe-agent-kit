import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export function runTypeScriptPolicyScenario({ root, verify }) {
  const put = (path, text) => {
    mkdirSync(dirname(join(root,path)), { recursive:true });
    writeFileSync(join(root,path),text);
  };
  put("unvibe.plugins.json", '{"plugins":["@archeonis/unvibe-plugin-typescript"]}');
  put("tsconfig.json",'{"compilerOptions":{"module":"ESNext","moduleResolution":"Bundler","allowJs":true},"include":["src/**/*","fixtures/**/*"]}');
  const entry = "spec/static.uv";
  const source = `import Ast.* import Call.* import Dependency.* import Metrics.* import StaticRules.*
module StaticChecks
  requires Ast.* Call.* Dependency.* Metrics.* StaticRules.* end requires
  type sources: point String = "src/**/*.ts" end type
  type DeniedSpecifier: point String = "blocked" end type
  type ParameterLimit: point Int = 2 end type
  type Layer: point Dependency.Scope = record fromPattern:"src/domain/**",targetPattern:"src/http/**" end record end type
  type NoDebugger(node: Ast.Node) = node.kind != "DebuggerStatement" end type
  type NoAny(node: Ast.Keyword) = node.text != "any" end type
  type NoFoo(node: Ast.Identifier) = node.name != "foo" end type
  type NoTodo(call: Call.Direct) = call.name != "todo" end type
  type Limit(fn: Metrics.Function) = fn.parameterCount <= ParameterLimit end type
  type AllowedImport(edge: Dependency.Specifier) = edge.specifier != DeniedSpecifier end type
  type AllowedLayer(edge: Dependency.ScopedEdge) = edge.targetMatches = false end type
  type Clean: point List(StaticRules.ExpectedFinding) = [] end type
  type TodoWitness: point List(StaticRules.ExpectedFinding) = [
    record file:"fixtures/negative.mjs",line:1,column:1,message:"Avoid todo calls" end record,
    record file:"fixtures/negative.mjs",line:1,column:9,message:"Avoid todo calls" end record] end type
  type rules: point Set(StaticRules.Rule) = set[
    record id:"debugger",observation:"typescript.ast",predicate:"StaticChecks.NoDebugger",mode:"each" end record,
    record id:"any",observation:"typescript.keywords",predicate:"StaticChecks.NoAny",mode:"each" end record,
    record id:"identifier",observation:"typescript.identifiers",predicate:"StaticChecks.NoFoo",mode:"each" end record,
    record id:"params",observation:"typescript.functions",predicate:"StaticChecks.Limit",mode:"each" end record,
    record id:"literal",observation:"typescript.imports",predicate:"StaticChecks.AllowedImport",mode:"each" end record,
    record id:"layer",observation:"typescript.projectDependencies",argument:"StaticChecks.Layer",predicate:"StaticChecks.AllowedLayer",mode:"each" end record,
    record id:"clean-fixture",sources:"fixtures/clean.mjs",observation:"typescript.directCalls",predicate:"StaticChecks.NoTodo",mode:"each",
      message:"Avoid todo calls",expect:"StaticChecks.Clean" end record,
    record id:"negative-fixture",sources:"fixtures/negative.mjs",observation:"typescript.directCalls",predicate:"StaticChecks.NoTodo",mode:"each",
      message:"Avoid todo calls",expect:"StaticChecks.TodoWitness" end record
  ] end type
end module`;
  put(entry,source);
  put("src/domain/use.ts",'import type {Type} from "../shared/type.js"; export type Result = Type;');
  put("src/shared/type.d.ts",'export type Type = number;');
  put("src/http/handler.ts",'export const handler = 1;');
  put("fixtures/clean.mjs",'function todo() {}\nobj.todo();');
  put("fixtures/negative.mjs",'todo(); todo();');
  const run = (status, ...args) => {
    const child = verify(...args);
    assert.ifError(child.error);
    assert.equal(child.status,status,child.stdout+child.stderr);
    const report = JSON.parse(child.stdout);
    assert.ok(Array.isArray(report.obligations),child.stdout+child.stderr);
    return Object.fromEntries(report.obligations.map(({key,checks:[check]})=>[key.slice(7),check]));
  };
  const clean = run(0);
  assert.equal(clean.layer.result.detail.checked,1);
  assert.equal(clean["negative-fixture"].result.detail.findings.length,2);
  assert.match(clean["negative-fixture"].result.detail.findings[0].message,/Avoid todo/u);
  for (const [body,id] of [
    ["// oxlint-disable-next-line no-debugger\ndebugger;", "debugger"], ["let value: any;", "any"], ["const foo = 1;", "identifier"],
    ["const f = (a,b,c) => 0;", "params"], ['import type { Foo } from "blocked";', "literal"],
    ['export {} from "../http/handler.js";', "layer"],
  ]) {
    put("src/domain/use.ts",body);
    assert.equal(run(1,"--obligation",`static:${id}`)[id].result.verdict,"refuted");
  }
  put(entry,source.replace("ParameterLimit: point Int = 2","ParameterLimit: point Int = 3"));
  put("src/domain/use.ts","const f = (a,b,c) => 0;");
  assert.equal(run(0,"--obligation","static:params").params.result.verdict,"passed");
  put(entry,source);
  put("src/domain/use.ts",'import "blocked ";');
  assert.equal(run(0,"--obligation","static:literal").literal.result.verdict,"passed");
  put("src/domain/use.ts",'void import("blocked");');
  assert.equal(run(1,"--obligation","static:literal").literal.result.verdict,"inconclusive");
  put("src/domain/use.ts",'export {} from "../missing.js";');
  assert.equal(run(1,"--obligation","static:layer").layer.result.verdict,"inconclusive");
  put("src/domain/use.ts",'export {} from "../http/handler.js";');
  put(entry,source.replace('"src/**/*.ts"','"src/domain/*.ts"'));
  assert.equal(run(1,"--obligation","static:layer").layer.result.verdict,"inconclusive");
  put(entry,source.replace('"src/**/*.ts"','"src/http/*.ts"'));
  assert.equal(run(1,"--obligation","static:layer").layer.result.verdict,"inconclusive");
  put(entry,source.replace('targetPattern:"src/http/**"','targetPattern:"src/shared/type.ts"'));
  put("src/domain/use.ts",'export type {Type} from "../shared/type.js";');
  run(0,"--obligation","static:layer");
  put("src/shared/type.ts",'export type Type = number;');
  assert.equal(run(0,"--list").layer.freshness,"stale");
  assert.equal(run(1,"--obligation","static:layer").layer.result.verdict,"refuted");
  put("fixtures/negative.mjs",'todo(); // the second call is absent');
  assert.equal(run(1,"--obligation","static:negative-fixture")["negative-fixture"].result.verdict,"refuted");
  put("fixtures/clean.mjs",'todo();');
  assert.equal(run(1,"--obligation","static:clean-fixture")["clean-fixture"].result.verdict,"refuted");
  put(entry,source.replace('column:9,message:"Avoid todo calls"','column:9,message:"Incorrect finding"'));
  put("fixtures/negative.mjs",'todo(); todo();');
  assert.equal(run(1,"--obligation","static:negative-fixture")["negative-fixture"].result.verdict,"refuted");
  assert.doesNotMatch(readFileSync(join(root,"proof-obligations.lock"),"utf8"),/archunit|oxlint/iu);
}
