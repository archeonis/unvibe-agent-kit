import type { FastCheckRuntime } from "../bindings/fast-check-runtime.ts";
import { CollectionPoint, MapPoint, RecordPoint, VariantPoint, pointKey, pointsEqual, listPoint, setPoint, unit, type Point, type PointShape, type ScalarSort, type ScalarPoint } from "@archeonis/unvibe-language";
import { OracleError } from "../specification/point-oracle.ts";

import type { Arbitrary } from "fast-check";
export type Bounds = Readonly<{ min: bigint; max: bigint }>;
type Limits = Readonly<{ list: number; set: number; map: number }>;
export type CollectionMaxLength = Partial<Limits>;

export function collectionLimits(options?: CollectionMaxLength): Limits {
  const limits = { list: options?.list ?? 8, set: options?.set ?? 8, map: options?.map ?? 8 };
  if (Object.values(limits).some((n) => !Number.isSafeInteger(n) || n < 0 || n > 100_000)) throw new TypeError("Invalid collection size budget");
  return limits;
}

function scalarArbitrary(fc: FastCheckRuntime, sort: ScalarSort, bounds: { min: bigint; max: bigint }): Arbitrary<ScalarPoint> {
  switch (sort) {
    case "Int": return fc.bigInt(bounds);
    case "Bool": return fc.boolean();
    case "String": return fc.string();
    case "Null": return fc.constant(null);
    case "Unit": return fc.constant(unit);
  }
}
export function arbitrary(fc: FastCheckRuntime, parameter: PointShape, bounds: Bounds, limits: Limits): Arbitrary<Point> {
  const { sort, element, key } = parameter;
  if (sort === "Quote") throw new OracleError("Cannot sample arbitrary quoted descriptors");
  if (sort === "Recursive" || sort === "Dynamic") throw new OracleError("Cannot sample a point without a finite generation shape");
  if (sort === "Never") throw new OracleError("Cannot sample a point from Never");
  if (sort === "Map") {
    if (key?.sort === "Never" || element?.sort === "Never") return fc.constant(new MapPoint([]));
    if (!key || !element) throw new OracleError("Cannot sample a map without key and value shapes");
    return fc.uniqueArray(fc.tuple(arbitrary(fc, key, bounds, limits), arbitrary(fc, element, bounds, limits)),
      { maxLength: limits.map, selector: ([k]) => pointKey(k) }).map((entries) => new MapPoint(entries));
  }
  if (sort === "Sum") {
    const cases = parameter.fields?.filter(({ shape }) => shape.sort !== "Never");
    if (!cases?.length) throw new OracleError("Cannot sample a sum without a variant payload shape");
    return fc.oneof(...cases.map(({ name, shape }) => arbitrary(fc, shape, bounds, limits).map((payload) => new VariantPoint(name, payload))));
  }
  if (sort === "Record") {
    if (!parameter.fields) throw new OracleError("Cannot sample a record without a field shape");
    const fields = parameter.fields;
    if (!fields.length) return fc.constant(new RecordPoint([]));
    return fc.tuple(...fields.map(({ shape }) => arbitrary(fc, shape, bounds, limits)))
      .map((values) => new RecordPoint(fields.map(({ name }, index) => [name, values[index]])));
  }
  if (sort !== "List" && sort !== "Set") return scalarArbitrary(fc, sort, bounds);
  const construct = sort === "Set" ? setPoint : listPoint;
  if (element?.sort === "Never") return fc.constant(construct([]));
  if (!element) throw new OracleError(`Cannot sample ${sort} without an element shape`);
  const elements = arbitrary(fc, element, bounds, limits);
  return (sort === "Set" ? fc.uniqueArray(elements, { maxLength: limits.set, selector: pointKey }) : fc.array(elements, { maxLength: limits.list })).map<Point>((items) => construct(items));
}

type Boundary = { id: string; candidate?: Arbitrary<Point>; matches?: (point: Point) => boolean; attempts?: number };

function knownCardinality(shape: PointShape, bounds: Bounds): bigint | undefined {
  switch (shape.sort) {
    case "Never": return 0n;
    case "Null":
    case "Unit": return 1n;
    case "Bool": return 2n;
    case "Int": return bounds.max - bounds.min + 1n;
    case "Sum": {
      let count = 0n;
      for (const { shape: field } of shape.fields ?? []) {
        const size = knownCardinality(field, bounds);
        if (size === undefined) return undefined;
        count += size;
      }
      return count;
    }
    default: return undefined;
  }
}

