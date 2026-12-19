import { resolve } from "node:path";
import { loadSpecification, rules, type SyntaxNode } from "@archeonis/unvibe-language";
import type { ObligationBinding, ObligationCorrespondence } from "./obligations.ts";
import type { SpecificationBinding } from "./specification-fingerprint.ts";
import { validateVerificationPlan, type VerificationBinding, type VerificationObligation } from "./verification-plan.ts";

type SpecificationOptions = Pick<SpecificationBinding, "projectRoot" | "specification" | "moduleSources">;
export type ResultMembershipPlanOptions = SpecificationOptions & Readonly<{
  bindings?: Readonly<Record<string, readonly VerificationBinding[]>>;
}>;
export type ResultMembershipObligation = Readonly<{
  id: string;
  statement: string;
  correspondence?: ObligationCorrespondence;
  bindings: readonly ObligationBinding[];
}>;
export type ResultMembershipObligationOptions = SpecificationOptions & Readonly<{
  /** Keys are `Module.term` or the full derived obligation ID. */
  bindings?: Readonly<Record<string, readonly ObligationBinding[]>>;
  correspondence?: ObligationCorrespondence | ((obligation: Readonly<{ id: string; term: string; statement: string }>) => ObligationCorrespondence);
}>;

function render(node: SyntaxNode): string {
  return node.kind === "token" ? node.text : node.children.map(render).join(" ");
}

async function deriveTerms(options: SpecificationOptions) {
  const projectRoot = resolve(options.projectRoot ?? process.cwd());
  const { moduleSources } = options;
  const model = await loadSpecification({ projectRoot, specification: options.specification, moduleSources });
  const entries = new Set(model.entries);
  const terms = [];
  for (const file of model.files) {
    if (!entries.has(file.path)) continue;
    for (const term of file.declarations) {
      if (term.kind !== "term") continue;
      const [resultType] = rules(term.syntax, "valueExpression");
      if (!resultType) throw new Error(`Missing result type for term ${term.id}`);
      terms.push({ id: `result-membership:${term.id}`, name: term.segments.join("."), segments: term.segments, entry: file.path,
        scope: `For inputs admitted by the term parameters, the result belongs to ${render(resultType)}.` });
    }
  }
  return { projectRoot, moduleSources, entries: model.entries, terms };
}

/** Derive one result-membership obligation per term declared in the selected entries. */
export async function deriveResultMembershipPlan(options: ResultMembershipPlanOptions): Promise<readonly VerificationObligation[]> {
  const { bindings = {} } = options;
  const { projectRoot, moduleSources, entries, terms } = await deriveTerms(options);
  const unused = new Set(Object.keys(bindings));
  const plan: VerificationObligation[] = terms.map(({ id, segments, entry, scope }) => {
    unused.delete(id);
    return { id, specification: { projectRoot, specification: entries, moduleSources, entry, target: segments },
      scope, bindings: Object.hasOwn(bindings, id) ? bindings[id] : [] };
  });
  if (unused.size) throw new TypeError(`Bindings target unknown obligations: ${[...unused].sort().join(", ")}`);
  validateVerificationPlan(plan);
  return plan;
}

/** Derive relation-workflow obligations and attach verifier bindings by term name. */
export async function deriveResultMembershipObligations(options: ResultMembershipObligationOptions): Promise<readonly ResultMembershipObligation[]> {
  const { bindings = {}, correspondence } = options;
  const { terms } = await deriveTerms(options);
  const unused = new Set(Object.keys(bindings));
  const obligations = terms.map(({ id, name, scope: statement }) => {
    const keys = [id, name].filter((key) => Object.hasOwn(bindings, key));
    if (keys.length > 1) throw new TypeError(`Bindings for ${name} are given more than once: ${keys.join(", ")}`);
    for (const key of keys) unused.delete(key);
    const described = typeof correspondence === "function" ? correspondence({ id, term: name, statement }) : correspondence;
    return { id, statement, ...(described ? { correspondence: described } : {}), bindings: keys.length ? bindings[keys[0]] : [] };
  });
  if (unused.size) throw new TypeError(`Bindings target unknown obligations: ${[...unused].sort().join(", ")}`);
  return obligations;
}
