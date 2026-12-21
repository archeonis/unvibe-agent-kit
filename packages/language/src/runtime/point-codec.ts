import { CollectionPoint, MapPoint, QuotedPoint, RecordPoint, VariantPoint, listPoint, mapPoint, setMemberRepresentations, setPoint, unit, variantPoint, type Point } from "../core/values.ts";
import { portableQuoteReference, resolveModelDescriptor, type DescriptorHandle, type ResolvedModel } from "./model.ts";

export const pointTransportVersion = "unvibe-point-v1";
export type PointTransportOptions = Readonly<{
  /** Quote references can be resolved only through these already loaded models. */
  models?: readonly ResolvedModel[];
  /** Optional typed admission; e.g. a variant must be known to the selected sum domain. */
  expected?: DescriptorHandle;
}>;

const limit = 1_000_000;
const nesting = 96;
const nodes = 100_000;
function budget() {
  let visited = 0;
  return (depth: number) => {
    if (depth >= nesting || ++visited > nodes) throw new RangeError("Point transport structure budget exhausted");
  };
}
function integer(digits: unknown): bigint {
  if (typeof digits !== "string" || digits.length > 1235 || !/^(?:0|-?[1-9][0-9]*)$/.test(digits)) throw new TypeError("Invalid canonical Int encoding");
  const value = BigInt(digits);
  if ((value < 0n ? -value : value).toString(16).length > 1024) throw new RangeError("Point transport integer budget exhausted");
  return value;
}
function text(value: unknown): string {
  if (typeof value !== "string") throw new TypeError("Expected a string in point transport");
  if (value.length > limit) throw new RangeError("Point transport text budget exhausted");
  return value;
}
function array(value: unknown, length?: number): unknown[] {
  if (!Array.isArray(value) || (length !== undefined && value.length !== length)) throw new TypeError("Invalid point tuple encoding");
  return value;
}

/** Encode canonical points as tagged JSON without going through JS Number. */
export function encodePoint(value: Point): string {
  const charge = budget();
  let textUnits = 0;
  const emit = (value: string) => {
    textUnits += value.length;
    if (textUnits > limit) throw new RangeError("Point transport text budget exhausted");
    return value;
  };
  function encode(item: Point, depth: number): unknown[] {
    charge(depth);
    const child = (value: Point) => encode(value, depth + 1);
    if (item === unit) return ["unit"];
    if (item === null) return ["null"];
    if (typeof item === "boolean") return ["bool", item];
    if (typeof item === "string") return ["string", emit(item)];
    if (typeof item === "bigint") {
      if ((item < 0n ? -item : item).toString(16).length > 1024) throw new RangeError("Point transport integer budget exhausted");
      return ["int", emit(item.toString())];
    }
    if (item instanceof CollectionPoint) {
      if (item.sort === "List") return ["list", item.items.map(child)];
      return ["set", item.items.map((member) => {
        const candidates = setMemberRepresentations(item, member);
        if (candidates.length === 1) return child(member);
        // A tie can contain different pinned references to the same point.
        // Choose among the supplied references, not from ambient models.
        let canonical: unknown[] | undefined, key: string | undefined;
        for (const candidate of candidates) {
          const encoded = child(candidate);
          const serialized = JSON.stringify(encoded);
          if (key === undefined || serialized < key) { canonical = encoded; key = serialized; }
        }
        return canonical!;
      })];
    }
    if (item instanceof RecordPoint) return ["record", Object.keys(item.fields).sort().map((label) => [emit(label), child(item.fields[label])])];
    if (item instanceof MapPoint) return ["map", item.entries.map(([key, result]) => [child(key), child(result)])];
    if (item instanceof VariantPoint) return ["variant", emit(item.tag), child(item.payload)];
    if (item instanceof QuotedPoint) {
      const ref = portableQuoteReference(item);
      if (!ref) throw new TypeError("Quote has no portable model descriptor reference");
      const normalized = item.normalizedKey;
      if (normalized === undefined) throw new TypeError("Quote has no portable structural identity");
      return ["quote", ref.via, emit(ref.model), emit(ref.symbol.module), emit(ref.symbol.name), ref.entry === undefined ? null : emit(ref.entry),
        ref.arguments.map(child), emit(item.level.toString()), emit(normalized)];
    }
    throw new TypeError("Expected a canonical Unvibe point");
  }
  const wire = JSON.stringify([pointTransportVersion, encode(value, 0)]);
  if (wire.length > limit) throw new RangeError("Point transport envelope budget exhausted");
  return wire;
}

/** Decode and optionally admit a point. No sources are loaded from transport data. */
export function decodePoint(wire: string, options: PointTransportOptions = {}): Point {
  if (typeof wire !== "string" || wire.length > limit) throw new TypeError("Expected a bounded point transport envelope");
  const [version, payload] = array(JSON.parse(wire), 2);
  if (version !== pointTransportVersion) throw new TypeError("Unsupported point transport version");
  const charge = budget();
  function decode(raw: unknown, depth: number): Point {
    charge(depth);
    const values = array(raw);
    const child = (item: unknown) => decode(item, depth + 1);
    switch (values[0]) {
      case "unit": array(values, 1); return unit;
      case "null": array(values, 1); return null;
      case "bool": {
        const [, value] = array(values, 2);
        if (typeof value !== "boolean") throw new TypeError("Invalid Bool encoding");
        return value;
      }
      case "int": return integer(array(values, 2)[1]);
      case "string": return text(array(values, 2)[1]);
      case "list": return listPoint(array(array(values, 2)[1]).map(child));
      case "set": return setPoint(array(array(values, 2)[1]).map(child));
      case "record": return new RecordPoint(array(array(values, 2)[1]).map((field) => {
        const [label, value] = array(field, 2);
        return [text(label), child(value)] as const;
      }));
      case "map": return mapPoint(array(array(values, 2)[1]).map((pair) => {
        const [key, value] = array(pair, 2);
        return [child(key), child(value)] as const;
      }));
      case "variant": {
        const [, tag, value] = array(values, 3);
        return variantPoint(text(tag), child(value));
      }
      case "quote": {
        const [, via, digest, module, name, entry, args, rank, key] = array(values, 9);
        if (via !== "point" && via !== "quote") throw new TypeError("Invalid quote reference mode");
        const model = options.models?.find((loaded) => loaded.digest === digest);
        if (!model) throw new TypeError("Quoted descriptor refers to an unavailable model digest");
        const handle = resolveModelDescriptor(model, { model: text(digest), symbol: { module: text(module), name: text(name) },
          ...(entry !== null ? { entry: text(entry) } : {}), arguments: array(args).map(child) });
        const code = via === "quote" ? handle.quote() : handle.point();
        if (code.kind !== "point" || !(code.value instanceof QuotedPoint) || code.value.level !== integer(rank) || code.value.normalizedKey !== text(key)) {
          throw new TypeError("Quoted descriptor identity or universe rank does not match the resolved model point");
        }
        return code.value;
      }
      default: throw new TypeError("Unknown point transport tag");
    }
  }
  const value = decode(payload, 0);
  if (options.expected) {
    const outcome = options.expected.member(value);
    if (outcome.kind !== "membership" || !outcome.member) throw new TypeError("Point failed typed admission");
  }
  return value;
}
