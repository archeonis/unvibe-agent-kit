import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import fc from "fast-check";
import { createPointOracle } from "@archeonis/unvibe-verification";
import { debuggerRule, directCallRule, policyProject } from "./support/typescript-policy.ts";

// The fixture and policy are both .uv declarations; the actual evidence comes from the TypeScript compiler API.
const caseRule = directCallRule.replace('mode:"each" end record',
  'mode:"each", message:"todo call",expect:"StaticChecks.Diagnosed" end record');
const expected = (list: string) => `type Diagnosed: point List(StaticRules.ExpectedFinding) = ${list} end type`;
const finding = (line: number, column: number, message = "todo call") =>
  `record file:"src/main.js",line:${line},column:${column},message:${JSON.stringify(message)} end record`;

test("clean and violating source fixtures compare exact diagnostic positions, messages and multiplicity", async (t) => {
  const p=await policyProject(t);
  await p.put("src/main.js","todo(); todo();\n");
  await p.spec(caseRule,{extra:expected(`[${finding(1,1)},${finding(1,9)}]`)});
  const result=await p.run();
  assert.equal(result.verdict,"passed");
  assert.equal((result.detail as {findings: unknown[]}).findings.length,2);
  for (const list of [`[${finding(1,1)}]`,`[${finding(1,1)},${finding(2,1)}]`,
    `[${finding(1,1)},${finding(1,9,"a different message")}]`, "[]"]) {
    await p.spec(caseRule,{extra:expected(list)});
    assert.equal((await p.run()).verdict,"refuted");
  }
  await p.put("src/main.js","obj.todo();\n");
  assert.equal((await p.run()).verdict,"passed");
  await p.spec(caseRule,{extra:expected(`[${finding(1,1)}]`)});
  assert.equal((await p.run()).verdict,"refuted");
});

test("generated .uv source samples exercise the same direct-call rule", async (t) => {
  const p=await policyProject(t);
  await p.put("samples.uv",`module Samples
    type Source(flag:Bool):point String = if flag = true then "todo();" else "log(1);" end type
  end module`);
  const oracle=await createPointOracle({projectRoot:p.root,specification:"samples.uv",declaration:"Samples.Source"});
  await p.spec(directCallRule);
  const seen=new Set<boolean>();
  await fc.assert(fc.asyncProperty(fc.boolean(),async(flag)=>{
    seen.add(flag);
    const source=oracle.expected([flag]);
    assert.equal(typeof source,"string");
    await p.put("src/main.js",String(source));
    assert.equal((await p.run()).verdict,flag ? "refuted" : "passed");
  }),{seed:3,numRuns:4,examples:[[true],[false]]});
  assert.deepEqual(seen,new Set([true,false]));
});

test("editing only the .uv threshold changes the same TypeScript function finding", async (t) => {
  const p=await policyProject(t);
  await p.put("src/main.js","export const many = (a,b,c) => a;");
  const rule='record id:"params",observation:"typescript.functions",predicate:"StaticChecks.Params",mode:"each" end record';
  const spec = (limit: number) => p.spec(rule,{extra:`type Limit:point Int = ${limit} end type
    type Params(fn:Metrics.Function) = fn.parameterCount <= Limit end type`});
  await spec(2);
  assert.equal((await p.run()).verdict,"refuted");
  const source=await readFile(join(p.root,"src/main.js"));
  await spec(3);
  assert.equal((await p.list())[0].freshness,"stale");
  assert.equal((await p.run()).verdict,"passed");
  assert.deepEqual(await readFile(join(p.root,"src/main.js")),source);
});

test("a .uv rule list can require an exact inventory of named checks", async (t) => {
  const p=await policyProject(t);
  await p.put("src/main.js","export {};");
  await p.spec(`${directCallRule}, ${debuggerRule}`);
  const file=join(p.root,"spec/static.uv");
  const original=await readFile(file,"utf8");
  const checked=original.replace("type rules: point Set(StaticRules.Rule)","type rules: point Restricted(Set(StaticRules.Rule), rules => (collect set rule in rules yield rule.id end collect) = set[\"todo\",\"debugger\"])");
  await p.put("spec/static.uv",checked);
  assert.equal((await p.plan()).obligations.length,2);
  await p.put("spec/static.uv",checked.replace(`, ${debuggerRule}`,""));
  await assert.rejects(p.plan(),/contract|belong|membership|Point/u);
  await p.put("spec/static.uv",original.replace(debuggerRule,directCallRule.replace("typescript.directCalls","typescript.ast")));
  await assert.rejects(p.plan(),/duplicate static rule/);
});

test("listing is read-only and tracked configuration changes reopen a rule fixture", async (t) => {
  const p=await policyProject(t);
  await p.put("src/main.js","todo();");
  await p.spec(caseRule,{extra:expected(`[${finding(1,1)}]`)});
  const lock=join(p.root,"proof-obligations.lock");
  assert.equal((await p.list())[0].freshness,"not-run");
  await assert.rejects(readFile(lock),{code:"ENOENT"});
  assert.equal((await p.run()).verdict,"passed");
  const before=await readFile(lock);
  assert.equal((await p.list())[0].freshness,"current");
  await p.put("tsconfig.json",'{"compilerOptions":{"module":"ESNext","moduleResolution":"Bundler","allowJs":true,"strict":true},"include":["src/**/*"]}');
  assert.equal((await p.list())[0].freshness,"stale");
  assert.deepEqual(await readFile(lock),before);
});

test("a fixture using spaces, hash and Unicode keeps the exact source identity", async (t) => {
  const p=await policyProject(t);
  const file="fixtures/ä # demo.mjs";
  await p.put(file,"todo();");
  const rule=caseRule.replace('mode:"each"',`sources:${JSON.stringify(file)},mode:"each"`);
  await p.put("src/main.ts","export {};");
  await p.spec(rule,{extra:expected(`[record file:${JSON.stringify(file)},line:1,column:1,message:"todo call" end record]`)});
  assert.equal((await p.run()).verdict,"passed");
  await p.put(file,"\ntodo();");
  assert.equal((await p.run()).verdict,"refuted");
});
