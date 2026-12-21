import { CollectionPoint, MapPoint, RecordPoint, VariantPoint, listPoint, setPoint, unit, type Point, type ScalarPoint } from "@archeonis/unvibe-language";
import { OracleError } from "../specification/point-oracle.ts";

export function encode(value: Point, numbers: boolean): unknown {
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

export function decode(value: unknown, numbers: boolean, depth = 0): Point {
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
