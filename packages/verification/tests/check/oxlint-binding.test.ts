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

test("the plan rejects an uninstalled observation and a non-predicate rule before loading a tool", async (t) => {
  const p=await policyProject(t);
  await p.put("src/main.ts","export {};");
  await p.spec(debuggerRule.replace("typescript.ast","unknown.ast"));
  await assert.rejects(p.plan(),/Unknown observation unknown.ast/);
  await p.spec(debuggerRule.replace("StaticChecks.NoDebugger","StaticChecks.sources"));
  await assert.rejects(p.plan(),/one-argument proposition or point Bool/);
});
