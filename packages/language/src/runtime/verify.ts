import { selectDeclaration, type DeclarationTarget } from "../frontend/resolve.ts";
import type { Specification } from "../core/model.ts";
import { compileDeclaration, identifyScope, type EvaluationScope, type ScopeEvidence } from "./scalar.ts";
import { describeValue, type Point } from "../core/values.ts";
import type { SemanticDiagnostic } from "../core/diagnostics.ts";

/** Bump when selected-judgment behavior changes, independent of point encoding. */
export const semanticEvaluatorRevision = "unvibe-evaluator-v1";

export type VerificationSelection = Readonly<{
  target: DeclarationTarget;
  entry?: string;
  args?: readonly Point[];
  scope?: EvaluationScope;
  judgment: "truth" | "inhabitation" | "point-contract";
}>;
export type VerificationReport = Readonly<{
  declarationId: string;
  judgment: VerificationSelection["judgment"];
  status: "verified" | "refuted" | "undefined" | "incomplete" | "invalid" | "fault";
  scope?: ScopeEvidence;
  diagnostic?: SemanticDiagnostic;
  observation?: string;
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
  const formed = compileDeclaration(spec, target.id, undefined, scope);
  if (formed.kind !== "formed") return failure(formed);
  const report = (passed: boolean, evidence?: ScopeEvidence, observation?: string): VerificationReport => ({ ...base,
    status: passed ? "verified" : "refuted", ...(evidence ? { scope: evidence } : {}), ...(observation !== undefined ? { observation } : {}) });
  if (judgment === "inhabitation") {
    const result = formed.inhabits(args);
    return result.kind === "inhabitation" ? report(result.inhabited, result.scope) : failure(result);
  }
  if (scope?.completeness === "incomplete") return failure({ kind: "incomplete", reason: "The declared carrier is incomplete", span: target.syntax.span });
  let evidence: ScopeEvidence | undefined;
  try { if (scope) evidence = identifyScope(scope); }
  catch { return failure({ kind: "evaluation-error", reason: "Cannot identify the selected scope", span: target.syntax.span }); }
  if (judgment === "truth") {
    const result = formed.truth(args);
    return result.kind === "truth" ? report(result.value, evidence) : failure(result);
  }
  if (formed.resultSort === undefined) return failure({ kind: "invalid-model", reason: "Point contract selection requires a result annotation", span: target.syntax.span });
  const value = formed.point(args);
  if (value.kind !== "point") return failure(value);
  const accepted = formed.accepts(args, value.value);
  return accepted.kind === "membership" ? report(accepted.member, evidence, describeValue(value.value)) : failure(accepted);
}
