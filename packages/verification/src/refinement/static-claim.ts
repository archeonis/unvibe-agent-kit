import { compileDeclaration, RecordPoint } from "@archeonis/unvibe-language";
import type { VerifierRequest } from "./verifier-kernel.ts";

export type StaticClaim =
  | Readonly<{kind:"forbid-dependency";from:string;forbidden:string}>
  | Readonly<{kind:"forbid-construct";construct:"debugger"}>
  | Readonly<{kind:"forbid-construct";construct:"import";specifier:string}>;

function pathPattern(value:unknown): value is string {
  return typeof value === "string" && !!value && !/[\\:\x00-\x1f]/u.test(value) &&
    value.split("/").every((part)=>!!part && part !== "." && part !== "..");
}

/** Interpret only the complete, supported static claim record through Language. */
export function resolveStaticClaim({claim}:VerifierRequest): StaticClaim | undefined {
  const formed = compileDeclaration(claim.model.specification,claim.declarationId);
  if (formed.kind !== "formed" || formed.annotationKind !== "point" || formed.parameters.length) return undefined;
  const result = formed.verifyAnnotation([]);
  if (result.kind !== "contract" || !result.satisfied || !(result.observation instanceof RecordPoint)) return undefined;
  const fields = result.observation.fields;
  const count = Object.keys(fields).length;
  if (fields.kind === "forbid-dependency" && count === 3 && pathPattern(fields.from) && pathPattern(fields.forbidden)) {
    return {kind:fields.kind,from:fields.from,forbidden:fields.forbidden};
  }
  if (fields.kind === "forbid-construct") {
    if (fields.construct === "debugger" && count === 2) return {kind:fields.kind,construct:fields.construct};
    if (fields.construct === "import" && count === 3 && typeof fields.specifier === "string" && fields.specifier.trim()) {
      return {kind:fields.kind,construct:fields.construct,specifier:fields.specifier};
    }
  }
  return undefined;
}
