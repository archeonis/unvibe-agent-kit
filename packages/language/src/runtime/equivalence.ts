import { SpecificationError } from "../core/model.ts";
import type { Point } from "../core/values.ts";
import { resolveModelDescriptor, type DescriptorRef, type ResolvedModel } from "./model.ts";
import { identifyScope, withAnnotationPrerequisites, type AnnotationPrerequisite, type EvaluationScope, type ScopeEvidence } from "./scalar.ts";

export type ScopedComparison = Readonly<{
  judgment: "inclusion" | "equivalence";
  left: Readonly<{ model: ResolvedModel; descriptor: DescriptorRef }>;
  right: Readonly<{ model: ResolvedModel; descriptor: DescriptorRef }>;
  scope?: EvaluationScope;
}>;
export type ScopedComparisonResult =
  | Readonly<{ status: "verified"; scope: ScopeEvidence; prerequisites: readonly AnnotationPrerequisite[] }>
  | Readonly<{ status: "refuted"; scope: ScopeEvidence; witness: Point; direction: "left-only" | "right-only"; prerequisites: readonly AnnotationPrerequisite[] }>
  | Readonly<{ status: "incomplete" | "invalid" | "execution-fault"; reason: string }>;

/** Compare extensions in an explicit carrier. This does not change structural equality or singleton annotation checks. */
export function compareScopedDescriptors(request: ScopedComparison): ScopedComparisonResult {
  const { scope, judgment } = request;
  if (judgment !== "inclusion" && judgment !== "equivalence") return { status: "invalid", reason: "Unknown comparison judgment" };
  if (!scope) return { status: "incomplete", reason: "Descriptor comparison requires an explicit complete carrier" };
  let evidence: ScopeEvidence;
  try { evidence = identifyScope(scope); }
  catch { return { status: "invalid", reason: "Invalid comparison scope" }; }
  if (scope.completeness === "incomplete") return { status: "incomplete", reason: "Descriptor comparison requires an explicit complete carrier" };
  if (scope.carrier.items.length > 10_000) return { status: "incomplete", reason: "Descriptor comparison carrier exceeds its work budget" };
  const prerequisites = new Map<string, AnnotationPrerequisite>();
  const observe = <T>(model: ResolvedModel, evaluate: () => T): T =>
    withAnnotationPrerequisites((premise) => { prerequisites.set(JSON.stringify(premise), premise); }, evaluate, model.specification);
  return compare(scope);

  function compare(scope: EvaluationScope): ScopedComparisonResult {
    try {
      const resolve = ({model, descriptor}: ScopedComparison["left"]) => observe(model, () => resolveModelDescriptor(model, descriptor, scope));
      const left = resolve(request.left), right = resolve(request.right);
      for (const [handle, model] of [[left, request.left.model], [right, request.right.model]] as const) {
        const admission = observe(model, handle.admits);
        if (admission.kind === "execution-fault") return {status: "execution-fault", reason: admission.reason};
        if (admission.kind === "incomplete" || admission.kind === "unsupported" || admission.kind === "exhausted" || admission.kind === "undefined") return {status: "incomplete", reason: admission.reason};
        if (admission.kind !== "admission" || !admission.admitted) return {status: "invalid", reason: "Inadmissible descriptor comparison arguments"};
        const formation = observe(model, () => handle.defines("scoped"));
        if (formation.kind !== "defined") return { status: formation.kind === "execution-fault" ? "execution-fault" :
          formation.kind === "invalid-model" || formation.kind === "evaluation-error" ? "invalid" : "incomplete", reason: formation.reason };
      }
      let undecided = false;
      for (const witness of scope.carrier.items) {
        const a = observe(request.left.model, () => left.member(witness, "scoped"));
        if (request.judgment === "inclusion" && a.kind === "membership" && !a.member) continue;
        const b = observe(request.right.model, () => right.member(witness, "scoped"));
        for (const value of [a, b]) {
          if (value.kind === "execution-fault") return {status: "execution-fault", reason: value.reason};
          if (value.kind === "invalid-model" || value.kind === "evaluation-error") return {status: "invalid", reason: value.reason};
        }
        if (a.kind !== "membership" || b.kind !== "membership") {
          // A known right-hand member does not discharge an unresolved
          // left-hand membership judgment or its recursive prerequisites.
          undecided = true;
        } else if (a.member !== b.member && (a.member || request.judgment === "equivalence")) {
          return { status: "refuted", scope: evidence, witness, direction: a.member ? "left-only" : "right-only", prerequisites: [...prerequisites.values()] };
        }
      }
      return undecided ? { status: "incomplete", reason: "At least one relevant membership judgment was inconclusive" }
        : { status: "verified", scope: evidence, prerequisites: [...prerequisites.values()] };
    } catch (error) {
      if (error instanceof SpecificationError || error instanceof TypeError) return { status: "invalid", reason: error.message };
      return { status: "execution-fault", reason: "Descriptor comparison failed" };
    }
  }
}
