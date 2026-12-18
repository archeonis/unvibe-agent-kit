import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { allocate, allocateWithoutAvailability } from "./fixtures/checkout/allocation.mjs";
import { Checkout, IgnoreReleaseCheckout, Inventory } from "./fixtures/checkout/checkout.mjs";
import { Wallet, OverdraftWallet } from "./fixtures/wallet/wallet.mjs";
import { analyzeModel, createSpecificationOracle, loadSpecification, selectDeclaration } from "@archeonis/unvibe-language";

const root = fileURLToPath(new URL("./fixtures/architecture/", import.meta.url));
async function loadFixture(path) {
  const projectRoot = fileURLToPath(new URL("./fixtures/", import.meta.url));
  return loadSpecification({ projectRoot, specification: path });
}
function oracle(spec, module, name) {
  const { target } = selectDeclaration(spec, [module, name]);
  const ready = createSpecificationOracle(spec, target.id);
  assert.equal(ready.kind, "ready", ready.reason);
  return ready;
}
function observedEdges(label) {
  const entry = resolve(root, "src/web", label + ".ts");
  const cli = fileURLToPath(new URL("../node_modules/typescript/bin/tsc", import.meta.url));
  const result = spawnSync(process.execPath, [cli, "--noEmit", "--traceResolution", "--module", "nodenext", entry], { encoding: "utf8", cwd: root });
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const edges = [];
  let reference;
  for (const line of result.stdout.split("\n")) {
    const request = line.match(/^======== Resolving module '([^']+)' from '([^']+)'/);
    if (request) reference = { request: request[1], importer: request[2] };
    const resolution = line.match(/^======== Module name '([^']+)' was successfully resolved to '([^']+)'/);
    if (resolution && reference?.importer === entry && reference.request === resolution[1]) {
      edges.push({ importer: entry, target: resolution[2] });
    }
  }
  assert.ok(edges.length, `No direct resolved edges observed in ${entry}`);
  return edges;
}
function respectsOrdersBoundary(edges) {
  const orders = resolve(root, "src/orders");
  const publicEntry = resolve(orders, "index.ts");
  for (const { importer, target } of edges) {
    if (target.startsWith(orders + sep)) assert.equal(target, publicEntry, `Forbidden dependency: ${importer} -> ${target}`);
  }
}

test("nested architecture: public Orders entry passes, direct internal import fails with both paths", () => {
  const allowed = observedEdges("shop");
  assert.deepEqual(allowed, [{ importer: resolve(root, "src/web/shop.ts"), target: resolve(root, "src/orders/index.ts") }]);
  respectsOrdersBoundary(allowed);
  const forbidden = observedEdges("shop-bypass");
  assert.throws(() => respectsOrdersBoundary(forbidden), /src\/web\/shop-bypass\.ts -> .*src\/orders\/internal\/reservations\/store\.ts/);
});

async function observeCancel(checkout, inventory, id) {
  const before = checkout.status(id);
  const count = inventory.attempts.length;
  const outcome = await checkout.cancel(id);
  const after = checkout.status(id);
  const attempts = inventory.attempts.slice(count);
  assert.ok(attempts.length <= 1, "one operation may attempt at most one release");
  if (attempts.length) assert.equal(attempts[0].id, id);
  return { before, after, outcome, release: attempts[0]?.outcome ?? "none" };
}

function checkCancellation(spec, { before, after, outcome, release }, message) {
  assert.deepEqual(oracle(spec, "Checkout", "ComposedCancel").evaluate([before, release, outcome, after]),
    { kind: "evaluated", value: true }, message);
  assert.deepEqual(oracle(spec, "Checkout", "Cancellation").evaluate([before, outcome, after]),
    { kind: "evaluated", value: true });
}

function checkDispatch(spec, order, id, requiredOutcome) {
  const before = order.status(id);
  const outcome = order.dispatch(id);
  assert.equal(outcome, requiredOutcome);
  assert.deepEqual(oracle(spec, "Checkout", "Dispatch").evaluate([before, outcome, order.status(id)]),
    { kind: "evaluated", value: true });
}

test("stateful checkout: cancellation and dispatch reach their allowed terminal states", async () => {
  const spec = await loadFixture("checkout/spec/checkout.uv");
  const inventory = new Inventory();
  const order = new Checkout(inventory);
  order.reserve("a");
  order.reserve("b");
  for (const [id, expected] of [["a", "cancelled"], ["a", "cancelled"]]) {
    const observation = await observeCancel(order, inventory, id);
    assert.equal(observation.outcome, expected);
    checkCancellation(spec, observation);
  }
  checkDispatch(spec, order, "a", "denied");
  checkDispatch(spec, order, "b", "dispatched");
  const denied = await observeCancel(order, inventory, "b");
  assert.equal(denied.outcome, "denied");
  checkCancellation(spec, denied);
  assert.deepEqual(inventory.attempts, [{ id: "a", outcome: "released" }]);
});

