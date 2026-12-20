import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { createTermOracle, listOf, OracleError, productOf, setOf, SetValue } from "@archeonis/unvibe-check";

// Contract: spec/check/obligations.uv, ProvidesOracle.
const spec = `module Accounts
  type Balance = Restricted(Int, n => n >= 0) end type
  type Amount = Restricted(Int, n => n > 0 and n <= 100) end type
  type Empty = Restricted(Int, n => false) end type
  term Deposit(balance : Balance, amount : Amount) : Balance = balance + amount end term
  term Double(n : Int) : Int = n * 2 end term
  term Label(name : String) : String = name end term
  term Never(n : Empty) : Int = 0 end term
  type Point = exact product x: Int, y: Int end product end type
  term Shift(p : Point, dx : Int) : Point = product x: p.x + dx, y: p.y end product end term
  term Upto(limit : Restricted(Int, n => n >= 0 and n <= 10)) : Set(Int) = collect set n in set[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] where n < limit yield n end collect end term
  term Count(names : Restricted(Set(String), s => cardinality(s) > 0)) : Int = cardinality(names) end term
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
  assert.deepEqual(oracle.parameters, [{ name: "balance", type: "Accounts.Balance", sort: "Int" }, { name: "amount", type: "Accounts.Amount", sort: "Int" }]);
  assert.deepEqual(oracle.result, { type: "Accounts.Balance", sort: "Int" });
  assert.equal(oracle.admits([3n, 5n]), true);
  assert.equal(oracle.admits([-1n, 5n]), false);
  assert.equal(oracle.admits([3n, 101n]), false);
  assert.equal(oracle.admits([3n, "5"]), false);
  assert.equal(oracle.accepts(0n), true);
  assert.equal(oracle.accepts(-1n), false);
  assert.equal(oracle.expected([3n, 5n]), 8n, "the body is evaluated even though its types are restricted");
  assert.deepEqual(oracle.judge([3n, 5n], 8n), { ok: true });
  assert.deepEqual(oracle.judge([3n, 5n], -8n), { ok: false, reason: "the result -8 is not in Accounts.Balance" });
  assert.deepEqual(oracle.judge([3n, 5n], 9n), { ok: false, reason: "the result 9 differs from the specification's 8" });
  assert.deepEqual(oracle.judge([3n, 5n], "8"), { ok: false, reason: 'the result "8" is not in Accounts.Balance' });
  assert.throws(() => oracle.admits([3n]), /takes 2 arguments/);
  assert.throws(() => oracle.expected([3n, 0n]), (error) => error instanceof OracleError && /does not belong to Accounts\.Amount/.test(error.message));

  const double = await (await project(t))("Double");
  assert.equal(double.expected([21n]), 42n);
  assert.deepEqual(double.judge([21n], 43n), { ok: false, reason: "the result 43 differs from the specification's 42" });
});

test("structured types give structured oracles, candidates and host values", async (t) => {
  const oracle = await (await project(t))("Shift");
  assert.deepEqual(oracle.parameters.map(({ sort }) => sort), ["Product", "Int"]);
  const point = (x: bigint, y: bigint) => productOf({ x, y });
  assert.equal(oracle.admits([point(1n, 2n), 3n]), true);
  assert.equal(oracle.admits([productOf({ x: 1n }), 3n]), false);
  assert.deepEqual(oracle.expected([point(1n, 2n), 3n]), point(4n, 2n));
  assert.deepEqual(oracle.judge([point(1n, 2n), 3n], point(4n, 2n)), { ok: true });
  assert.equal(oracle.judge([point(1n, 2n), 3n], point(4n, 3n)).ok, false);
  const [points] = oracle.candidates();
  assert.ok(points.pool.length > 50 && points.pool.every((value) => oracle.admits([value, 0n])));
  assert.deepEqual(oracle.toHost(point(1n, 2n), { int: "number" }), { x: 1, y: 2 });
  assert.deepEqual(oracle.fromHost({ x: 4, y: 2 }, { int: "number" }), point(4n, 2n));
  assert.throws(() => oracle.fromHost({ x: 4n }), /missing field y|expected a bigint Int|unexpected/);
  assert.throws(() => oracle.toHost(point(2n ** 60n, 0n), { int: "number" }), (error) => error instanceof OracleError && /safe integer/.test(error.message));

  const evens = await (await project(t))("Upto");
  const [limits] = evens.candidates();
  assert.ok(limits.pool.every((value) => typeof value === "bigint" && value >= 0n && value <= 10n));
  assert.deepEqual(evens.expected([4n]), setOf([0n, 1n, 2n, 3n]));
  assert.deepEqual(evens.judge([4n], setOf([0n, 1n, 2n])), { ok: false, reason: "the result set[0, 1, 2] differs from the specification's set[0, 1, 2, 3]" });
  assert.equal(evens.accepts(setOf([1n])), true);
  assert.equal(evens.accepts(listOf([1n])), false);

  const names = await (await project(t))("Count");
  const [tags] = names.candidates();
  assert.ok(tags.pool.every((value) => value instanceof SetValue), "set candidates are sets");
  assert.ok(tags.pool.some((value) => value instanceof SetValue && value.items.length > 1));
  assert.equal(names.expected([setOf(["b", "a"])]), 2n);
  assert.ok(tags.pool.every((value) => value instanceof SetValue && value.items.length > 0), "the restriction applies to the set as a whole");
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
  await assert.rejects(oracle("Never").then((found) => found.candidates()), (error) => error instanceof OracleError && /No value of Accounts\.Empty was admitted/.test(error.message));
  await assert.rejects(oracle("Balance"), /is a type; an oracle describes a term/);
});

test("the oracle needs no property-testing library", async () => {
  const source = await readFile(new URL("../../dist/specification/oracle.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /fast-check/);
});
