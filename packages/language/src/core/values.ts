export class UnitValue {
  readonly kind = "unit";
  private constructor() {}
  static readonly instance = new UnitValue();
}
export const unit = UnitValue.instance;

/** Semantic identity schema used by structural keys and reviewed evidence. */
export const semanticIdentityVersion = "unvibe-structural-v5";

export type ScalarPoint = bigint | string | boolean | null | UnitValue;

export class CollectionPoint<K extends "List" | "Set" = "List" | "Set"> {
  readonly items: readonly Point[];

  constructor(readonly sort: K, items: Iterable<Point>) {
    if (sort !== "List" && sort !== "Set") throw new TypeError("Expected a list or set point");
    const values: Point[] = [];
    for (const item of items) {
      if (!isPoint(item)) throw new TypeError("Expected a collection element point");
      if (values.length >= 100_000) throw new RangeError("Collection point size budget exhausted");
      values.push(item);
    }
    if (sort === "Set") {
      const unique = new Map<string, Point>();
      const representations = new WeakMap<object, string>();
      for (const value of values) {
        const key = pointKey(value), previous = unique.get(key);
        if (previous === undefined || (previous !== value && preferRepresentation(value, previous, representations))) {
          unique.set(key, value);
        }
      }
      this.items = Object.freeze([...unique.values()].sort(comparePoints));
    } else this.items = Object.freeze(values);
    Object.freeze(this);
  }
}

export type Point = ScalarPoint | CollectionPoint | RecordPoint | MapPoint | VariantPoint | QuotedPoint;

/** An exact record point. Field labels are ordinary data, including prototype names. */
export class RecordPoint {
  readonly fields: Readonly<Record<string, Point>>;

  constructor(entries: Iterable<readonly [string, Point]>) {
    const fields: Record<string, Point> = Object.create(null);
    for (const [label, value] of entries) {
      if (Object.hasOwn(fields, label)) throw new TypeError(`Duplicate record field ${JSON.stringify(label)}`);
      if (!isPoint(value)) throw new TypeError("Expected a record field point");
      fields[label] = value;
    }
    this.fields = Object.freeze(fields);
    Object.freeze(this);
  }
}

export class DuplicateMapKeyError extends TypeError {
  constructor() { super("Duplicate structural map key"); }
}

export class MapPoint {
  readonly entries: readonly (readonly [Point, Point])[];
  readonly #keys: ReadonlyMap<string, Point>;

  constructor(entries: Iterable<readonly [Point, Point]>) {
    const values: (readonly [Point, Point])[] = [];
    const keys = new Map<string, Point>();
    for (const [key, value] of entries) {
      if (!isPoint(key) || !isPoint(value)) throw new TypeError("Expected a map key and value point");
      if (keys.size >= 100_000) throw new PointKeyBudgetError();
      const id = pointKey(key);
      if (keys.has(id)) throw new DuplicateMapKeyError();
      keys.set(id, value);
      values.push(Object.freeze([key, value] as const));
    }
    this.#keys = keys;
    this.entries = Object.freeze(values.sort(([a], [b]) => comparePoints(a, b)));
    Object.freeze(this);
  }

