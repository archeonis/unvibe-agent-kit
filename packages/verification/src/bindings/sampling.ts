import type { Arbitrary } from "fast-check";
import { encodePoint, isPoint, pointKey, type Point } from "@archeonis/unvibe-language";
import { snapshotEvidenceData, type EvidenceValue } from "../refinement/verifier-kernel.ts";
import { OracleError } from "../specification/point-oracle.ts";
import type { FastCheckRuntime } from "./fast-check-runtime.ts";

export type CoverageMode = "report" | "required";
export type SamplingGenerator<T> = Readonly<{
  id: string;
  version: string;
  inputs?: readonly string[];
  settings?: EvidenceValue;
  create(fc: FastCheckRuntime): Arbitrary<T>;
}>;

export function samplingGenerator<T>(generator: SamplingGenerator<T> | undefined) {
  if (!generator) return undefined;
  const { id, version, settings, create } = generator;
  if (typeof id !== "string" || !id.trim() || typeof version !== "string" || !version.trim() || typeof create !== "function") {
    throw new TypeError("A sampling generator needs an id, a version and a create function");
  }
  return {
    create,
    inputs: [...(generator.inputs ?? [])],
    identity: { id, version, settings: snapshotEvidenceData(settings ?? null), create: Function.prototype.toString.call(create) },
  };
}

export function assertArgumentTuple(args: unknown, arity: number): asserts args is readonly Point[] {
  if (!Array.isArray(args) || args.length !== arity || !Array.from(args).every(isPoint)) {
    throw new TypeError(`A sampling generator must produce a tuple of ${arity} Unvibe points`);
  }
}

export function verifyCoverageMode(coverage: CoverageMode | undefined): void {
  if (coverage !== undefined && coverage !== "report" && coverage !== "required") throw new TypeError("Invalid coverage mode");
}

export function evidencePoint(point: Point): string {
  try { return encodePoint(point); }
  catch {
    // A nonportable or wide point can still have an exact structural key.
    try { return `unvibe-point-key:${pointKey(point)}`; }
    catch (error) { throw new OracleError("Point evidence exceeds the supported representation", { cause: error }); }
  }
}

export function encodedArguments(args: readonly Point[]): readonly string[] {
  return args.map(evidencePoint);
}
