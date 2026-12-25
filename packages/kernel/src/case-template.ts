import { RecordPoint, type Point } from "@archeonis/unvibe-language";
import { OracleError } from "./specification/point-oracle.ts";

/** Pieces shared by the data-only case protocols: strict key checking, scalar values and references to a case's arguments. */
export type Scalar = string | number | boolean | null;
/** A value taken from the case's arguments: `arg` is the n-th argument, `field` a named field of a record argument. */
export type Ref = Readonly<{ arg: number } | { field: readonly [number, string] }>;

export const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

export function only(value: unknown, what: string, required: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  if (!isObject(value)) throw new TypeError(`${what} must be an object`);
  const keys = Object.keys(value);
  if (keys.some((key) => ![...required, ...optional].includes(key)) || required.some((key) => !keys.includes(key))) {
    throw new TypeError(`${what} must have exactly the keys ${required.join(", ")}${optional.length ? ` and optionally ${optional.join(", ")}` : ""}`);
  }
  return value;
}
export const text = (value: unknown, what: string): string => {
  if (typeof value !== "string" || !value) throw new TypeError(`${what} must be a nonempty string`);
  return value;
};
export const integer = (value: unknown, what: string): number => {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw new TypeError(`${what} must be a nonnegative integer`);
  return value as number;
};
export const scalar = (value: unknown, what: string): Scalar => {
  if (value === null || typeof value === "string" || typeof value === "boolean" || (typeof value === "number" && Number.isSafeInteger(value))) return value;
  throw new TypeError(`${what} must be a string, a safe integer, a boolean or null`);
};
export function checkRef(value: unknown, what: string): void {
  if (isObject(value) && "arg" in value) integer(only(value, what, ["arg"]).arg, `${what}.arg`);
  else {
    const field = only(value, what, ["field"]).field;
    if (!Array.isArray(field) || field.length !== 2) throw new TypeError(`${what}.field must be [argument index, field name]`);
    integer(field[0], `${what}.field[0]`);
    text(field[1], `${what}.field[1]`);
  }
}
export function refPoint(ref: Ref, args: readonly Point[]): Point {
  if ("arg" in ref) {
    const point = args[ref.arg];
    if (point === undefined) throw new OracleError(`The case has no argument ${ref.arg}`);
    return point;
  }
  const [index, name] = ref.field;
  const record = args[index];
  if (!(record instanceof RecordPoint) || !Object.hasOwn(record.fields, name)) throw new OracleError(`Argument ${index} has no field ${name}`);
  return record.fields[name];
}
export function argumentText(point: Point): string {
  if (typeof point === "string") return point;
  if (typeof point === "bigint" || typeof point === "boolean") return String(point);
  throw new OracleError("Only strings, integers and booleans can be command-line arguments");
}
export const scalarPoint = (value: Scalar): Point => typeof value === "number" ? BigInt(value) : value;

