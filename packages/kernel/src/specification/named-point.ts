import { CollectionPoint, MapPoint, RecordPoint, compileDeclaration, pointKey, selectDeclaration, type Point } from "@archeonis/unvibe-language";
import type { VerifierRequest } from "../refinement/verifier-kernel.ts";
import { OracleError } from "./point-oracle.ts";

/**
 * Evaluate a `point` declaration of the linked model by its qualified name, for example `Module.requirements`, on the given arguments (none for a parameterless declaration). The value is what
 * the specification states; nothing is read from the implementation. Anything that does not form, does not satisfy its contract or needs
 * arguments is an `OracleError`, which verifiers report as an inconclusive judgment.
 */
export function namedPoint(request: Pick<VerifierRequest, "claim">, name: string, args: readonly Point[] = []): Point {
  const { claim } = request, spec = claim.model.specification;
  try {
    const formed = compileDeclaration(spec, selectDeclaration(spec, name, claim.entry).target.id);
    if (formed.kind !== "formed" || formed.annotationKind !== "point" || formed.parameters.length !== args.length) throw new OracleError(`${name} needs a point contract with ${args.length} parameter(s)`);
    const result = formed.verifyAnnotation(args);
    if (result.kind !== "contract" || !result.satisfied) throw new OracleError(`${name} must evaluate to a value that satisfies its contract`);
    if (result.observation === undefined) throw new OracleError(`${name} has no value`);
    return result.observation;
  } catch (error) {
    throw error instanceof OracleError ? error : new OracleError(`${name} could not be evaluated`, { cause: error });
  }
}

export type JsonData = null | boolean | number | string | readonly JsonData[] | { readonly [key: string]: JsonData };

/** Convert a point to JSON data: sets become arrays in structural order, records and maps with string keys become objects, integers must be safe. */
export function pointToJson(point: Point, what = "value"): JsonData {
  if (point === null || typeof point === "string" || typeof point === "boolean") return point;
  if (typeof point === "bigint") {
    if (point > BigInt(Number.MAX_SAFE_INTEGER) || point < BigInt(Number.MIN_SAFE_INTEGER)) throw new OracleError(`${what} has an integer outside the safe range`);
    return Number(point);
  }
  if (point instanceof CollectionPoint) {
    const items = point.sort === "Set" ? [...point.items].sort((a, b) => { const x = pointKey(a), y = pointKey(b); return x < y ? -1 : x > y ? 1 : 0; }) : point.items;
    return items.map((item) => pointToJson(item, what));
  }
  if (point instanceof RecordPoint) return Object.fromEntries(Object.entries(point.fields).map(([key, value]) => [key, pointToJson(value, what)]));
  if (point instanceof MapPoint) {
    return Object.fromEntries(point.entries.map(([key, value]) => {
      if (typeof key !== "string") throw new OracleError(`${what} has a map key that is not text`);
      return [key, pointToJson(value, what)];
    }));
  }
  throw new OracleError(`${what} cannot be converted to data`);
}
