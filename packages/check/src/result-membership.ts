import { resolve } from "node:path";
import { loadSpecification, rules, type SyntaxNode } from "@archeonis/unvibe-language";
import type { SpecificationBinding } from "./specification-fingerprint.ts";
import { validateVerificationPlan, type VerificationBinding, type VerificationObligation } from "./verification-plan.ts";

export type ResultMembershipPlanOptions = Pick<SpecificationBinding, "projectRoot" | "specification" | "moduleSources"> & Readonly<{
  bindings?: Readonly<Record<string, readonly VerificationBinding[]>>;
}>;

function render(node: SyntaxNode): string {
  return node.kind === "token" ? node.text : node.children.map(render).join(" ");
}

/** Derive one result-membership obligation per term declared in the selected entries. */
export async function deriveResultMembershipPlan(options: ResultMembershipPlanOptions): Promise<readonly VerificationObligation[]> {
  const projectRoot = resolve(options.projectRoot ?? process.cwd());
  const { moduleSources, bindings = {} } = options;
  const model = await loadSpecification({ projectRoot, specification: options.specification, moduleSources });
  const entries = new Set(model.entries);
  const unused = new Set(Object.keys(bindings));
  const plan: VerificationObligation[] = [];
  for (const file of model.files) {
    if (!entries.has(file.path)) continue;
    for (const term of file.declarations) {
      if (term.kind !== "term") continue;
      const [resultType] = rules(term.syntax, "valueExpression");
      if (!resultType) throw new Error(`Missing result type for term ${term.id}`);
      const id = `result-membership:${term.id}`;
      unused.delete(id);
      plan.push({
        id,
        specification: { projectRoot, specification: model.entries, moduleSources, entry: file.path, target: term.segments },
        scope: `For inputs admitted by the term parameters, the result belongs to ${render(resultType)}.`,
        bindings: Object.hasOwn(bindings, id) ? bindings[id] : [],
      });
    }
  }
  if (unused.size) throw new TypeError(`Bindings target unknown obligations: ${[...unused].sort().join(", ")}`);
  validateVerificationPlan(plan);
  return plan;
}
