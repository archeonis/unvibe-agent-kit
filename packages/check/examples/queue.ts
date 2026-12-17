// Sample realization. The independent oracles live in tests/examples.test.ts.
export const admit = (value: number) => value < 5;
export const baselineAdmit = (value: number) => value <= 5;

export function makeQueue() {
  let count = 0;
  return {
    get size() { return count; },
    push() {
      if (count === 4) return false;
      count++;
      return true;
    },
  };
}
