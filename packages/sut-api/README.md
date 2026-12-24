# Unvibe SUT API

Implement the `observeState` symbol on each stateful system instance. The method returns a snapshot of its current concrete state. For asynchronous state acquisition, return a promise of the snapshot.

```ts
import { observeState, type StateObservable } from "@archeonis/unvibe-sut-api";

class Counter implements StateObservable<{ count: bigint }> {
  #count = 0n;

  add(amount: bigint) {
    this.#count += amount;
  }

  [observeState]() {
    return { count: this.#count };
  }
}
```
