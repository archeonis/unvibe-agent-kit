import assert from "node:assert/strict";
import { test } from "node:test";
import { debuggerRule, literalRule, policyProject } from "./support/typescript-policy.ts";

// These cases now run the .uv policies through the project-local TypeScript observer.
test("syntax checks read the selected .uv predicate and only its bound files", async (t) => {
  const p=await policyProject(t);
  await p.put("src/clean.ts","export {};");
  await p.put("src/other.ts","debugger;");
  await p.spec(debuggerRule,{sources:"src/clean.ts"});
  assert.equal((await p.run()).verdict,"passed");
  await p.spec(debuggerRule,{sources:"src/other.ts"});
  const bad=await p.run();
  assert.equal(bad.verdict,"refuted");
  assert.match(JSON.stringify(bad.detail),/src\/other.ts/);
});

test("static import literals compare exactly without requiring module resolution", async (t) => {
  const p=await policyProject(t);
  await p.spec(literalRule);
  await p.put("src/main.ts","import type { F } from 'blocked';");
  assert.equal((await p.run()).verdict,"refuted");
  await p.put("src/main.ts","import 'blocked ';");
  assert.equal((await p.run()).verdict,"passed");
  await p.spec(literalRule,{literal:"blocked "});
  assert.equal((await p.run()).verdict,"refuted");
  for (const body of ["void import('blocked');","import X = require('blocked');","export {} from 'blocked';"]) {
    await p.put("src/main.ts",body);
    assert.equal((await p.run()).verdict,"inconclusive");
  }
});

test("inline tolerance comments and decoy lint configuration cannot change a .uv verdict", async (t) => {
  const p=await policyProject(t);
  await p.put(".oxlintrc.json","{ broken JSON");
  await p.put("oxlint.config.ts","throw new Error('this file must not run');");
  await p.put("src/main.ts","// oxlint-disable-next-line no-debugger\ndebugger;");
  await p.spec(debuggerRule);
  assert.equal((await p.run()).verdict,"refuted");
  await p.put("src/main.ts","// debugger;\nexport {};");
  assert.equal((await p.run()).verdict,"passed");
});
