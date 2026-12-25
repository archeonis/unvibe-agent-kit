import assert from "node:assert/strict";
import type { Arbitrary } from "fast-check";
import { samplingRuntime, type FastCheckRuntime } from "../bindings/fast-check-runtime.ts";
import { describeValue, isPoint, type Point } from "@archeonis/unvibe-language";
import { createPointOracle, OracleError, type OracleOptions, type PointOracle } from "../specification/point-oracle.ts";

import { assertArgumentTuple } from "../bindings/sampling.ts";
import { arbitrary, collectionLimits, type BoundaryCandidates, type CollectionMaxLength } from "./generation.ts";
import { encode, decode } from "../bindings/host-points.ts";

export type PropertyTestOptions = OracleOptions & Readonly<{
  implementation: (...args: never[]) => unknown;
  numbers?: boolean;
  input?: (point: Point, index: number) => unknown;
  output?: (observed: unknown) => Point;
  runs?: number;
  seed?: number;
  path?: string;
  bounds?: Readonly<{ min: bigint; max: bigint }>;
  samples?: number;
}>;

class SamplingExhausted extends OracleError {}

class PointViolation extends Error { constructor(message:string, readonly observed?:Point) { super(message); } }

export class DeterministicPropertyCounterexample extends assert.AssertionError {
  constructor(readonly caseId: string, readonly args: readonly Point[], readonly violation: PointViolation) {
    super({ message: violation.message });
  }
}

export class PropertyCounterexample extends assert.AssertionError {
  constructor(message:string, readonly args:readonly Point[], readonly seed:number, readonly path:string, readonly shrinks:number, readonly observed?:Point) { super({message}); }
}

/** Test an implementation against the independent point oracle, sampling only admitted argument tuples. */
export async function propertyTest(options: PropertyTestOptions): Promise<void> {
  await runPointProperties(await createPointOracle(options), options, await samplingRuntime(options.projectRoot ?? process.cwd(), "pbt"));
}

export type PointObservation = (args: readonly Point[]) => Point | Promise<Point>;

type RunOptions = Omit<PropertyTestOptions,keyof OracleOptions|"implementation"> & Readonly<{
  readObservation?: (value:unknown)=>Point;
  prepareImplementation?: (inputs:readonly unknown[])=>Promise<(...args:never[])=>unknown>;
  implementation?: PropertyTestOptions["implementation"];
  observe?: PointObservation;
  collectionMaxLength?: CollectionMaxLength;
  arbitrary?: Arbitrary<readonly Point[]>;
  domain?: readonly { args: readonly Point[]; expected: Point }[];
  sampleDomain?: RunOptions["domain"];
  deriveArguments?: boolean;
  replay?: { caseId: string; args: readonly Point[] };
  boundaries?: readonly BoundaryCandidates[];
  onProgress?: (progress: PropertyProgress) => void;
  onObserved?: (args: readonly Point[], observed: Point) => void;
}>;

export type PropertyProgress = {
  domain: { executed: number };
  groups: { id: string; status: "exercised" | "impossible" | "open" }[];
  sampled: { executed: number; skipped: number };
};

