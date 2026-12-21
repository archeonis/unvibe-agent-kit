import { selectDeclaration, type DeclarationTarget } from "../frontend/resolve.ts";
import type { Specification } from "../core/model.ts";
import { compileDeclaration, identifyScope, withAnnotationPrerequisites, type EvaluationScope, type ScopeEvidence, type AnnotationPrerequisite } from "./scalar.ts";
import { describeValue, type Point } from "../core/values.ts";
import type { SemanticDiagnostic } from "../core/diagnostics.ts";

/** Bump when selected-judgment behavior changes, independent of point encoding. */
export const semanticEvaluatorRevision = "unvibe-evaluator-v22";

export type VerificationSelection = Readonly<{
  target: DeclarationTarget;
  entry?: string;
  args?: readonly Point[];
  scope?: EvaluationScope;
  judgment: "truth" | "inhabitation" | "point-contract" | "inclusion-contract";
}>;
export type VerificationReport = Readonly<{
  declarationId: string;
  judgment: VerificationSelection["judgment"];
  status: "verified" | "refuted" | "undefined" | "incomplete" | "invalid" | "fault";
  scope?: ScopeEvidence;
  diagnostic?: SemanticDiagnostic;
  observation?: string;
  prerequisites?: readonly AnnotationPrerequisite[];
  /** This judgment is for the supplied arguments and applicable scope, not an unbounded proof. */
  basis: "selected-valuation";
}>;

/** Observe an explicitly selected claim, never an implicit assertion over the graph. */
export function verifySelection(spec: Specification, selection: VerificationSelection): VerificationReport {
  const { target } = selectDeclaration(spec, selection.target, selection.entry);
  const { judgment, args = [], scope } = selection;
  const base = { declarationId: target.id, judgment, basis: "selected-valuation" as const };
  const failure = (diagnostic: SemanticDiagnostic): VerificationReport => ({ ...base, diagnostic,
    status: diagnostic.kind === "undefined" ? "undefined"
      : diagnostic.kind === "incomplete" || diagnostic.kind === "exhausted" || diagnostic.kind === "unsupported" ? "incomplete"
      : diagnostic.kind === "execution-fault" ? "fault" : "invalid" });
  const prerequisites = new Map<string, AnnotationPrerequisite>();
  return withAnnotationPrerequisites((premise) => { prerequisites.set(JSON.stringify(premise), premise); }, evaluate, spec);
  function evaluate(): VerificationReport {
    const formed = compileDeclaration(spec, target.id, undefined, scope);
    if (formed.kind !== "formed") return failure(formed);
    const report = (passed: boolean, evidence?: ScopeEvidence, observation?: string): VerificationReport => ({ ...base,
      status: passed ? "verified" : "refuted", ...(evidence ? { scope: evidence } : {}), ...(observation !== undefined ? { observation } : {}), ...(prerequisites.size ? { prerequisites: [...prerequisites.values()] } : {}) });
    if (judgment === "inhabitation") {
      const result = formed.inhabits(args);
      return result.kind === "inhabitation" ? report(result.inhabited, result.scope) : failure(result);
    }
    // Only the operations that enumerate a carrier require completeness.
    // An actual judgment can still resolve, but incomplete scope is not evidence.
    let evidence: ScopeEvidence | undefined;
    try {
      if (scope) {
        const supplied = identifyScope(scope);
        if (scope.completeness !== "incomplete") evidence = supplied;
      }
    }
    catch { return failure({ kind: "evaluation-error", reason: "Cannot identify the selected scope", span: target.syntax.span }); }
    if (judgment === "truth") {
      const result = formed.truth(args);
      return result.kind === "truth" ? report(result.value, evidence) : failure(result);
    }
    const annotationKind = judgment === "point-contract" ? "point" : "inclusion";
    if (formed.annotationKind !== annotationKind) return failure({ kind: "invalid-model", reason: `Selection requires a ${annotationKind} result annotation`, span: target.syntax.span });
    const result = formed.verifyAnnotation(args);
    if (result.kind !== "contract") return failure(result);
    const observed = result.witness !== undefined ? result.witness : result.observation;
    return report(result.satisfied, evidence, observed !== undefined ? describeValue(observed) : undefined);
  }
}
