export class UnitValue {
  readonly kind = "unit";
  private constructor() {}
  static readonly instance = new UnitValue();
}
export const unit = UnitValue.instance;

export type ScalarPoint = bigint | string | boolean | null | UnitValue;

export class CollectionPoint<K extends "List" | "Set" = "List" | "Set"> {
  readonly items: readonly ScalarPoint[];

  constructor(readonly sort: K, items: Iterable<ScalarPoint>) {
    if (sort !== "List" && sort !== "Set") throw new TypeError("Expected a list or set point");
    const values: ScalarPoint[] = [];
    for (const item of items) {
      if (item !== null && item !== unit && typeof item !== "boolean" && typeof item !== "bigint" && typeof item !== "string") {
        throw new TypeError("Expected a scalar collection element");
      }
      if (values.length >= 100_000) throw new RangeError("Collection point size budget exhausted");
      values.push(item);
    }
    this.items = Object.freeze(sort === "Set" ? [...new Set(values)] : values);
    Object.freeze(this);
  }
}

export type Point = ScalarPoint | CollectionPoint | RecordPoint;

/** An exact record point. Field labels are ordinary data, including prototype names. */
export class RecordPoint {
  readonly fields: Readonly<Record<string, Point>>;

  constructor(entries: Iterable<readonly [string, Point]>) {
    const fields: Record<string, Point> = Object.create(null);
    for (const [label, value] of entries) {
      if (Object.hasOwn(fields, label)) throw new TypeError(`Duplicate record field ${JSON.stringify(label)}`);
      if (value !== null && value !== unit && typeof value !== "boolean" && typeof value !== "bigint" && typeof value !== "string" &&
        !(value instanceof CollectionPoint) && !(value instanceof RecordPoint)) throw new TypeError("Expected a record field point");
      fields[label] = value;
    }
    this.fields = Object.freeze(fields);
    Object.freeze(this);
  }
}

export const recordPoint = (fields: Readonly<Record<string, Point>>) => new RecordPoint(Object.entries(fields));
export const listPoint = (items: Iterable<ScalarPoint>) => new CollectionPoint("List", items);
export const setPoint = (items: Iterable<ScalarPoint>) => new CollectionPoint("Set", items);

export function pointsEqual(left: Point, right: Point): boolean {
  if (left === right) return true;
  if (left instanceof RecordPoint && right instanceof RecordPoint) {
    const labels = Object.keys(left.fields);
    return labels.length === Object.keys(right.fields).length &&
      labels.every((label) => Object.hasOwn(right.fields, label) && pointsEqual(left.fields[label], right.fields[label]));
  }
  if (!(left instanceof CollectionPoint) || !(right instanceof CollectionPoint)) return left === right;
  if (left.sort !== right.sort || left.items.length !== right.items.length) return false;
  if (left.sort === "List") return left.items.every((item, index) => item === right.items[index]);
  const members = new Set(right.items);
  return left.items.every((item) => members.has(item));
}

export function describeValue(value: Point): string {
  if (value instanceof RecordPoint) return `record ${Object.keys(value.fields).sort().map((label) => `${JSON.stringify(label)}: ${describeValue(value.fields[label])}`).join(", ")} end record`;
  if (value instanceof CollectionPoint) return `${value.sort === "Set" ? "set" : ""}[${value.items.map(describeValue).join(", ")}]`;
  if (value === unit) return "unit";
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}
