import assert from "node:assert/strict";
import type { Arbitrary } from "fast-check";
import { fastCheck as fc } from "../bindings/fast-check-runtime.ts";
import { MapPoint, RecordPoint, VariantPoint, describeValue, isPoint, pointsEqual, listPoint, setPoint, unit, type Point, type PointShape, type ScalarSort, type ScalarPoint } from "@archeonis/unvibe-language";
import { createPointOracle, OracleError, type OracleOptions, type PointOracle } from "../specification/point-oracle.ts";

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

function scalarArbitrary(sort: ScalarSort, bounds: { min: bigint; max: bigint }): Arbitrary<ScalarPoint> {
  switch (sort) {
    case "Int": return fc.bigInt(bounds);
    case "Bool": return fc.boolean();
    case "String": return fc.string();
    case "Null": return fc.constant(null);
    case "Unit": return fc.constant(unit);
  }
}
function arbitrary(parameter: PointShape, bounds: { min: bigint; max: bigint }): Arbitrary<Point> {
  const { sort, element, key } = parameter;
  if (sort === "Quote") throw new OracleError("Cannot sample arbitrary quoted descriptors");
  if (sort === "Recursive" || sort === "Dynamic") throw new OracleError("Cannot sample a point without a finite generation shape");
  if (sort === "Never") throw new OracleError("Cannot sample a point from Never");
  if (sort === "Map") {
    if (key?.sort === "Never" || element?.sort === "Never") return fc.constant(new MapPoint([]));
    if (!key || !element) throw new OracleError("Cannot sample a map without key and value shapes");
    return fc.uniqueArray(fc.tuple(arbitrary(key, bounds), arbitrary(element, bounds)),
      { maxLength: 8, selector: ([k]) => k, comparator: pointsEqual }).map((entries) => new MapPoint(entries));
  }
  if (sort === "Sum") {
    const cases = parameter.fields?.filter(({ shape }) => shape.sort !== "Never");
    if (!cases?.length) throw new OracleError("Cannot sample a sum without a variant payload shape");
    return fc.oneof(...cases.map(({ name, shape }) => arbitrary(shape, bounds).map((payload) => new VariantPoint(name, payload))));
  }
  if (sort === "Record") {
    if (!parameter.fields) throw new OracleError("Cannot sample a record without a field shape");
    const fields = parameter.fields;
    if (!fields.length) return fc.constant(new RecordPoint([]));
    return fc.tuple(...fields.map(({ shape }) => arbitrary(shape, bounds)))
      .map((values) => new RecordPoint(fields.map(({ name }, index) => [name, values[index]])));
  }
  if (sort !== "List" && sort !== "Set") return scalarArbitrary(sort, bounds);
  const construct = sort === "Set" ? setPoint : listPoint;
  if (element?.sort === "Never") return fc.constant(construct([]));
  if (!element) throw new OracleError(`Cannot sample ${sort} without an element shape`);
  const elements = arbitrary(element, bounds);
  return (sort === "Set" ? fc.uniqueArray(elements, { maxLength: 8, comparator: pointsEqual }) : fc.array(elements, { maxLength: 8 })).map<Point>((items) => construct(items));
}
class PointViolation extends Error { constructor(message:string, readonly observed?:Point) { super(message); } }

export class PropertyCounterexample extends assert.AssertionError {
  constructor(message:string, readonly args:readonly Point[], readonly seed:number, readonly path:string, readonly shrinks:number, readonly observed?:Point) { super({message}); }
}

/** Test an implementation against the independent point oracle, sampling only admitted argument tuples. */
export async function propertyTest(options: PropertyTestOptions): Promise<void> {
  return runPointProperties(await createPointOracle(options),options);
}

export type PointObservation = (args: readonly Point[]) => Point | Promise<Point>;

