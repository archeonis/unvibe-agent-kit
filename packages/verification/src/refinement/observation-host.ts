import { CollectionPoint, RecordPoint, decodePoint, encodePoint, listPoint, recordPoint, setPoint,
  type Point, type ResolvedModel } from "@archeonis/unvibe-language";
import type { ObservationHost, ObservationPoint } from "@archeonis/unvibe-plugin-api";

export function observationHost(model: ResolvedModel): ObservationHost {
  const handles = new WeakMap<object, Point>();

  function wrap(value: Point): ObservationPoint {
    if (value === null || typeof value !== "object") return value;
    const handle = Object.freeze({});
    handles.set(handle, value);
    return handle as ObservationPoint;
  }

  function unwrap(point: ObservationPoint): Point {
    if (point === null || typeof point === "string" || typeof point === "bigint" || typeof point === "boolean") {
      return point;
    }
    const value = handles.get(point);
    if (value === undefined) throw new TypeError("Expected a point handle from the current observation host");
    return value;
  }

  const host: ObservationHost = {
    decodePoint: (wire) => wrap(decodePoint(wire, { models: [model] })),
    encodePoint: (point) => encodePoint(unwrap(point)),
    recordPoint: (fields) => wrap(recordPoint(Object.fromEntries(
      Object.entries(fields).map(([name, value]) => [name, unwrap(value)]),
    ))),
    listPoint: (items) => wrap(listPoint(Array.from(items, unwrap))),
    setPoint: (items) => wrap(setPoint(Array.from(items, unwrap))),
    readRecord(point) {
      const value = unwrap(point);
      if (!(value instanceof RecordPoint)) return undefined;
      const fields: Record<string, ObservationPoint> = Object.create(null);
      for (const [name, field] of Object.entries(value.fields)) fields[name] = wrap(field);
      return Object.freeze(fields);
    },
    readList(point) {
      const value = unwrap(point);
      if (value instanceof CollectionPoint && value.sort === "List") return Object.freeze(value.items.map(wrap));
    },
  };
  return Object.freeze(host);
}