async function checkFailureAndRecovery(spec, Implementation) {
  const inventory = new Inventory();
  const checkout = new Implementation(inventory);
  checkout.reserve("a");
  inventory.available = false;
  const limited = await observeCancel(checkout, inventory, "a");
  checkCancellation(spec, limited, "unavailable Inventory must not be reported as completed cancellation");
  assert.equal(limited.outcome, "retry");
  inventory.available = true;
  const recovered = await observeCancel(checkout, inventory, "a");
  checkCancellation(spec, recovered);
  assert.equal(recovered.outcome, "cancelled");
  assert.deepEqual(inventory.attempts, [{ id: "a", outcome: "unavailable" }, { id: "a", outcome: "released" }]);
}

test("checkout composition: unavailable Inventory preserves reservation until acknowledged release", async () => {
  const spec = await loadFixture("checkout/spec/checkout.uv");
  await checkFailureAndRecovery(spec, Checkout);
  await assert.rejects(checkFailureAndRecovery(spec, IgnoreReleaseCheckout), /unavailable Inventory must not be reported/);
});

test("allocation: observe two permitted implementations without picking an arbitrary expected ID", () => {
  const entries = [{ id: "offline", available: false }, { id: "north", available: true }, { id: "south", available: true }];
  const permitted = new Set(["north", "south"]);
  const assertPermitted = (id) => assert.ok(permitted.has(id), `Forbidden allocated ID ${id}`);
  const first = allocate(entries, "first");
  const last = allocate(entries, "last");
  assert.notEqual(first, last);
  assertPermitted(first);
  assertPermitted(last);
  assert.throws(() => assertPermitted(allocateWithoutAvailability(entries)), /Forbidden allocated ID offline/);
});

test("contradictory canonical restriction: clause argument and bounded execution are separate evidence", async () => {
  const path = "models/spec/contradiction.uv";
  const spec = await loadFixture(path);
  const { target } = selectDeclaration(spec, ["Contradiction", "Impossible"]);
  const { start, end } = target.syntax.span;
  const source = await readFile(new URL(`./fixtures/${path}`, import.meta.url), "utf8");
  // Independently: x > 10 implies x >= 11; x < 5 implies x <= 4. No exact integer satisfies both.
  assert.match(source.slice(start.offset, end.offset), /Restricted\(Int, x => x > 10 and x < 5\)/);
  const candidates = [[-1n], [4n], [5n], [10n], [11n], [2n ** 80n]];
  const evidence = analyzeModel(oracle(spec, "Contradiction", "Impossible"), candidates);
  assert.equal(evidence.complete, true); // Only the six supplied candidates, not Int.
  assert.equal(evidence.evaluated, candidates.length);
  assert.equal(evidence.accepted, 0);
  assert.equal(evidence.rejected, candidates.length);
  assert.equal(evidence.witness, undefined);
});

test("wallet refinement: ledger abstraction preserves initialization and withdrawal, or exposes overdraft", async () => {
  const spec = await loadFixture("wallet/spec/wallet.uv");
  const project = ({ opening, entries }) => opening + entries.reduce((sum, entry) => sum + entry, 0n);
  const ensure = (claim, args, label) => assert.deepEqual(oracle(spec, "Wallet", claim).evaluate(args), { kind: "evaluated", value: true }, label);
  const correct = new Wallet(100n);
  const initial = correct.snapshot();
  assert.deepEqual(initial, { opening: 100n, entries: [] });
  ensure("Initialized", [100n, project(initial)]);
  const valid = correct.withdraw(35n);
  const after = correct.snapshot();
  assert.equal(valid, "withdrawn");
  assert.deepEqual(after.entries, [-35n]);
  assert.equal(project(after), 65n);
  ensure("AllowedWithdrawal", [project(initial), 35n, project(after)]);
  const rejected = new Wallet(100n);
  assert.equal(rejected.withdraw(101n), "denied");
  ensure("RejectedWithdrawal", [100n, 101n, project(rejected.snapshot())]);
  assert.deepEqual(rejected.snapshot().entries, []);

  const defective = new OverdraftWallet(100n);
  assert.equal(defective.withdraw(101n), "withdrawn");
  const counterexample = { concrete: defective.snapshot(), mapped: project(defective.snapshot()) };
  assert.deepEqual(counterexample, { concrete: { opening: 100n, entries: [-101n] }, mapped: -1n });
  assert.deepEqual(oracle(spec, "Wallet", "Balance").evaluate([counterexample.mapped]), { kind: "evaluated", value: false });
  assert.throws(() => ensure("RejectedWithdrawal", [100n, 101n, counterexample.mapped], "excessive withdrawal did not preserve balance"), /excessive withdrawal did not preserve balance/);
});
