import assert from "node:assert/strict";
import * as fc from "fast-check";
import type { SemanticValue } from "@archeonis/unvibe-language";
import { createTermOracle, OracleError, show, type OracleOptions, type OracleSort } from "./oracle.ts";

export type PropertyTestOptions = OracleOptions & Readonly<{
  /** The implementation of the term. It receives the arguments in specification encoding unless mapped. */
  implementation: (...args: never[]) => unknown;
  /** Map specification Int values to numbers and numbers back. Overflow and non-integers are errors. */
  numbers?: boolean;
  /** Custom mapping of each argument to the implementation's representation. */
  input?: (value: SemanticValue, index: number) => unknown;
  /** Custom mapping of the implementation's result to a specification value. */
  output?: (observed: unknown) => unknown;
  /** Number of generated cases. Default 200. */
  runs?: number;
  /** Seed. Defaults to the oracle's fixed seed, so that an evaluation is reproducible. */
  seed?: number;
  /** Range for Int candidates besides the boundary values read from the specification. Default -1000..1000. */
  bounds?: Readonly<{ min: bigint; max: bigint }>;
  /** Candidates sampled per parameter before filtering by the type's constraints. Default 2000. */
  samples?: number;
}>;

function mapper(options: PropertyTestOptions, resultSort: OracleSort) {
  if (options.numbers && (options.input || options.output)) throw new TypeError("Use either numbers or custom input and output mappings");
  const input = options.input ?? (options.numbers
    ? (value: SemanticValue) => {
      if (typeof value !== "bigint") return value;
      if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) throw new OracleError(`Int ${value} does not fit a safe JavaScript integer`);
      return Number(value);
    }
    : (value: SemanticValue) => value);
  const output = options.output ?? (options.numbers
    ? (observed: unknown) => {
      if (typeof observed !== "number") return observed;
      if (resultSort !== "Int" || !Number.isSafeInteger(observed)) throw new OracleError(`The implementation returned ${observed}, which is not a ${resultSort} specification value`);
      return BigInt(observed);
    }
    : (observed: unknown) => observed);
  return { input, output };
}

function specificationValue(observed: unknown, sort: OracleSort): SemanticValue {
  const matches = (sort === "Int" && typeof observed === "bigint") || (sort === "String" && typeof observed === "string") ||
    (sort === "Bool" && typeof observed === "boolean") || (sort === "Null" && observed === null);
  if (!matches) throw new OracleError(`The implementation returned ${show(observed)} where a ${sort} is expected; supply numbers or an output mapping`);
  return observed as SemanticValue;
}

/**
 * Verify that an implementation of a specification term conforms to it, with cases generated from the specification.
 * Arguments are drawn from the parameter types, the result must belong to the declared result type, and when the
 * term's body is executable it must also equal the specification's own value. The oracle is `createTermOracle`'s,
 * so it comes from the specification and never from the implementation. A violation throws an AssertionError.
 * Everything the oracle cannot judge, such as unsupported types, mapping errors or a domain it could not sample,
 * throws a plain Error.
 */
export async function propertyTest(options: PropertyTestOptions): Promise<void> {
  const runs = options.runs ?? 200;
  if (!Number.isSafeInteger(runs) || runs < 1 || runs > 100_000) throw new TypeError("Invalid runs");
  const oracle = await createTermOracle(options);
  const seed = options.seed ?? oracle.defaultSeed;
  const domains = oracle.candidates({ bounds: options.bounds, samples: options.samples, seed });
  const pools = domains.map(({ pool }) => pool);
  const { input, output } = mapper(options, oracle.result.sort);

  const judge = async (args: readonly SemanticValue[]) => {
    let raw: unknown;
    try { raw = await Reflect.apply(options.implementation, undefined, args.map((value, index) => input(value, index))); }
    catch (error) {
      if (error instanceof OracleError) throw error;
      return { ok: false as const, reason: `the implementation threw ${error instanceof Error ? error.message : String(error)}` };
    }
    return oracle.judge(args, specificationValue(output(raw), oracle.result.sort));
  };

  const arbitrary = domains.length ? fc.tuple(...domains.map(({ pool, edges }) => fc.oneof(
    { arbitrary: fc.constantFrom(...edges), weight: 1 }, { arbitrary: fc.constantFrom(...pool), weight: 2 }))) : fc.constant([] as SemanticValue[]);
  const details = await fc.check(fc.asyncProperty(arbitrary, async (args) => (await judge(args)).ok), { numRuns: runs, seed });
  if (details.failed) {
    const failure = details as { error?: unknown; counterexample?: readonly (readonly SemanticValue[])[] | null };
    if (failure.error instanceof OracleError) throw failure.error;
    // The pools are ordered simplest first, so the first candidate that still fails is the simplest one.
    // This bounded descent reaches a smaller counterexample than bisection, which a non-monotone failure set defeats.
    let counterexample: readonly SemanticValue[] = failure.counterexample?.[0] ?? [];
    let budget = 20_000;
    for (let changed = true; changed && budget > 0;) {
      changed = false;
      for (let index = 0; index < pools.length && !changed; index++) {
        for (const candidate of pools[index]) {
          if (candidate === counterexample[index] || budget-- <= 0) break;
          const trial = counterexample.map((value, position) => position === index ? candidate : value);
          if (!(await judge(trial)).ok) { counterexample = trial; changed = true; break; }
        }
      }
    }
    const verdict = await judge(counterexample);
    const call = `${oracle.name}(${counterexample.map((value, index) => `${oracle.parameters[index].name} = ${show(value)}`).join(", ")})`;
    assert.fail(`${call} does not conform: ${verdict.ok ? "the failure did not reproduce, so the implementation is not deterministic" : verdict.reason} (seed ${seed})`);
  }
  if (details.interrupted || details.numRuns < runs) throw new OracleError(`Only ${details.numRuns} of ${runs} cases ran`);
}
