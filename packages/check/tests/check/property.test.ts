import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { propertyTest } from "@archeonis/unvibe-check/property";
import { createAutoWorkflow } from "@archeonis/unvibe-check";

// Contract: spec/check/obligations.uv, DerivesPropertyTest.
const spec = `module Accounts
  type Balance = Restricted(Int, n => n >= 0) end type
  type Amount = Restricted(Int, n => n > 0 and n <= 100) end type
  type Empty = Restricted(Int, n => false) end type
  term Start : Balance = 0 end term
  term Deposit(balance : Balance, amount : Amount) : Balance = balance + amount end term
  term Double(n : Int) : Int = n * 2 end term
  term Never(n : Empty) : Int = 0 end term
  term Dependent(m : Map(String, k => Int)) : Int = 0 end term
  type Marker = Int end type
  type Point = exact product x: Int, y: Int end product end type
  term Shift(p : Point, dx : Int) : Point = product x: p.x + dx, y: p.y end product end term
  term Upto(limit : Restricted(Int, n => n >= 0 and n <= 10)) : Set(Int) = collect set n in set[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] where n < limit yield n end collect end term
  term Total(items : List(Restricted(Int, n => n >= 0 and n <= 5))) : Int = cardinality(items) end term
end module`;

async function project(t: TestContext, files: Record<string, string> = {}) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-property-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  for (const [path, text] of Object.entries({ "accounts.uv": spec, ...files })) {
    await mkdir(dirname(join(projectRoot, path)), { recursive: true });
    await writeFile(join(projectRoot, path), text);
  }
  return projectRoot;
}

const verify = (projectRoot: string, name: string, implementation: (...args: never[]) => unknown, extra: object = {}) =>
  propertyTest({ projectRoot, specification: "accounts.uv", declaration: ["Accounts", name], implementation, numbers: true, ...extra });
const violation = (error: unknown) => error instanceof Error && (error as { code?: string }).code === "ERR_ASSERTION";
const unverifiable = (error: unknown) => error instanceof Error && !violation(error);

test("a conforming implementation passes with inputs drawn from the specification's types", async (t) => {
  const projectRoot = await project(t);
  const seen: number[][] = [];
  await verify(projectRoot, "Deposit", (balance: number, amount: number) => { seen.push([balance, amount]); return balance + amount; });
  assert.equal(seen.length, 200);
  assert.ok(seen.every(([balance, amount]) => balance >= 0 && amount > 0 && amount <= 100), "no input outside the parameter types");
  assert.ok(seen.some(([, amount]) => amount === 100) && seen.some(([balance]) => balance === 0), "boundaries of the types are exercised");
  await verify(projectRoot, "Double", (n: number) => n * 2);
  await verify(projectRoot, "Start", () => 0);
  await verify(projectRoot, "Deposit", async (balance: number, amount: number) => balance + amount, { runs: 5 });
});

