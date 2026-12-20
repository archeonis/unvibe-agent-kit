import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { createTermOracle, OracleError } from "@archeonis/unvibe-check";

// Contract: spec/check/obligations.uv, ProvidesOracle.
const spec = `module Accounts
  type Balance = Restricted(Int, n => n >= 0) end type
  type Amount = Restricted(Int, n => n > 0 and n <= 100) end type
  type Empty = Restricted(Int, n => false) end type
  term Deposit(balance : Balance, amount : Amount) : Balance = balance + amount end term
  term Double(n : Int) : Int = n * 2 end term
  term Label(name : String) : String = name end term
  term Never(n : Empty) : Int = 0 end term
end module`;

async function project(t: TestContext) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-oracle-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "accounts.uv"), spec);
  return (name: string) => createTermOracle({ projectRoot, specification: "accounts.uv", declaration: ["Accounts", name] });
}

test("the oracle describes the signature and judges observations from the specification alone", async (t) => {
  const oracle = await (await project(t))("Deposit");
  assert.equal(oracle.name, "Accounts.Deposit");
  assert.deepEqual(oracle.parameters, [{ name: "balance", type: "Balance", sort: "Int" }, { name: "amount", type: "Amount", sort: "Int" }]);
  assert.deepEqual(oracle.result, { type: "Balance", sort: "Int" });
  assert.equal(oracle.executable, false, "a body with restricted signature types is outside the executable subset");
  assert.equal(oracle.admits([3n, 5n]), true);
  assert.equal(oracle.admits([-1n, 5n]), false);
  assert.equal(oracle.admits([3n, 101n]), false);
  assert.equal(oracle.admits([3n, "5"] as never), false);
  assert.equal(oracle.accepts(0n), true);
  assert.equal(oracle.accepts(-1n), false);
  assert.equal(oracle.expected([3n, 5n]), undefined);
  assert.deepEqual(oracle.judge([3n, 5n], 8n), { ok: true });
  assert.deepEqual(oracle.judge([3n, 5n], -8n), { ok: false, reason: "the result -8 is not in Balance" });
  assert.throws(() => oracle.judge([3n, 5n], "8" as never), (error) => error instanceof OracleError && /not a Int/.test(error.message));
  assert.throws(() => oracle.admits([3n]), /takes 2 arguments/);

  const double = await (await project(t))("Double");
  assert.equal(double.executable, true);
  assert.equal(double.expected([21n]), 42n);
  assert.deepEqual(double.judge([21n], 43n), { ok: false, reason: "the result 43 differs from the specification's 42" });
});

test("a hand-written test can take its cases and verdicts from the oracle", async (t) => {
  const oracle = await (await project(t))("Double");
  const double = (n: number) => n * 2;
  const [{ pool }] = oracle.candidates();
  assert.ok(pool.length > 100);
  for (const value of pool) {
    assert.deepEqual(oracle.judge([value], BigInt(double(Number(value)))), { ok: true });
  }
  const label = await (await project(t))("Label");
  const [{ edges }] = label.candidates();
  assert.ok(edges.includes(""));
});

test("candidates are admitted, simplest first, deterministic for a seed and include the boundaries", async (t) => {
  const oracle = await (await project(t))("Deposit");
  const [balances, amounts] = oracle.candidates();
  assert.ok(balances.pool.every((value) => typeof value === "bigint" && value >= 0n));
  assert.ok(amounts.pool.every((value) => typeof value === "bigint" && value > 0n && value <= 100n));
  assert.equal(balances.pool[0], 0n);
  assert.equal(amounts.pool[0], 1n);
  assert.ok(amounts.edges.includes(100n) && amounts.edges.includes(1n), "the constants of the type are edges");
  assert.deepEqual(oracle.candidates({ seed: 7 }), oracle.candidates({ seed: 7 }));
  assert.notDeepEqual(oracle.candidates({ seed: 7 })[0].pool, oracle.candidates({ seed: 8 })[0].pool);
  assert.deepEqual(oracle.candidates({ bounds: { min: 0n, max: 3n }, samples: 200 })[1].pool, [1n, 2n, 3n, 99n, 100n], "bounds limit the drawn range; the constants of the type stay candidates");
  assert.throws(() => oracle.candidates({ samples: 0 }), /Invalid samples or bounds/);
});

test("what the oracle cannot judge is an OracleError", async (t) => {
  const oracle = await project(t);
  await assert.rejects(oracle("Never").then((found) => found.candidates()), (error) => error instanceof OracleError && /No value of Empty was admitted/.test(error.message));
  await assert.rejects(oracle("Balance"), /is a type; an oracle describes a term/);
});

test("the oracle needs no property-testing library", async () => {
  const source = await readFile(new URL("../../dist/oracle.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /fast-check/);
});
