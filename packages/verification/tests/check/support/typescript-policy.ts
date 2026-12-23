import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { buildVerificationPlan, executeVerificationPlan, readVerificationState } from "@archeonis/unvibe-verification";

export const debuggerRule = 'record id:"debugger",observation:"typescript.ast",predicate:"StaticChecks.NoDebugger",mode:"each" end record';
export const literalRule = 'record id:"literal",observation:"typescript.imports",predicate:"StaticChecks.Import",mode:"each" end record';
export const graphRule = 'record id:"layer",observation:"typescript.projectDependencies",argument:"StaticChecks.Layer",predicate:"StaticChecks.Allowed",mode:"each" end record';
export const directCallRule = 'record id:"todo",observation:"typescript.directCalls",predicate:"StaticChecks.NoTodo",mode:"each" end record';

export async function policyProject(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(),"uv-ts-policy-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const plugin = new URL("../../../../plugin-typescript/",import.meta.url);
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
  await put("unvibe.plugins.json",'{"plugins":["@archeonis/unvibe-plugin-typescript"]}');
  await put("tsconfig.json",'{"compilerOptions":{"module":"ESNext","moduleResolution":"Bundler","allowJs":true},"include":["src/**/*","fixtures/**/*"]}');
  const spec = (rules: string, { sources = "src/**/*", from = "src/domain/**", forbidden = "src/http/**", literal = "blocked", extra = "" } = {}) =>
    put("spec/static.uv", `import Ast.* import Call.* import Dependency.* import Metrics.* import StaticRules.*
module StaticChecks
  requires Ast.* Call.* Dependency.* Metrics.* StaticRules.* end requires
  type sources: point String = ${JSON.stringify(sources)} end type
  type Layer: point Dependency.Scope = record fromPattern:${JSON.stringify(from)},targetPattern:${JSON.stringify(forbidden)} end record end type
  type Allowed(edge: Dependency.ScopedEdge) = edge.targetMatches = false end type
  type Import(edge: Dependency.Specifier) = edge.specifier != ${JSON.stringify(literal)} end type
  type NoDebugger(node: Ast.Node) = node.kind != "DebuggerStatement" end type
  type NoTodo(call: Call.Direct) = call.name != "todo" end type
  ${extra}
  type rules: point Set(StaticRules.Rule) = set[${rules}] end type
end module`);
  const plan = () => buildVerificationPlan({projectRoot:root});
  async function run(key?: string) {
    const inventory = await plan();
    const check = key ? inventory.obligations.find((obligation) => obligation.key === `static:${key}`)?.verifiers[0] : inventory.obligations[0]?.verifiers[0];
    assert.ok(check);
    const results = await executeVerificationPlan({plan,checkIds:[check.id]});
    const result = results.find((entry) => entry.id === check.id)?.result;
    assert.ok(result);
    return result;
  }
  return {root,put,spec,plan,run,list:async () => readVerificationState(await plan())};
}