test("the result type and the term's own value are the oracle, and counterexamples shrink", async (t) => {
  const projectRoot = await project(t);
  const subtracting = await verify(projectRoot, "Deposit", (balance: number, amount: number) => balance - amount).catch((error) => error);
  assert.ok(violation(subtracting), String(subtracting));
  assert.match(subtracting.message, /Accounts\.Deposit\(balance = 0, amount = 1\) does not conform: the result -1 is not in Accounts\.Balance/);
  const drifting = await verify(projectRoot, "Double", (n: number) => n > 5 ? n * 2 + 1 : n * 2).catch((error) => error);
  assert.ok(violation(drifting));
  assert.match(drifting.message, /Accounts\.Double\(n = 6\) does not conform: the result 13 differs from the specification's 12/);
  const wrongStart = await verify(projectRoot, "Start", () => -1).catch((error) => error);
  assert.match(wrongStart.message, /Accounts\.Start\(\) does not conform: the result -1 is not in Accounts\.Balance/);
  const throwing = await verify(projectRoot, "Double", (n: number) => { if (n === 3) throw new Error("boom"); return n * 2; }).catch((error) => error);
  assert.ok(violation(throwing));
  assert.match(throwing.message, /Accounts\.Double\(n = 3\) does not conform: the implementation threw boom/);
  const again = await verify(projectRoot, "Double", (n: number) => n > 5 ? n * 2 + 1 : n * 2).catch((error) => error);
  assert.equal(again.message, drifting.message, "a fixed seed makes the evaluation reproducible");
});

test("what cannot be judged is never a violation", async (t) => {
  const projectRoot = await project(t);
  const attempts: [string, () => Promise<void>, RegExp][] = [
    ["an empty parameter type", () => verify(projectRoot, "Never", () => 0), /No value of Accounts\.Empty was admitted/],
    ["an unsupported parameter type", () => verify(projectRoot, "Dependent", () => 0), /Dependent map types are not supported/],
    ["a declaration that is not a term", () => verify(projectRoot, "Marker", () => 0), /is a type; an oracle describes a term/],
    ["a number where the specification has no mapping", () => propertyTest({ projectRoot, specification: "accounts.uv", declaration: ["Accounts", "Double"], implementation: (n: bigint) => Number(n) * 2 }), /expected a bigint Int, received number/],
    ["a non-integer result", () => verify(projectRoot, "Double", (n: number) => n * 2 + 0.5), /safe integer/],
    ["conflicting mappings", () => verify(projectRoot, "Double", (n: number) => n * 2, { input: (value: unknown) => value }), /either numbers or custom/],
  ];
  for (const [label, run, message] of attempts) {
    const error = await run().then(() => undefined, (caught) => caught);
    assert.ok(unverifiable(error), `${label}: ${String(error)}`);
    assert.match(error.message, message, label);
  }
});

test("structured arguments and results are generated, converted and judged", async (t) => {
  const projectRoot = await project(t);
  const calls: unknown[] = [];
  await verify(projectRoot, "Shift", (p: { x: number; y: number }, dx: number) => { calls.push(p); return { x: p.x + dx, y: p.y }; });
  assert.ok(calls.length === 200 && calls.every((p) => typeof p === "object" && Object.keys(p as object).join() === "x,y"), "products arrive as plain objects with number fields");
  await verify(projectRoot, "Shift", (p: { x: bigint; y: bigint }, dx: bigint) => ({ x: p.x + dx, y: p.y }), { numbers: false });
  const received: unknown[] = [];
  await verify(projectRoot, "Upto", (limit: number) => { received.push(limit); return new Set(Array.from({ length: limit }, (_, index) => index)); });
  assert.ok(received.length > 0);
  await verify(projectRoot, "Total", (items: readonly number[]) => { assert.ok(Array.isArray(items) && items.every((n) => n >= 0 && n <= 5)); return items.length; });

  const dropped = await verify(projectRoot, "Upto", (limit: number) => new Set(Array.from({ length: Math.max(limit - 1, 0) }, (_, index) => index))).catch((error) => error);
  assert.ok(violation(dropped), String(dropped));
  assert.match(dropped.message, /Accounts\.Upto\(limit = 1\) does not conform: the result set\[\] differs from the specification's set\[0\]/);
  const moved = await verify(projectRoot, "Shift", (p: { x: number; y: number }, dx: number) => ({ x: p.x + dx, y: p.y + 1 })).catch((error) => error);
  assert.match(moved.message, /Accounts\.Shift\(p = product x: 0, y: 0 end product, dx = 0\) does not conform: the result product x: 0, y: 1 end product differs from the specification's product x: 0, y: 0 end product/);
  const shaped = await verify(projectRoot, "Shift", (p: { x: number }, dx: number) => ({ x: p.x + dx })).catch((error) => error);
  assert.ok(unverifiable(shaped));
  assert.match(shaped.message, /missing field y/);
  const looseSet = await verify(projectRoot, "Upto", (limit: number) => Array.from({ length: limit }, (_, index) => index)).catch((error) => error);
  assert.ok(unverifiable(looseSet));
  assert.match(looseSet.message, /expected a Set/);
});

test("a property test bound by annotation is corroborated, or challenges the obligation, through the workflow", async (t) => {
  const property = new URL("../../dist/property.js", import.meta.url).href;
  const stub = (body: string) => [
    'import { test } from "node:test";', `import { propertyTest } from ${JSON.stringify(property)};`, 'import { deposit } from "../src/deposit.ts";',
    "/**", " * @unvibe-verifies Accounts.Deposit", " * @unvibe-subject src/deposit.ts", " * @unvibe-observes the sum returned by deposit", " */",
    `test("Accounts.Deposit conforms to its specification", () => propertyTest({ specification: "accounts.uv", declaration: ["Accounts", "Deposit"], implementation: deposit, numbers: true${body} }));`,
  ].join("\n");
  const projectRoot = await project(t, {
    "spec/accounts.uv": spec.replace(/\n {2}term (Never|Collection)[^\n]*/g, ""), "accounts.uv": spec,
    "src/deposit.ts": "export const deposit = (balance: number, amount: number): number => balance + amount;",
    "tests/deposit.test.ts": stub(""),
  });
  const status = async () => {
    const workflow = await createAutoWorkflow({ projectRoot });
    await workflow.evaluate();
    await workflow.review([{ relationId: "Accounts", obligationId: 'conformance:["Accounts","Deposit"]', bindingId: "tests:tests/deposit.test.ts" }]);
    return (await workflow.status()).obligations.find(({ obligationId }) => obligationId === 'conformance:["Accounts","Deposit"]')!;
  };
  assert.equal((await status()).assessment, "corroborated");
  await writeFile(join(projectRoot, "src/deposit.ts"), "export const deposit = (balance: number, amount: number): number => balance - amount;");
  assert.equal((await status()).assessment, "challenged");
  await writeFile(join(projectRoot, "src/deposit.ts"), "export const deposit = (balance: number, amount: number): string => String(balance + amount);");
  const unjudged = await status();
  assert.equal(unjudged.assessment, "unknown");
  assert.equal(unjudged.bindings[0].outcome, "inconclusive");
});
