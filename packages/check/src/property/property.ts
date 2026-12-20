import assert from "node:assert/strict";
import * as fc from "fast-check";
import type { Value } from "@archeonis/unvibe-language";
import { createTermOracle, OracleError, show, type OracleOptions } from "../specification/oracle.ts";

export type PropertyTestOptions = OracleOptions & Readonly<{
  /** The implementation of the term. It receives the arguments in the JavaScript encoding of specification values. */
  implementation: (...args: never[]) => unknown;
  /** Use JavaScript numbers for Int in arguments and results, at any depth. Unsafe integers and non-integers are errors. */
  numbers?: boolean;
  /** Custom mapping of each argument to the implementation's representation, instead of the standard encoding. */
  input?: (value: Value, index: number) => unknown;
  /** Custom mapping of the implementation's result to a specification value, instead of the standard encoding. */
  output?: (observed: unknown) => Value;
  /** Number of generated cases. Default 200. */
  runs?: number;
  /** Seed. Defaults to the oracle's fixed seed, so that an evaluation is reproducible. */
  seed?: number;
  /** Range for Int candidates besides the boundary values read from the specification. Default -1000..1000. */
  bounds?: Readonly<{ min: bigint; max: bigint }>;
  /** Candidates sampled per parameter before filtering by the type's constraints. Default 2000. */
  samples?: number;
}>;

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
  if (options.numbers && (options.input || options.output)) throw new TypeError("Use either numbers or custom input and output mappings");
  const oracle = await createTermOracle(options);
  const seed = options.seed ?? oracle.defaultSeed;
  const domains = oracle.candidates({ bounds: options.bounds, samples: options.samples, seed });
  const pools = domains.map(({ pool }) => pool);
  const host = { int: options.numbers ? "number" as const : "bigint" as const };
  const input = options.input ?? ((value: Value) => oracle.toHost(value, host));
  const output = options.output ?? ((observed: unknown) => oracle.fromHost(observed, host));

  const judge = async (args: readonly Value[]) => {
    let raw: unknown;
    try { raw = await Reflect.apply(options.implementation, undefined, args.map((value, index) => input(value, index))); }
    catch (error) {
      if (error instanceof OracleError) throw error;
      return { ok: false as const, reason: `the implementation threw ${error instanceof Error ? error.message : String(error)}` };
    }
    return oracle.judge(args, output(raw));
  };

  const arbitrary = domains.length ? fc.tuple(...domains.map(({ pool, edges }) => fc.oneof(
    { arbitrary: fc.constantFrom(...edges), weight: 1 }, { arbitrary: fc.constantFrom(...pool), weight: 2 }))) : fc.constant([] as Value[]);
  const details = await fc.check(fc.asyncProperty(arbitrary, async (args) => (await judge(args)).ok), { numRuns: runs, seed });
  if (details.failed) {
    const failure = details as { error?: unknown; counterexample?: readonly (readonly Value[])[] | null };
    if (failure.error instanceof OracleError) throw failure.error;
    // The pools are ordered simplest first, so the first candidate that still fails is the simplest one.
    // This bounded descent reaches a smaller counterexample than bisection, which a non-monotone failure set defeats.
    let counterexample: readonly Value[] = failure.counterexample?.[0] ?? [];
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
