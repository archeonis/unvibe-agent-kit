/** Structured values of the v7 interpreter. Equality is structural; sets and maps are canonical. */
export class UnitValue {
  readonly kind = "unit";
  private constructor() {}
  static readonly instance = new UnitValue();
}
export const unit = UnitValue.instance;

export class SetValue {
  readonly items: readonly Value[];
  constructor(items: Iterable<Value>) {
    const unique = new Map<string, Value>();
    for (const item of items) unique.set(keyOf(item), item);
    this.items = Object.freeze([...unique.values()].sort(compareValues));
  }
}

export class MapValue {
  readonly entries: readonly (readonly [Value, Value])[];
  constructor(entries: Iterable<readonly [Value, Value]>) {
    const unique = new Map<string, readonly [Value, Value]>();
    for (const [key, value] of entries) {
      const id = keyOf(key);
      if (unique.has(id)) throw new RangeError(`Duplicate map key ${describeValue(key)}`);
      unique.set(id, Object.freeze([key, value] as const));
    }
    this.entries = Object.freeze([...unique.values()].sort(([a], [b]) => compareValues(a, b)));
  }
}

export class ProductValue {
  readonly fields: ReadonlyMap<string, Value>;
  constructor(fields: Iterable<readonly [string, Value]>) {
    this.fields = new Map([...fields].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  }
}

export class SumValue {
  constructor(readonly tag: string, readonly payload: Value) {}
}

export type Value = bigint | string | boolean | null | UnitValue | readonly Value[] | SetValue | MapValue | ProductValue | SumValue;

export const listOf = (items: Iterable<Value>): readonly Value[] => Object.freeze([...items]);
export const setOf = (items: Iterable<Value>) => new SetValue(items);
export const mapOf = (entries: Iterable<readonly [Value, Value]>) => new MapValue(entries);
export const productOf = (fields: Readonly<Record<string, Value>>) => new ProductValue(Object.entries(fields));
export const sumOf = (tag: string, payload: Value) => new SumValue(tag, payload);

const keys = new WeakMap<object, string>();

/** A canonical identity: two values are equal exactly when their keys are. */
export function keyOf(value: Value): string {
  if (typeof value === "bigint") return `i${value}`;
  if (typeof value === "string") return `s${JSON.stringify(value)}`;
  if (typeof value === "boolean") return value ? "bt" : "bf";
  if (value === null) return "n";
  const cached = keys.get(value);
  if (cached !== undefined) return cached;
  let key: string;
  if (value instanceof UnitValue) key = "u";
  else if (Array.isArray(value)) key = `[${value.map(keyOf).join(",")}]`;
  else if (value instanceof SetValue) key = `{${value.items.map(keyOf).join(",")}}`;
  else if (value instanceof MapValue) key = `m{${value.entries.map(([k, v]) => `${keyOf(k)}:${keyOf(v)}`).join(",")}}`;
  else if (value instanceof ProductValue) key = `p{${[...value.fields].map(([name, field]) => `${JSON.stringify(name)}:${keyOf(field)}`).join(",")}}`;
  else key = `t(${JSON.stringify((value as SumValue).tag)}:${keyOf((value as SumValue).payload)})`;
  keys.set(value, key);
  return key;
}

export const valuesEqual = (a: Value, b: Value) => a === b || keyOf(a) === keyOf(b);

const rank = (value: Value): number => value === null ? 0 : typeof value === "boolean" ? 1 : typeof value === "bigint" ? 2 : typeof value === "string" ? 3
  : value instanceof UnitValue ? 4 : Array.isArray(value) ? 5 : value instanceof SetValue ? 6 : value instanceof MapValue ? 7 : value instanceof ProductValue ? 8 : 9;

/** A total order used only to make sets and maps canonical and their iteration deterministic. */
export function compareValues(a: Value, b: Value): number {
  const difference = rank(a) - rank(b);
  if (difference) return difference;
  if (typeof a === "bigint") return a < (b as bigint) ? -1 : a > (b as bigint) ? 1 : 0;
  if (typeof a === "string") return a < (b as string) ? -1 : a > (b as string) ? 1 : 0;
  if (typeof a === "boolean") return Number(a) - Number(b as boolean);
  const x = keyOf(a);
  const y = keyOf(b);
  return x < y ? -1 : x > y ? 1 : 0;
}

export function describeValue(value: Value): string {
  if (typeof value === "bigint") return String(value);
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "boolean" || value === null) return String(value);
  if (value instanceof UnitValue) return "unit";
  if (Array.isArray(value)) return `[${value.map(describeValue).join(", ")}]`;
  if (value instanceof SetValue) return `set[${value.items.map(describeValue).join(", ")}]`;
  if (value instanceof MapValue) return `map ${value.entries.map(([k, v]) => `${describeValue(k)} -> ${describeValue(v)}`).join(", ")} end map`;
  if (value instanceof ProductValue) return `product ${[...value.fields].map(([name, field]) => `${name}: ${describeValue(field)}`).join(", ")} end product`;
  return `${(value as SumValue).tag}(${describeValue((value as SumValue).payload)})`;
}

export type HostOptions = Readonly<{
  /** The JavaScript type of Int. Default `bigint`. */
  int?: "bigint" | "number";
  /** `fromHost` only: set to false to convert the shape and leave the membership check to the caller. Default true. */
  check?: boolean;
}>;

/** The JavaScript encoding `v7-values-js-1`. Host sets and maps are containers; they do not give structural lookup. */
export function toHost(value: Value, options: HostOptions = {}): unknown {
  if (typeof value === "bigint") {
    if (options.int !== "number") return value;
    if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) throw new RangeError(`Int ${value} is not a safe integer`);
    return Number(value);
  }
  if (typeof value === "string" || typeof value === "boolean" || value === null) return value;
  if (value instanceof UnitValue) return undefined;
  if (Array.isArray(value)) return Object.freeze(value.map((item) => toHost(item, options)));
  if (value instanceof SetValue) return new Set(value.items.map((item) => toHost(item, options)));
  if (value instanceof MapValue) return new Map(value.entries.map(([k, v]) => [toHost(k, options), toHost(v, options)]));
  if (value instanceof ProductValue) return Object.freeze(Object.fromEntries([...value.fields].map(([name, field]) => [name, toHost(field, options)])));
  const sum = value as SumValue;
  return Object.freeze({ tag: sum.tag, value: toHost(sum.payload, options) });
}