/** Sample only admitted tuples. The subject is a callable implementation or an observer. */
export async function runPointProperties(oracle: PointOracle, options: RunOptions, fc: FastCheckRuntime): Promise<void> {
  if ((options.implementation === undefined) === (options.observe === undefined)) throw new TypeError("Provide exactly one of implementation and observe");
  const { runs = 200, samples = 20_000, bounds = { min: -1000n, max: 1000n }, numbers = false } = options;
  const configuredSeed = Number(process.env.UNVIBE_PROPERTY_SEED);
  const seed = options.seed ?? (Number.isSafeInteger(configuredSeed) ? configuredSeed : 0x756e7669);
  if (!Number.isSafeInteger(runs) || runs < 1 || runs > 100_000 || !Number.isSafeInteger(samples) || samples < 1 || samples > 100_000 || bounds.min > bounds.max) {
    throw new TypeError("Invalid property test runs, samples, or bounds");
  }
  if (numbers && (options.input || options.output)) throw new TypeError("Use either numbers or custom input and output mappings");
  const limits = collectionLimits(options.collectionMaxLength);
  const mapping = <T>(work: () => T): T => {
    try { return work(); } catch (error) { throw new OracleError("Could not map a host observation", { cause: error }); }
  };
  async function check(args: readonly Point[]): Promise<void> {
    // Named cases have already been evaluated across the entire domain.
    oracle.expected(args);
    let observed: Point;
    if (options.observe) {
      const value = await options.observe(args);
      if (!isPoint(value)) throw new OracleError("Observer did not produce an Unvibe point");
      observed = value;
    } else {
      const inputs = mapping(() => args.map((value, index) => options.input ? options.input(value, index) : encode(value, numbers)));
      const implementation = options.prepareImplementation ? await options.prepareImplementation(inputs) : options.implementation!;
      let raw: unknown;
      try { raw = await Reflect.apply(implementation, undefined, inputs); }
      catch { throw new PointViolation("the implementation threw instead of returning the specified point"); }
      observed = mapping(() => options.readObservation ? options.readObservation(raw) : options.output ? options.output(raw) : decode(raw, numbers));
    }
    const verdict = oracle.judge(args, observed);
    if (!verdict.ok) throw new PointViolation(verdict.reason, observed);
    options.onObserved?.(args, observed);
    for (const { group, boundary } of groups) {
      if (group.status === "open" && boundary.matches?.(args)) group.status = "exercised";
    }
  }

  const groups = (options.boundaries ?? []).map((boundary) => {
    const group: PropertyProgress["groups"][number] = { id: boundary.id, status: boundary.impossible ? "impossible" : "open" };
    return { boundary, group };
  });
  const progress: PropertyProgress = { domain: { executed: 0 }, groups: groups.map(({ group }) => group), sampled: { executed: 0, skipped: 0 } };
  options.onProgress?.(progress);
  async function checkCase(caseId: string, args: readonly Point[]): Promise<void> {
    try { await check(args); }
    catch (error) {
      if (!(error instanceof PointViolation)) throw error;
      throw new DeterministicPropertyCounterexample(caseId, args, error);
    }
  }
  if (options.replay) {
    if (!oracle.admits(options.replay.args)) throw new OracleError("Replay inputs were not admitted");
    await checkCase(options.replay.caseId, options.replay.args);
    return;
  }
  for (const [index, { args }] of (options.domain ?? []).entries()) {
    await checkCase(`domain:${index}`, args);
    progress.domain.executed++;
  }
  for (const { group, boundary: { id, candidates } } of groups) {
    if (group.status !== "open") continue;
    const sequence = candidates?.()[Symbol.iterator]();
    if (!sequence) continue;
    for (;;) {
      let next: IteratorResult<readonly Point[]>;
      try { next = sequence.next(); }
      catch (error) {
        if (!(error instanceof OracleError)) throw error;
        break;
      }
      if (next.done) break;
      if (!oracle.admits(next.value)) continue;
      await checkCase(id, next.value);
      group.status = "exercised";
      break;
    }
  }
  const sources: Arbitrary<readonly Point[]>[] = [];
  if (options.sampleDomain?.length) sources.push(fc.constantFrom(...options.sampleDomain.map(({ args }) => args)));
  if (options.deriveArguments !== false) {
    try { sources.push(fc.tuple(...oracle.parameters.map((shape) => arbitrary(fc, shape, bounds, limits)))); }
    catch (error) {
      if (!(error instanceof OracleError) || !sources.length && !options.arbitrary) throw error;
      progress.groups.push({ id: "automatic-generation", status: "open" });
    }
  }
  if (!sources.length && !options.arbitrary) throw new OracleError("No property sampling source is available");
  const customPath = options.path?.startsWith("custom:");
  if (customPath && !options.arbitrary) throw new OracleError("Custom generator is unavailable for replay");
  if (sources.length && !customPath) {
    try { await sample(sources.length === 1 ? sources[0] : fc.oneof(...sources), options.path, ""); }
    catch (error) {
      if (!(error instanceof SamplingExhausted) || !options.arbitrary || options.path !== undefined) throw error;
      progress.groups.push({ id: "automatic-sampling", status: "open" });
    }
  }
  if (options.arbitrary && (options.path === undefined || customPath)) {
    await sample(options.arbitrary, options.path?.slice("custom:".length), "custom:");
  }

  async function sample(tuples: Arbitrary<readonly Point[]>, path: string | undefined, prefix: string) {
    let unavailable: OracleError | undefined;
    let malformed: TypeError | undefined;
    const result = await fc.check(fc.asyncProperty(tuples, async (args) => {
      try {
        try { assertArgumentTuple(args, oracle.parameters.length); }
        catch (error) { malformed ??= error as TypeError; throw error; }
        fc.pre(oracle.admits(args));
        await check(args);
      } catch (error) {
        if (!(error instanceof OracleError)) throw error;
        unavailable ??= error;
        // An unavailable case is not a counterexample and must not replace one during shrinking.
        fc.pre(false);
      }
    }), { seed, numRuns: runs, maxSkipsPerRun: Math.ceil(samples / runs), ...(path === undefined ? {} : {path,endOnFailure:true}) });
    progress.sampled.executed += result.numRuns;
    progress.sampled.skipped += result.numSkips;
    if (malformed) throw malformed;
    if (result.failed || result.interrupted || result.numRuns < runs) {
      if (!(result.errorInstance instanceof PointViolation)) {
        if (result.errorInstance) throw result.errorInstance;
        if (unavailable) throw unavailable;
      }
      const counterexample = result.counterexample?.[0];
      if (!counterexample) throw new SamplingExhausted(`Only ${result.numRuns} of ${runs} admitted cases ran for ${oracle.name} (seed ${seed})`);
      const call = `${oracle.name}(${counterexample.map((value, index) => `${oracle.parameters[index].name} = ${describeValue(value)}`).join(", ")})`;
      if (result.counterexamplePath === null) throw new OracleError(`No replay path for ${oracle.name}`);
      throw new PropertyCounterexample(`${call} does not conform: ${result.errorInstance instanceof Error ? result.errorInstance.message : String(result.errorInstance)} (seed ${seed})`,
        counterexample,result.seed,prefix + result.counterexamplePath,result.numShrinks,result.errorInstance instanceof PointViolation ? result.errorInstance.observed : undefined);
    }
    if (unavailable) throw unavailable;
  }
}
