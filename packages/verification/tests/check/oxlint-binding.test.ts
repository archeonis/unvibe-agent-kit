import assert from "node:assert/strict";
import { test } from "node:test";
import { debuggerRule, policyProject } from "./support/typescript-policy.ts";

test("source observation distinguishes violations, invalid source, unsupported formats and unavailable selection", async (t) => {
  const p=await policyProject(t);
  await p.put("src/clean.ts","export {};");
  await p.put("src/bad.ts","debugger;");
  await p.put("src/invalid.ts","export const value = ;");
  await p.put("src/data.json","{}");
  for (const [file,expected] of [
    ["clean.ts","passed"],["bad.ts","refuted"],["invalid.ts","inconclusive"],
    ["data.json","inconclusive"],["absent.ts","inconclusive"],
  ] as const) {
    await p.spec(debuggerRule,{sources:`src/${file}`});
    assert.equal((await p.run()).verdict,expected,file);
  }
});

test("unavailable observations stay open and invalid predicates fail formation", async (t) => {
  const p=await policyProject(t);
  await p.put("src/main.ts","export {};");
  await p.spec({...debuggerRule,observation:"StaticChecks.NoProvider"}, {extra:"type NoProvider = Ast.Node end type"});
  assert.equal((await p.run()).verdict,"inconclusive");
  await p.spec({...debuggerRule,predicate:"StaticChecks.sources"});
  await assert.rejects(p.plan(),/take one point and return truth or a point Bool/);
});
