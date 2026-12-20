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

export type Point = ScalarPoint | CollectionPoint;
export const listPoint = (items: Iterable<ScalarPoint>) => new CollectionPoint("List", items);
export const setPoint = (items: Iterable<ScalarPoint>) => new CollectionPoint("Set", items);

export function pointsEqual(left: Point, right: Point): boolean {
  if (!(left instanceof CollectionPoint) || !(right instanceof CollectionPoint)) return left === right;
  if (left.sort !== right.sort || left.items.length !== right.items.length) return false;
  if (left.sort === "List") return left.items.every((item, index) => item === right.items[index]);
  const members = new Set(right.items);
  return left.items.every((item) => members.has(item));
}

export function describeValue(value: Point): string {
  if (value instanceof CollectionPoint) return `${value.sort === "Set" ? "set" : ""}[${value.items.map(describeValue).join(", ")}]`;
  if (value === unit) return "unit";
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}