/** Sample admitted tuples. The subject is either a callable `implementation` or an `observe` function; exactly one is required. */
export async function runPointProperties(oracle:PointOracle, options:Omit<PropertyTestOptions,keyof OracleOptions|"implementation"> & Readonly<{implementation?:PropertyTestOptions["implementation"]; observe?:PointObservation}>): Promise<void> {
  if ((options.implementation === undefined) === (options.observe === undefined)) throw new TypeError("Provide exactly one of implementation and observe");
  const { runs = 200, samples = 20_000, bounds = { min: -1000n, max: 1000n }, numbers = false } = options;
  const configuredSeed = Number(process.env.UNVIBE_PROPERTY_SEED);
  const seed = options.seed ?? (Number.isSafeInteger(configuredSeed) ? configuredSeed : 0x756e7669);
  if (!Number.isSafeInteger(runs) || runs < 1 || runs > 100_000 || !Number.isSafeInteger(samples) || samples < 1 || samples > 100_000 || bounds.min > bounds.max) {
    throw new TypeError("Invalid property test runs, samples, or bounds");
  }
  if (numbers && (options.input || options.output)) throw new TypeError("Use either numbers or custom input and output mappings");
  const parameters = oracle.parameters.map((parameter) => arbitrary(parameter, bounds));
  const tuples = parameters.length ? fc.tuple(...parameters) : fc.constant([] as Point[]);
  const mapping = <T>(work: () => T): T => {
    try { return work(); } catch (error) { throw new OracleError("Could not map a host observation", { cause: error }); }
  };
  let unavailable: OracleError | undefined;
  const result = await fc.check(fc.asyncProperty(tuples, async (args) => {
    try {
      fc.pre(oracle.admits(args));
      const inputs = options.observe ? [] : mapping(() => args.map((value, index) => options.input ? options.input(value, index) : encode(value, numbers)));
      // Check the reference independently before invoking the implementation.
      oracle.expected(args);
      let observed: Point;
      if (options.observe) {
        // An observer failure is an operational fault, not a counterexample; it propagates.
        const value = await options.observe(args);
        if (!isPoint(value)) throw new OracleError("Observer did not produce an Unvibe point");
        observed = value;
      } else {
        let raw: unknown;
        try { raw = await Reflect.apply(options.implementation!, undefined, inputs); }
        catch { throw new PointViolation("the implementation threw instead of returning the specified point"); }
        observed = mapping(() => options.output ? options.output(raw) : decode(raw, numbers));
      }
      const verdict = oracle.judge(args, observed);
      if (!verdict.ok) throw new PointViolation(verdict.reason, observed);
    } catch (error) {
      if (!(error instanceof OracleError)) throw error;
      unavailable ??= error;
      // An unavailable case is not a counterexample and must not replace one during shrinking.
      fc.pre(false);
    }
  }), { seed, numRuns: runs, maxSkipsPerRun: Math.ceil(samples / runs), ...(options.path === undefined ? {} : {path:options.path,endOnFailure:true}) });
  if (result.failed || result.interrupted || result.numRuns < runs) {
    if (!(result.errorInstance instanceof PointViolation)) {
      if (result.errorInstance) throw result.errorInstance;
      if (unavailable) throw unavailable;
    }
    const counterexample = result.counterexample?.[0];
    if (!counterexample) throw new OracleError(`Only ${result.numRuns} of ${runs} admitted cases ran for ${oracle.name} (seed ${seed})`);
    const call = `${oracle.name}(${counterexample.map((value, index) => `${oracle.parameters[index].name} = ${describeValue(value)}`).join(", ")})`;
    if (result.counterexamplePath === null) throw new OracleError(`No replay path for ${oracle.name}`);
    throw new PropertyCounterexample(`${call} does not conform: ${result.errorInstance instanceof Error ? result.errorInstance.message : String(result.errorInstance)} (seed ${seed})`,
      counterexample,result.seed,result.counterexamplePath,result.numShrinks,result.errorInstance instanceof PointViolation ? result.errorInstance.observed : undefined);
  }
  if (unavailable) throw unavailable;
}