function atBoundaries(fc: FastCheckRuntime, shape: PointShape, bounds: Bounds, limits: Limits, id: string): Boundary[] {
  const generate = (value: PointShape) => arbitrary(fc, value, bounds, limits);
  const scalar = (label: string, point: Point, possible = true): Boundary => ({ id: `${id}:${label}`, candidate: possible ? fc.constant(point) : undefined, matches: (actual) => pointsEqual(actual, point) });
  const lift = (group: Boundary, wrap: (candidate: Arbitrary<Point>) => Arbitrary<Point>, select: (point: Point) => Point | undefined): Boundary => ({
    id: group.id, candidate: group.candidate && wrap(group.candidate), attempts: group.attempts,
    matches: (point) => {
      const inner = select(point);
      return inner !== undefined && (group.matches?.(inner) ?? true);
    },
  });

  if (shape.sort === "Int") return [
    scalar("min", bounds.min), scalar("zero", 0n, bounds.min <= 0n && bounds.max >= 0n), scalar("max", bounds.max),
  ];
  if (shape.sort === "Bool") return [scalar("false", false), scalar("true", true)];
  if (shape.sort === "Record") {
    const fields = shape.fields ?? [];
    return fields.flatMap(({ name, shape: field }, index) => atBoundaries(fc, field, bounds, limits, `${id}.${name}`).map((group) => lift(group,
      (candidate) => fc.tuple(...fields.map(({ shape }, other) => other === index ? candidate : generate(shape)))
        .map((values) => new RecordPoint(fields.map(({ name }, i) => [name, values[i]]))), (point) => point instanceof RecordPoint ? point.fields[name] : undefined)));
  }
  if (shape.sort === "Sum") {
    return (shape.fields ?? []).flatMap(({ name, shape: field }) => {
      const label = `${id}.${name}`;
      const wrap = (candidate: Arbitrary<Point>) => candidate.map((point) => new VariantPoint(name, point));
      if (field.sort === "Never") return [{ id: label }];
      return [{ id: label, candidate: wrap(generate(field)), matches: (point) => point instanceof VariantPoint && point.tag === name },
        ...atBoundaries(fc, field, bounds, limits, label).map((group) => lift(group, wrap, (point) => point instanceof VariantPoint && point.tag === name ? point.payload : undefined))];
    });
  }
  const { element, key } = shape;
  if (!element || shape.sort !== "Map" && shape.sort !== "List" && shape.sort !== "Set") return [];
  const sort = shape.sort;
  const max = limits[sort === "Map" ? "map" : sort === "List" ? "list" : "set"];
  const distinct = sort === "Map" ? key : element;
  const count = element.sort === "Never" ? 0n : sort === "List" ? undefined : distinct && knownCardinality(distinct, bounds);
  const construct: (items: Iterable<Point>) => Point = sort === "List" ? listPoint : setPoint;
  const attainableMax = count === undefined || count >= BigInt(max) ? max : Number(count);
  const groups = [...new Set([0, 1, attainableMax, max])].map((size): Boundary => {
    const label = `${id}:size=${size}`;
    if (size > max || count !== undefined && BigInt(size) > count) return { id: label };
    if (!size) return scalar("size=0", sort === "Map" ? new MapPoint([]) : construct([]));
    const data = { maxLength: size, size: "max" } as const;
    // Keep distinct generators bounded even when the element type has too few
    // values. A shorter candidate is discarded by the boundary planner.
    const candidate = sort === "Map" && key
      ? fc.uniqueArray(fc.tuple(generate(key), generate(element)), { ...data, selector: ([k]) => pointKey(k) }).map((entries) => new MapPoint(entries))
      : sort === "Set"
        ? fc.uniqueArray(generate(element), { ...data, selector: pointKey }).map(construct)
        : fc.array(generate(element), { ...data, minLength: size }).map(construct);
    return { id: label, candidate, attempts: Math.max(1, Math.min(32, Math.floor(100_000 / size))), matches: (point) => (point instanceof MapPoint ? point.entries.length : point instanceof CollectionPoint && point.sort === sort ? point.items.length : -1) === size };
  });
  const nested = (field: PointShape, suffix: string, wrap: (value: Arbitrary<Point>) => Arbitrary<Point>, select: (point: Point) => Point | undefined) =>
    atBoundaries(fc, field, bounds, limits, `${id}.${suffix}`).map((group) => max && count !== 0n ? lift(group, wrap, select) : { id: group.id });
  if (sort === "Map" && key) return [...groups,
    ...nested(key, "key", (value) => fc.tuple(value, generate(element)).map((pair) => new MapPoint([pair])), (point) => point instanceof MapPoint ? point.entries[0]?.[0] : undefined),
    ...nested(element, "value", (value) => fc.tuple(generate(key), value).map((pair) => new MapPoint([pair])), (point) => point instanceof MapPoint ? point.entries[0]?.[1] : undefined)];
  return [...groups, ...nested(element, "item", (value) => value.map((point) => construct([point])), (point) => point instanceof CollectionPoint && point.sort === sort ? point.items[0] : undefined)];
}

export type BoundaryCandidates = {
  id: string;
  candidates?: () => Iterable<readonly Point[]>;
  impossible?: boolean;
  matches?: (args: readonly Point[]) => boolean;
};

export function boundaryCandidates(fc: FastCheckRuntime, parameters: readonly (PointShape & { name: string })[], bounds: Bounds, limits: Limits, seed: number): BoundaryCandidates[] {
  // Generate isolated one-factor witnesses, so an enclosing collection or
  // variant is populated when the target is inside it.
  return parameters.flatMap<BoundaryCandidates>((parameter, index) => {
    try {
      return atBoundaries(fc, parameter, bounds, limits, parameter.name).map(({ id, candidate, matches, attempts = 32 }) => {
        if (!candidate) return { id, impossible: true };
        return {
          id, matches: matches ? (args: readonly Point[]) => matches(args[index]) : undefined,
          *candidates() {
            const others = parameters.map((shape, other) => other === index ? undefined : arbitrary(fc, shape, bounds, limits));
            for (let attempt = 0; attempt < attempts; attempt++) {
              const nextSeed = seed + attempt;
              const [point] = fc.sample(candidate, { seed: nextSeed, numRuns: 1 });
              if (matches && !matches(point)) continue;
              yield others.map((peer, other) => peer ? fc.sample(peer, { seed: nextSeed + other + 1, numRuns: 1 })[0] : point);
            }
          },
        };
      });
    } catch (error) {
      if (!(error instanceof OracleError)) throw error;
      return [{ id: `${parameter.name}:unsupported` }];
    }
  });
}
