import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export function runTypeScriptPolicyScenario({ root, verify }) {
  const put = (path, text) => {
    mkdirSync(dirname(join(root,path)), { recursive:true });
    writeFileSync(join(root,path),text);
  };
  const bindings = [
    ["debugger","ast","NoDebugger"],["any","keywords","NoAny"],["identifier","identifiers","NoFoo"],
    ["params","functions","Limit"],["literal","imports","AllowedImport"],["layer","projectDependencies","AllowedLayer","Layer"],
    ["clean_fixture","directCalls","NoTodo",undefined,"fixtures/clean.mjs","Clean"],
    ["negative_fixture","directCalls","NoTodo",undefined,"fixtures/negative.mjs","TodoWitness"],
  ];
  const types = { ast:"Ast.Node", keywords:"Ast.Keyword", identifiers:"Ast.Identifier", functions:"Metrics.Function",
    imports:"Dependency.Specifier", projectDependencies:"Dependency.ScopedEdge", directCalls:"Call.Direct" };
  put("package.json",JSON.stringify({unvibe:{plugins:["@archeonis/unvibe-plugin-typescript"]}}));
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
  ${bindings.map(([id,observation,predicate,argument,sources,expect])=>`
  type ${id}Scope:point product kind:String,sources:String${expect ? ",expect:product declaration:String end product,message:String" : ""} end product =
    record kind:"each",sources:${sources ? JSON.stringify(sources) : "sources"}${expect ? `,expect:record declaration:"StaticChecks.${expect}" end record,message:"Avoid todo calls"` : ""} end record end type
  refinement ${id}
    abstract predicate StaticChecks.${predicate} end abstract
    observation ${types[observation]} scope StaticChecks.${id}Scope${argument ? ` carrier StaticChecks.${argument}` : ""}
  end refinement`).join("\n  ")}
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
    return Object.fromEntries(report.obligations.map(({key,checks:[check]})=>[key.slice("StaticChecks.".length),check]));
  };
  const clean = run(0);
  assert.equal(clean.layer.result.detail.checked,1);
  assert.equal(clean["negative_fixture"].result.detail.findings.length,2);
  assert.match(clean["negative_fixture"].result.detail.findings[0].message,/Avoid todo/u);
  for (const [body,id] of [
    ["// oxlint-disable-next-line no-debugger\ndebugger;", "debugger"], ["let value: any;", "any"], ["const foo = 1;", "identifier"],
    ["const f = (a,b,c) => 0;", "params"], ['import type { Foo } from "blocked";', "literal"],
    ['export {} from "../http/handler.js";', "layer"],
  ]) {
    put("src/domain/use.ts",body);
    assert.equal(run(1,"--obligation",`StaticChecks.${id}`)[id].result.verdict,"refuted");
  }
  put(entry,source.replace("ParameterLimit: point Int = 2","ParameterLimit: point Int = 3"));
  put("src/domain/use.ts","const f = (a,b,c) => 0;");
  assert.equal(run(0,"--obligation","StaticChecks.params").params.result.verdict,"passed");
  put(entry,source);
  put("src/domain/use.ts",'import "blocked ";');
  assert.equal(run(0,"--obligation","StaticChecks.literal").literal.result.verdict,"passed");
  put("src/domain/use.ts",'void import("blocked");');
  assert.equal(run(1,"--obligation","StaticChecks.literal").literal.result.verdict,"inconclusive");
  put("src/domain/use.ts",'export {} from "../missing.js";');
  assert.equal(run(1,"--obligation","StaticChecks.layer").layer.result.verdict,"inconclusive");
  put("src/domain/use.ts",'export {} from "../http/handler.js";');
  put(entry,source.replace('"src/**/*.ts"','"src/domain/*.ts"'));
  assert.equal(run(1,"--obligation","StaticChecks.layer").layer.result.verdict,"inconclusive");
  put(entry,source.replace('"src/**/*.ts"','"src/http/*.ts"'));
  assert.equal(run(1,"--obligation","StaticChecks.layer").layer.result.verdict,"inconclusive");
  put(entry,source.replace('targetPattern:"src/http/**"','targetPattern:"src/shared/type.ts"'));
  put("src/domain/use.ts",'export type {Type} from "../shared/type.js";');
  run(0,"--obligation","StaticChecks.layer");
  put("src/shared/type.ts",'export type Type = number;');
  assert.equal(run(0,"--list").layer.freshness,"stale");
  assert.equal(run(1,"--obligation","StaticChecks.layer").layer.result.verdict,"refuted");
  put("fixtures/negative.mjs",'todo(); // the second call is absent');
  assert.equal(run(1,"--obligation","StaticChecks.negative_fixture")["negative_fixture"].result.verdict,"refuted");
  put("fixtures/clean.mjs",'todo();');
  assert.equal(run(1,"--obligation","StaticChecks.clean_fixture")["clean_fixture"].result.verdict,"refuted");
  put(entry,source.replace('column:9,message:"Avoid todo calls"','column:9,message:"Incorrect finding"'));
  put("fixtures/negative.mjs",'todo(); todo();');
  assert.equal(run(1,"--obligation","StaticChecks.negative_fixture")["negative_fixture"].result.verdict,"refuted");
  assert.doesNotMatch(readFileSync(join(root,"proof-obligations.lock"),"utf8"),/archunit|oxlint/iu);
}
