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
  term Collection(items : Set(Int)) : Int = 0 end term
  type Marker = Int end type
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
  assert.match(subtracting.message, /Accounts\.Deposit\(balance = 0, amount = 1\) does not conform: the result -1 is not in Balance/);
  const drifting = await verify(projectRoot, "Double", (n: number) => n > 5 ? n * 2 + 1 : n * 2).catch((error) => error);
  assert.ok(violation(drifting));
  assert.match(drifting.message, /Accounts\.Double\(n = 6\) does not conform: the result 13 differs from the specification's 12/);
  const wrongStart = await verify(projectRoot, "Start", () => -1).catch((error) => error);
  assert.match(wrongStart.message, /Accounts\.Start\(\) does not conform: the result -1 is not in Balance/);
  const throwing = await verify(projectRoot, "Double", (n: number) => { if (n === 3) throw new Error("boom"); return n * 2; }).catch((error) => error);
  assert.ok(violation(throwing));
  assert.match(throwing.message, /Accounts\.Double\(n = 3\) does not conform: the implementation threw boom/);
  const again = await verify(projectRoot, "Double", (n: number) => n > 5 ? n * 2 + 1 : n * 2).catch((error) => error);
  assert.equal(again.message, drifting.message, "a fixed seed makes the evaluation reproducible");
});

test("what cannot be judged is never a violation", async (t) => {
  const projectRoot = await project(t);
  const attempts: [string, () => Promise<void>, RegExp][] = [
    ["an empty parameter type", () => verify(projectRoot, "Never", () => 0), /No value of Empty was admitted/],
    ["an unsupported parameter type", () => verify(projectRoot, "Collection", () => 0), /only a primitive type or a named type is supported/],
    ["a declaration that is not a term", () => verify(projectRoot, "Marker", () => 0), /is a type; a property test verifies a term/],
    ["a number where the specification has no mapping", () => propertyTest({ projectRoot, specification: "accounts.uv", declaration: ["Accounts", "Double"], implementation: (n: bigint) => Number(n) * 2 }), /expected; supply numbers or an output mapping/],
    ["a non-integer result", () => verify(projectRoot, "Double", (n: number) => n * 2 + 0.5), /not a Int specification value/],
    ["conflicting mappings", () => verify(projectRoot, "Double", (n: number) => n * 2, { input: (value: unknown) => value }), /either numbers or custom/],
  ];
  for (const [label, run, message] of attempts) {
    const error = await run().then(() => undefined, (caught) => caught);
    assert.ok(unverifiable(error), `${label}: ${String(error)}`);
    assert.match(error.message, message, label);
  }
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
