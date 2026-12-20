import { encodePoint } from "@archeonis/unvibe-language";
import type { Refinement, RefinementDeclaration } from "./registration.ts";
import type { RefinementRuntime, VerificationRequest, VerificationResult } from "./verification.ts";

export type RefinementProject = Readonly<{
  runtime: RefinementRuntime;
  refinements: readonly Readonly<{ declaration: RefinementDeclaration; request: VerificationRequest }>[];
}>;
export type RefinementProjectFactory = (context: Readonly<{ projectRoot: string }>) => RefinementProject | Promise<RefinementProject>;

/** Typed configuration for an explicitly trusted host program, not a DSL import. */
export const defineRefinementProject = (factory: RefinementProjectFactory): RefinementProjectFactory => factory;

export function describeRefinement(refinement: Refinement) {
  const { declaration, digest, obligations } = refinement;
  const { concrete } = declaration;
  return { id: declaration.id, digest, status: "registered" as const, model: declaration.claim.model,
    family: declaration.claim.family, concrete: concrete.kind === "artifact" ? { ...concrete.artifact, target: concrete.adapter.target } : { model: concrete.descriptor.model },
    obligations };
}

/** JSON-facing verification report. Point envelopes can be decoded independently. */
export function verificationJSON(result: VerificationResult) {
  const { evidence, coverage, ...raw } = result;
  const { counterexample, ...verdict } = raw as typeof raw & { counterexample?: import("@archeonis/unvibe-language").Point };
  return {
    ...verdict,
    ...(counterexample !== undefined ? { counterexample: encodePoint(counterexample) } : {}),
    ...(evidence ? { evidence: { ...evidence, observations: evidence.observations.map((observation) => ({
      ...observation, input: encodePoint(observation.input), ...("concrete" in observation ? { concrete: encodePoint(observation.concrete) } : {}),
    })) } } : {}),
    ...(coverage ? { coverage: { ...coverage, attempted: coverage.attempted.map(encodePoint), completed: coverage.completed.map(encodePoint),
      missing: coverage.missing.map(encodePoint) } } : {}),
  };
}
