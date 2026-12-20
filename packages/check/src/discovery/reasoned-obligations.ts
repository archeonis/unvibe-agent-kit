import { resolve } from "node:path";
import { rules, type Specification } from "@archeonis/unvibe-language";
import { describeComparison, type DeclarationReference } from "../specification/declaration-reference.ts";
import { specificationLoader } from "../specification/specification-fingerprint.ts";
import type { ObligationDefinition } from "../core/obligation.ts";

export type ReasonedObligationOptions = Pick<DeclarationReference, "projectRoot" | "specification" | "moduleSources" | "revision"> & Readonly<{
  /** Explicit v8 truth claims selected from the entry files, by qualified name. */
  truthClaims?: readonly string[];
}>;

/**
 * Derive v7 typed-term and refinement obligations, or v8 point contracts and explicitly selected truth claims.
 * They concern the specification itself, so they have no verifier. Reasoning discharges them, and a
 * review in the lock records that it was done against the declaration as it is now.
 */
export async function deriveReasonedObligations(options: ReasonedObligationOptions): Promise<readonly ObligationDefinition[]> {
  const projectRoot = resolve(options.projectRoot ?? process.cwd());
  const model = await specificationLoader(options.revision)({ ...options, projectRoot });
  return reasonedObligationsFor(model, { ...options, projectRoot });
}

export function reasonedObligationsFor(model: Specification, options: ReasonedObligationOptions): readonly ObligationDefinition[] {
  const { projectRoot, moduleSources, truthClaims = [] } = options;
  if (!Array.isArray(truthClaims) || truthClaims.some((name) => typeof name !== "string" || !name.length) || new Set(truthClaims).size !== truthClaims.length) {
    throw new TypeError("truthClaims must contain distinct qualified declaration names");
  }
  if (truthClaims.length && model.revision !== "v8") throw new TypeError("truthClaims requires revision: v8");
  const entries = new Set(model.entries);
  const pending = new Set(truthClaims);
  const result: ObligationDefinition[] = [];
  for (const file of model.files) {
    if (!entries.has(file.path)) continue;
    for (const declaration of file.declarations) {
      if (declaration.kind === "module") continue;
      const reference = { projectRoot, specification: model.entries, moduleSources, entry: file.path, target: declaration.segments,
        ...(model.revision ? { revision: model.revision } : {}) };
      const annotated = rules(declaration.syntax, "valueExpression").length > 0;
      if (model.revision === "v8") {
        if (annotated) result.push({ id: `reasoning:${declaration.id}`, kind: "reasoned", declaration: reference,
          statement: "For every admitted argument assignment, the body denotes a defined point that belongs to the annotated result domain." });
        if (pending.delete(declaration.segments.join("."))) result.push({ id: `truth:${declaration.id}`, kind: "reasoned", declaration: reference,
          statement: "Review that the selected declaration denotes a true truth domain for the intended arguments and scope." });
      } else if (declaration.kind === "term" || declaration.kind === "refinement") {
        result.push({ id: `reasoning:${declaration.id}`, kind: "reasoned", statement: describeComparison(declaration), declaration: reference });
      }
    }
  }
  if (pending.size) throw new Error(`Unknown truth claim in specification entries: ${[...pending].join(", ")}`);
  return result;
}
