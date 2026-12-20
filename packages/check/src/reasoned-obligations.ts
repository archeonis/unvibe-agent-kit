import { resolve } from "node:path";
import { loadSpecification } from "@archeonis/unvibe-language";
import { describeComparison, type DeclarationReference } from "./declaration-reference.ts";
import type { ObligationDefinition } from "./obligations.ts";

export type ReasonedObligationOptions = Pick<DeclarationReference, "projectRoot" | "specification" | "moduleSources">;

/**
 * The obligations the language derives by default: every typed term and every declared refinement.
 * They concern the specification itself, so they have no verifier. Reasoning discharges them, and a
 * review in the lock records that it was done against the declaration as it is now.
 */
export async function deriveReasonedObligations(options: ReasonedObligationOptions): Promise<readonly ObligationDefinition[]> {
  const projectRoot = resolve(options.projectRoot ?? process.cwd());
  const { moduleSources } = options;
  const model = await loadSpecification({ projectRoot, specification: options.specification, moduleSources });
  const entries = new Set(model.entries);
  return model.files.flatMap((file) => entries.has(file.path)
    ? file.declarations.flatMap((declaration) => declaration.kind === "term" || declaration.kind === "refinement"
      ? [{ id: `reasoning:${declaration.id}`, kind: "reasoned" as const, statement: describeComparison(declaration),
        declaration: { projectRoot, specification: model.entries, moduleSources, entry: file.path, target: declaration.segments } }]
      : [])
    : []);
}
