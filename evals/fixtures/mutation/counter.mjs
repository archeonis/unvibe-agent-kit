const observeState = Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state");

export default function createCounter() {
  let state = 0n;
  return {
    [observeState]() { return state; },
    step(command) {
      if (command.tag !== "Add") return state;
      const result = state + command.payload;
      state = result;
      return result;
    },
  };
}
