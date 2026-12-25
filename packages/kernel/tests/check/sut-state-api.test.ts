import assert from "node:assert/strict";
import { test } from "node:test";
import { observeState, type StateObservable } from "@archeonis/unvibe-sut-api";

test("the SUT exposes state through the versioned symbol with its original receiver", async () => {
  class Counter implements StateObservable<{ count: bigint }> {
    #count = 0n;
    add(amount: bigint) { this.#count += amount; }
    async [observeState]() { return { count: this.#count }; }
  }
  const implementation = new Counter();
  assert.equal(observeState, Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state"));
  assert.deepEqual(await implementation[observeState](), { count: 0n });
  implementation.add(2n);
  assert.deepEqual(await implementation[observeState](), { count: 2n });
  assert.equal(typeof Reflect.get(implementation, "observeState"), "undefined");
});

test("the state observation API also accepts a synchronous snapshot", () => {
  const implementation: StateObservable<bigint> = { [observeState]: () => 4n };
  assert.equal(implementation[observeState](), 4n);

  // @ts-expect-error The concrete observation must match the declared state.
  const incompatible: StateObservable<bigint> = { [observeState]: () => "4" };
  assert.equal(typeof incompatible[observeState], "function");
});
