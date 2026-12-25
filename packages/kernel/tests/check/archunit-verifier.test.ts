import assert from "node:assert/strict";
import { readFile, symlink } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { graphRule, policyProject } from "./support/typescript-policy.ts";

// Contract: spec/check/obligations.uv, AdmitsSelectedObservation.
test("architecture requires a closed dependency selection for the source layer", async (t) => {
  const p = await policyProject(t);
  await p.put("src/domain/account.ts",'import {value} from "../shared/value.js"; export const total = value;');
  await p.put("src/shared/value.ts","export const value = 1;");
  await p.put("src/http/route.ts","export const endpoint = 1;");
  await p.spec(graphRule);
  assert.equal((await p.run()).verdict,"passed");
  await p.put("src/domain/account.ts",'export {endpoint} from "../http/route.js";');
  const bad = await p.run();
  assert.equal(bad.verdict,"refuted");
  assert.match(JSON.stringify(bad.detail),/src\/http\/route.ts/);
  await p.spec(graphRule,{sources:"src/domain/**"});
  assert.equal((await p.run()).verdict,"inconclusive");
  await p.spec(graphRule,{sources:"src/http/**"});
  assert.equal((await p.run()).verdict,"inconclusive");
  await p.spec(graphRule);
  await p.put("src/domain/account.ts",'export {} from "../missing.js";');
  assert.equal((await p.run()).verdict,"inconclusive");
});

test("creating a preferred TypeScript target invalidates and changes the resolved architecture finding", async (t) => {
  const p = await policyProject(t);
  await p.put("src/domain/account.ts",'export type {Value} from "../shared/value.js";');
  await p.put("src/shared/value.d.ts","export type Value = number;");
  await p.spec(graphRule,{forbidden:"src/shared/value.ts"});
  assert.equal((await p.run()).verdict,"passed");
  const lock=join(p.root,"proof-obligations.lock");
  const saved=await readFile(lock);
  await p.put("src/shared/value.ts","export type Value = number;");
  assert.equal((await p.list())[0].freshness,"stale");
  assert.deepEqual(await readFile(lock),saved);
  assert.equal((await p.run()).verdict,"refuted");
});

test("unrelated links do not participate in dependency resolution", async (t) => {
  const p = await policyProject(t);
  await p.put("src/domain/main.ts",'export {value} from "../shared/value.js";');
  await p.put("src/shared/value.ts","export const value = 1;");
  await p.spec(graphRule);
  assert.equal((await p.run()).verdict,"passed");
  await symlink("does-not-exist",join(p.root,"unrelated-link"));
  assert.equal((await p.list())[0].freshness,"current");
  assert.equal((await p.run()).verdict,"passed");
});

test("resolved points preserve an ordinary path with spaces, a hash, and Unicode", async (t) => {
  const p = await policyProject(t);
  const file="src/http/red # café.ts";
  await p.put(file,"export const value = 1;");
  await p.put("src/domain/main.ts",'export {} from "../http/red # café.js";');
  await p.spec(graphRule);
  const observed=await p.run();
  assert.equal(observed.verdict,"refuted");
  assert.match(JSON.stringify(observed.detail),/red # café.ts/u);
});
