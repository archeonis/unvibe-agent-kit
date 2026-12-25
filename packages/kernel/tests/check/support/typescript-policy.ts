import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { buildVerificationPlan, executeVerificationPlan, readVerificationState } from "@archeonis/unvibe-verification";

type Rule = Readonly<{id:string;observation:string;predicate:string;argument?:string;message?:string;expect?:string;sources?:string}>;
export const debuggerRule = {id:"debugger",observation:"Ast.Node",predicate:"StaticChecks.NoDebugger"};
export const literalRule = {id:"literal",observation:"Dependency.Specifier",predicate:"StaticChecks.Import"};
export const graphRule = {id:"layer",observation:"Dependency.ScopedEdge",argument:"StaticChecks.Layer",predicate:"StaticChecks.Allowed"};
export const directCallRule = {id:"todo",observation:"Call.Direct",predicate:"StaticChecks.NoTodo"};

export const ruleDeclaration = ({id,predicate,observation,argument,expect,sources}: Rule) =>
  `refinement ${id} abstract predicate ${predicate} end abstract observation ${observation}
    scope StaticChecks.${expect || sources ? id+"Scope" : "Scope"}${argument ? " carrier "+argument : ""} end refinement`;

export async function policyProject(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(),"uv-ts-policy-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const plugin = new URL("../../../../../plugins/plugin-typescript/",import.meta.url);
  const scope = join(root,"node_modules/@archeonis");
  await mkdir(scope,{recursive:true});
  await symlink(fileURLToPath(plugin),join(scope,"unvibe-plugin-typescript"),"dir");
  const require = createRequire(new URL("package.json",plugin));
  await symlink(dirname(require.resolve("typescript/package.json")),join(root,"node_modules/typescript"),"dir");
  const put = async (path: string, value: string) => {
    const file = join(root,path);
    await mkdir(dirname(file),{recursive:true});
    await writeFile(file,value);
  };
  await put("package.json",JSON.stringify({unvibe:{plugins:["@archeonis/unvibe-plugin-typescript"]}}));
  await put("tsconfig.json",'{"compilerOptions":{"module":"ESNext","moduleResolution":"Bundler","allowJs":true},"include":["src/**/*","fixtures/**/*"]}');
  const spec = async (rules: Rule | readonly Rule[], { sources = "src/**/*", from = "src/domain/**", forbidden = "src/http/**", literal = "blocked", extra = "" } = {}) => {
    const declarations = Array.isArray(rules) ? rules as readonly Rule[] : [rules as Rule];
    const bounds = declarations.filter(({sources,expect})=>sources || expect).map(({id,expect,message,sources})=>`
  type ${id}Scope:point product kind:String,sources:String${expect ? ",expect:product declaration:String end product,message:String" : ""} end product =
    record kind:"each",sources:${sources ? JSON.stringify(sources) : "sources"}${expect ? `,expect:record declaration:${JSON.stringify(expect)} end record,message:${JSON.stringify(message ?? "")}` : ""} end record end type`);
    await put("spec/static.uv", `import Ast.* import Call.* import Dependency.* import Metrics.* import StaticRules.*
module StaticChecks
  requires Ast.* Call.* Dependency.* Metrics.* StaticRules.* end requires
  type sources: point String = ${JSON.stringify(sources)} end type
  type Layer: point Dependency.Scope = record fromPattern:${JSON.stringify(from)},targetPattern:${JSON.stringify(forbidden)} end record end type
  type Allowed(edge: Dependency.ScopedEdge) = edge.targetMatches = false end type
  type Import(edge: Dependency.Specifier) = edge.specifier != ${JSON.stringify(literal)} end type
  type NoDebugger(node: Ast.Node) = node.kind != "DebuggerStatement" end type
  type NoTodo(call: Call.Direct) = call.name != "todo" end type
  type Scope:point product kind:String,sources:String end product = record kind:"each",sources:sources end record end type
  ${bounds.join("\n")}
  ${extra}
  ${declarations.map(ruleDeclaration).join("\n  ")}
end module`);
  };
  const plan = () => buildVerificationPlan({projectRoot:root});
  async function run(key?: string) {
    const inventory = await plan();
    const check = key ? inventory.obligations.find((obligation) => obligation.key === `StaticChecks.${key}`)?.verifiers[0] : inventory.obligations[0]?.verifiers[0];
    assert.ok(check);
    const results = await executeVerificationPlan({plan,checkIds:[check.id]});
    const result = results.find((entry) => entry.id === check.id)?.result;
    assert.ok(result);
    return result;
  }
  return {root,put,spec,plan,run,list:async () => readVerificationState(await plan())};
}
