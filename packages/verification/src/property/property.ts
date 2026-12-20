import assert from "node:assert/strict";
import * as fc from "fast-check";
import { CollectionPoint, MapPoint, RecordPoint, VariantPoint, describeValue, pointsEqual, listPoint, setPoint, unit, type Point, type PointShape, type ScalarSort, type ScalarPoint } from "@archeonis/unvibe-language";
import { createPointOracle, OracleError, type OracleOptions } from "../specification/point-oracle.ts";

export type PropertyTestOptions = OracleOptions & Readonly<{
  implementation: (...args: never[]) => unknown;
  numbers?: boolean;
  input?: (point: Point, index: number) => unknown;
  output?: (observed: unknown) => Point;
  runs?: number;
  seed?: number;
  bounds?: Readonly<{ min: bigint; max: bigint }>;
  samples?: number;
}>;

function scalarArbitrary(sort: ScalarSort, bounds: { min: bigint; max: bigint }): fc.Arbitrary<ScalarPoint> {
  switch (sort) {
    case "Int": return fc.bigInt(bounds);
    case "Bool": return fc.boolean();
    case "String": return fc.string();
    case "Null": return fc.constant(null);
    case "Unit": return fc.constant(unit);
  }
}
function arbitrary(parameter: PointShape, bounds: { min: bigint; max: bigint }): fc.Arbitrary<Point> {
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
function encode(value: Point, numbers: boolean): unknown {
  if (value instanceof MapPoint) return new Map(value.entries.map(([key, item]) => [encode(key, numbers), encode(item, numbers)]));
  if (value instanceof VariantPoint) {
    if (numbers) throw new OracleError("Use custom mappings to encode variant payloads as numbers");
    return value;
  }
  if (value instanceof RecordPoint) return Object.fromEntries(Object.entries(value.fields).map(([name, point]) => [name, encode(point, numbers)]));
  if (value instanceof CollectionPoint) {
    const items = value.items.map((item) => encode(item, numbers));
    return value.sort === "Set" ? new Set(items) : items;
  }
  if (value === unit) return undefined;
  if (!numbers || typeof value !== "bigint") return value;
  const converted = Number(value);
  if (!Number.isSafeInteger(converted)) throw new OracleError(`Cannot map Int to a safe number: ${value}`);
  return converted;
}
function decodeScalar(value: unknown, numbers: boolean): ScalarPoint {
  if (value === undefined) return unit;
  if (value === null || typeof value === "string" || typeof value === "boolean" || (!numbers && typeof value === "bigint")) return value;
  if (numbers && typeof value === "number" && Number.isSafeInteger(value)) return BigInt(value);
  throw new OracleError("The result is not a scalar point in the selected host encoding");
}

function decode(value: unknown, numbers: boolean, depth = 0): Point {
  if (depth > 100) throw new OracleError("Observation depth budget exhausted");
  if (value instanceof VariantPoint) {
    if (numbers) throw new OracleError("Use custom mappings to decode variant payloads as numbers");
    return value;
  }
  if (value instanceof Map) return new MapPoint([...value].map(([key, item]) => [decode(key, numbers, depth + 1), decode(item, numbers, depth + 1)]));
  if (Array.isArray(value)) return listPoint([...value].map((item) => decode(item, numbers, depth + 1)));
  if (value instanceof Set) return setPoint([...value].map((item) => decode(item, numbers, depth + 1)));
  if (value !== null && typeof value === "object" && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) {
    return new RecordPoint(Reflect.ownKeys(value).map((name) => {
      const property = Object.getOwnPropertyDescriptor(value, name);
      if (typeof name !== "string" || !property?.enumerable || !("value" in property)) throw new OracleError("Record observations require own enumerable string data fields");
      return [name, decode(property.value, numbers, depth + 1)] as const;
    }));
  }
  return decodeScalar(value, numbers);
}

/** Test an implementation against the independent point oracle, sampling only admitted argument tuples. */
export async function propertyTest(options: PropertyTestOptions): Promise<void> {
  const { runs = 200, samples = 20_000, bounds = { min: -1000n, max: 1000n }, numbers = false } = options;
  const configuredSeed = Number(process.env.UNVIBE_PROPERTY_SEED);
  const seed = options.seed ?? (Number.isSafeInteger(configuredSeed) ? configuredSeed : 0x756e7669);
  if (!Number.isSafeInteger(runs) || runs < 1 || runs > 100_000 || !Number.isSafeInteger(samples) || samples < 1 || samples > 100_000 || bounds.min > bounds.max) {
    throw new TypeError("Invalid property test runs, samples, or bounds");
  }
  if (numbers && (options.input || options.output)) throw new TypeError("Use either numbers or custom input and output mappings");
  const oracle = await createPointOracle(options);
  const parameters = oracle.parameters.map((parameter) => arbitrary(parameter, bounds));
  const tuples = parameters.length ? fc.tuple(...parameters) : fc.constant([] as Point[]);
  const mapping = <T>(work: () => T): T => {
    try { return work(); } catch (error) { throw new OracleError("Could not map a host observation", { cause: error }); }
  };
  const result = await fc.check(fc.asyncProperty(tuples, async (args) => {
    fc.pre(oracle.admits(args));
    const inputs = mapping(() => args.map((value, index) => options.input ? options.input(value, index) : encode(value, numbers)));
    // Check the reference independently before invoking the implementation.
    oracle.expected(args);
    let raw: unknown;
    try { raw = await Reflect.apply(options.implementation, undefined, inputs); }
    catch (error) { assert.fail(`the implementation threw ${String(error)}`); }
    const observed = mapping(() => options.output ? options.output(raw) : decode(raw, numbers));
    const verdict = oracle.judge(args, observed);
    if (!verdict.ok) assert.fail(verdict.reason);
  }), { seed, numRuns: runs, maxSkipsPerRun: Math.ceil(samples / runs) });
  if (result.failed || result.interrupted || result.numRuns < runs) {
    if (result.errorInstance instanceof OracleError) throw result.errorInstance;
    const counterexample = result.counterexample?.[0];
    if (!counterexample) throw new OracleError(`Only ${result.numRuns} of ${runs} admitted cases ran for ${oracle.name} (seed ${seed})`);
    const call = `${oracle.name}(${counterexample.map((value, index) => `${oracle.parameters[index].name} = ${describeValue(value)}`).join(", ")})`;
    assert.fail(`${call} does not conform: ${result.errorInstance instanceof Error ? result.errorInstance.message : String(result.errorInstance)} (seed ${seed})`);
  }
}
