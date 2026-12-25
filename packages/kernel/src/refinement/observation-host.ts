import { CollectionPoint, RecordPoint, decodePoint, encodePoint, listPoint, recordPoint, setPoint,
  type Point, type ResolvedModel } from "@archeonis/unvibe-language";
import type { ObservationHost, ObservationValue } from "@archeonis/unvibe-plugin-api";

export function observationContext(model: ResolvedModel) {
  const handles = new WeakMap<object, Point>();

  function wrap(value: Point): ObservationValue {
    if (value === null || typeof value !== "object") return value;
    const handle = Object.freeze({});
    handles.set(handle, value);
    return handle as ObservationValue;
  }

  function unwrap(point: ObservationValue): Point {
    if (point === null || typeof point === "string" || typeof point === "bigint" || typeof point === "boolean") {
      return point;
    }
    const value = handles.get(point);
    if (value === undefined) throw new TypeError("Expected a value handle from the current observation host");
    return value;
  }

  const host: ObservationHost & {readSet(point: ObservationValue): readonly ObservationValue[] | undefined} = {
    decodeValue: (wire) => wrap(decodePoint(wire, { models: [model] })),
    encodeValue: (point) => encodePoint(unwrap(point)),
    recordValue: (fields) => wrap(recordPoint(Object.fromEntries(
      Object.entries(fields).map(([name, value]) => [name, unwrap(value)]),
    ))),
    listValue: (items) => wrap(listPoint(Array.from(items, unwrap))),
    setValue: (items) => wrap(setPoint(Array.from(items, unwrap))),
    readRecord(point) {
      const value = unwrap(point);
      if (!(value instanceof RecordPoint)) return undefined;
      const fields: Record<string, ObservationValue> = Object.create(null);
      for (const [name, field] of Object.entries(value.fields)) fields[name] = wrap(field);
      return Object.freeze(fields);
    },
    readSet(point) {
      const value = unwrap(point);
      if (value instanceof CollectionPoint && value.sort === "Set") return Object.freeze(value.items.map(wrap));
    },
    readList(point) {
      const value = unwrap(point);
      if (value instanceof CollectionPoint && value.sort === "List") return Object.freeze(value.items.map(wrap));
    },
  };
  return Object.freeze({host:Object.freeze(host), wrap, unwrap, readWire:(wire:string)=>decodePoint(wire,{models:[model]})});
}

export const observationHost = (model:ResolvedModel) => observationContext(model).host;
