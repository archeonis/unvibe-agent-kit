import { resolve } from "node:path";
import { loadSpecification, type Specification } from "@archeonis/unvibe-language";
import type { DeclarationReference } from "../specification/declaration-reference.ts";
import type { ObligationDefinition } from "../core/obligation.ts";

export type ReasonedObligationOptions = Pick<DeclarationReference, "projectRoot" | "specification" | "moduleSources"> & Readonly<{
  /** Explicit truth claims selected from the entry files, by qualified name. */
  truthClaims?: readonly string[];
}>;

/**
 * Derive point contracts and explicitly selected truth claims.
 * They concern the specification itself, so they have no verifier. Reasoning discharges them, and a
 * review in the lock records that it was done against the declaration as it is now.
 */
export async function deriveReasonedObligations(options: ReasonedObligationOptions): Promise<readonly ObligationDefinition[]> {
  const projectRoot = resolve(options.projectRoot ?? process.cwd());
  const model = await loadSpecification({ ...options, projectRoot });
  return reasonedObligationsFor(model, { ...options, projectRoot });
}

export function reasonedObligationsFor(model: Specification, options: ReasonedObligationOptions): readonly ObligationDefinition[] {
  const { projectRoot, moduleSources, truthClaims = [] } = options;
  if (!Array.isArray(truthClaims) || truthClaims.some((name) => typeof name !== "string" || !name.length) || new Set(truthClaims).size !== truthClaims.length) {
    throw new TypeError("truthClaims must contain distinct qualified declaration names");
  }
  const entries = new Set(model.entries);
  const pending = new Set(truthClaims);
  const result: ObligationDefinition[] = [];
  for (const file of model.files) {
    if (!entries.has(file.path)) continue;
    for (const module of file.ast.modules) for (const declaration of module.declarations) {
      const segments = [module.name.name, declaration.name.name] as const;
      const reference = { projectRoot, specification: model.entries, moduleSources, entry: file.path, target: segments };
      if (declaration.result) result.push({ id: `reasoning:${declaration.id}`, kind: "reasoned", declaration: reference,
        statement: declaration.result.kind === "point"
          ? "For every admitted argument assignment, the body denotes a defined point that belongs to the annotated result domain."
          : "For every admitted argument assignment, the body descriptor is included in the annotated result domain." });
      if (pending.delete(segments.join("."))) result.push({ id: `truth:${declaration.id}`, kind: "reasoned", declaration: reference,
        statement: "Review that the selected declaration denotes a true truth domain for the intended arguments and scope." });
    }
  }
  if (pending.size) throw new Error(`Unknown truth claim in specification entries: ${[...pending].join(", ")}`);
  return result;
}