  has(key: Point): boolean { return this.#keys.has(pointKey(key)); }
  get(key: Point): Point | undefined { return this.#keys.get(pointKey(key)); }
}

export class VariantPoint {
  constructor(readonly tag: string, readonly payload: Point) {
    if (typeof tag !== "string" || !isPoint(payload)) throw new TypeError("Expected a string tag and a payload point");
    Object.freeze(this);
  }
}

export class OpaqueQuoteError extends Error {
  constructor() { super("Structural equality of this quoted descriptor is unsupported"); }
}

/** An exact type code; its descriptor is available only to the evaluator. */
export class QuotedPoint {
  #key: string | undefined;
  readonly #computeKey?: () => string;
  constructor(readonly level: bigint, computeKey?: () => string) {
    this.#computeKey = computeKey;
    Object.freeze(this);
  }
  get normalizedKey(): string | undefined { return this.#key ??= this.#computeKey?.(); }
}

type PortableQuote = Readonly<{
  via: "quote" | "point";
  model: string;
  symbol: Readonly<{ module: string; name: string }>;
  entry?: string;
  arguments: readonly Point[];
}>;
const quoteReferences = new WeakMap<QuotedPoint, PortableQuote>();
export const portableQuoteReference = (quote: QuotedPoint): PortableQuote | undefined => quoteReferences.get(quote);
export function bindPortableQuote(quote: QuotedPoint, reference: PortableQuote): void {
  quoteReferences.set(quote, reference);
}

export const mapPoint = (entries: Iterable<readonly [Point, Point]>) => new MapPoint(entries);
export const variantPoint = (tag: string, payload: Point) => new VariantPoint(tag, payload);
export const recordPoint = (fields: Readonly<Record<string, Point>>) => new RecordPoint(Object.entries(fields));
export const listPoint = (items: Iterable<Point>) => new CollectionPoint("List", items);
export const setPoint = (items: Iterable<Point>) => new CollectionPoint("Set", items);

export function isPoint(value: unknown): value is Point {
  return value === null || value === unit || typeof value === "boolean" || typeof value === "string" || typeof value === "bigint" ||
    value instanceof CollectionPoint || value instanceof RecordPoint || value instanceof MapPoint || value instanceof VariantPoint || value instanceof QuotedPoint;
}

export class PointKeyBudgetError extends RangeError {
  constructor() { super("Structural point key budget exhausted"); }
}
const keys = new WeakMap<object, string>();
const frame = (part: string) => `${part.length}:${part}`;

/** A structural key with disjoint tags and length-delimited fields. */
export function pointKey(value: Point): string {
  if (!isPoint(value)) throw new TypeError("Expected an Unvibe point");
  return keyAt(value, 0);
}
const noPortableRepresentation = Symbol("no portable point representation");
function keyAt(value: Point, depth: number, representations?: WeakMap<object, string>): string {
  if (depth > 192) throw new PointKeyBudgetError();
  if (value === unit) return "u";
  if (value === null) return "n";
  if (typeof value === "bigint") return `i${value}`;
  if (typeof value === "boolean") return value ? "t" : "f";
  if (typeof value === "string") {
    if (value.length >= 1_000_000) throw new PointKeyBudgetError();
    return `s${value}`;
  }
  const cache = representations ?? keys;
  const known = cache.get(value);
  if (known !== undefined) return known;
  const parts: string[] = [];
  let length = 1;
  const add = (part: string) => {
    const encoded = frame(part);
    length += encoded.length;
    if (length > 1_000_000) throw new PointKeyBudgetError();
    parts.push(encoded);
  };
  let tag = "u";
  if (value instanceof RecordPoint) {
    tag = "r";
    for (const label of Object.keys(value.fields).sort()) {
      add(label);
      add(keyAt(value.fields[label], depth + 1, representations));
    }
  } else if (value instanceof QuotedPoint) {
    const identity = value.normalizedKey;
    if (identity === undefined) throw new OpaqueQuoteError();
    tag = "q";
    add(identity);
    if (representations) {
      const ref = portableQuoteReference(value);
      if (!ref) throw noPortableRepresentation;
      add(ref.via);
      add(ref.model);
      add(ref.symbol.module);
      add(ref.symbol.name);
      add(ref.entry === undefined ? "0" : `1${ref.entry}`);
      add(value.level.toString());
      for (const argument of ref.arguments) add(keyAt(argument, depth + 1, representations));
    }
  } else if (value instanceof MapPoint) {
    tag = "m";
    for (const [key, item] of value.entries) { add(keyAt(key, depth + 1, representations)); add(keyAt(item, depth + 1, representations)); }
  } else if (value instanceof VariantPoint) {
    tag = "v";
    add(value.tag);
    add(keyAt(value.payload, depth + 1, representations));
  } else if (value instanceof CollectionPoint) {
    tag = value.sort === "List" ? "l" : "e";
    for (const item of value.items) add(keyAt(item, depth + 1, representations));
  }
  const key = tag + parts.join("");
  cache.set(value, key);
  return key;
}

/** Pick one supplied representation before any evaluator operation can project
 * or rebuild the set. This ordering never changes structural point equality. */
function preferRepresentation(value: Point, previous: Point, cache: WeakMap<object, string>): boolean {
  const representation = (point: Point) => {
    try { return keyAt(point, 0, cache); }
    catch (error) {
      if (error === noPortableRepresentation || error instanceof PointKeyBudgetError) return undefined;
      throw error;
    }
  };
  const candidate = representation(value);
  if (candidate === undefined) return false;
  const incumbent = representation(previous);
  return incumbent === undefined || candidate < incumbent;
}

export const pointsEqual = (left: Point, right: Point): boolean => left === right || pointKey(left) === pointKey(right);

const order = (value: Point): number => value === unit ? 0 : value === null ? 1 : typeof value === "boolean" ? 2
  : typeof value === "bigint" ? 3 : typeof value === "string" ? 4 : value instanceof RecordPoint ? 5 : value instanceof CollectionPoint && value.sort === "List" ? 6 : value instanceof CollectionPoint ? 7 : value instanceof MapPoint ? 8 : value instanceof VariantPoint ? 9 : 10;
const compare = <T extends number | bigint | string>(a: T, b: T) => a < b ? -1 : a > b ? 1 : 0;
function compareSequence<T>(a: readonly T[], b: readonly T[], compareItem: (x: T, y: T) => number): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const result = compareItem(a[i], b[i]);
    if (result) return result;
  }
  return compare(a.length, b.length);
}
function comparePoints(a: Point, b: Point): number {
  if (a === b) return 0;
  const tag = compare(order(a), order(b));
  if (tag) return tag;
  if (typeof a === "bigint" && typeof b === "bigint") return compare(a, b);
  if (typeof a === "string" && typeof b === "string") return compare(a, b);
  if (typeof a === "boolean" && typeof b === "boolean") return compare(Number(a), Number(b));
  if (a instanceof RecordPoint && b instanceof RecordPoint) {
    return compareSequence(Object.keys(a.fields).sort(), Object.keys(b.fields).sort(), (x, y) =>
      compare(x, y) || comparePoints(a.fields[x], b.fields[y]));
  }
  if (a instanceof CollectionPoint && b instanceof CollectionPoint) return compareSequence(a.items, b.items, comparePoints);
  if (a instanceof MapPoint && b instanceof MapPoint) return compareSequence(a.entries, b.entries, ([ak, av], [bk, bv]) => comparePoints(ak, bk) || comparePoints(av, bv));
  if (a instanceof VariantPoint && b instanceof VariantPoint) return compare(a.tag, b.tag) || comparePoints(a.payload, b.payload);
  if (a instanceof QuotedPoint && b instanceof QuotedPoint) return compare(pointKey(a), pointKey(b));
  return 0;
}

export function describeValue(value: Point): string {
  if (value instanceof QuotedPoint) return `Quote(<level ${value.level} descriptor>)`;
  if (value instanceof MapPoint) return `map ${value.entries.map(([key, item]) => `${describeValue(key)} -> ${describeValue(item)}`).join(", ")} end map`;
  if (value instanceof VariantPoint) return `Variant(${JSON.stringify(value.tag)}, ${describeValue(value.payload)})`;
  if (value instanceof RecordPoint) return `record ${Object.keys(value.fields).sort().map((label) => `${JSON.stringify(label)}: ${describeValue(value.fields[label])}`).join(", ")} end record`;
  if (value instanceof CollectionPoint) return `${value.sort === "Set" ? "set" : ""}[${value.items.map(describeValue).join(", ")}]`;
  if (value === unit) return "unit";
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}
