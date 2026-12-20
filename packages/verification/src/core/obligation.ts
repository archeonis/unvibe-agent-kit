import type { VerificationSelection } from "@archeonis/unvibe-language";
import type { DeclarationReference } from "../specification/declaration-reference.ts";
import type { RefinementRuntime, VerificationRequest } from "../refinement/verification.ts";
import type { Refinement } from "../refinement/registration.ts";
import type { CheckObservation } from "./observation.ts";

export type ObligationOutcome = "passed" | "violation" | "inconclusive" | "not-run";
export type SemanticClaimBinding = Readonly<{
  judgment: VerificationSelection["judgment"];
  args?: VerificationSelection["args"];
  scope?: VerificationSelection["scope"];
}>;
export type ArtifactClaimBinding = (context: Readonly<{ projectRoot: string }>) => Promise<Readonly<{
  runtime: RefinementRuntime; refinement: Refinement; request: VerificationRequest;
}>>;
export type ObligationBinding = Readonly<{
  id: string;
  /** Tracked verifier inputs, such as the test file, harness and configuration. */
  files: readonly string[];
} & ({
  /** Implementation files this verifier exercises; defaults to the relation's subject. */
  subject?: readonly string[];
  selection?: CheckObservation;
  run: (context: Readonly<{ projectRoot: string }>) => ObligationOutcome | Promise<ObligationOutcome>;
  semantic?: never;
  artifact?: never;
} | {
  semantic: SemanticClaimBinding;
  artifact?: never;
  subject?: never;
  selection?: never;
  run?: never;
} | {
  artifact: ArtifactClaimBinding;
  semantic?: never;
  subject?: never;
  selection?: never;
  run?: never;
})>;
/**
 * `subject` states how the artifact's state is observed. `reference` and `comparison` are derived from the
 * declaration when an obligation has one; otherwise both must be given.
 */
export type ObligationCorrespondence = Readonly<{
  subject: string;
  reference?: string;
  comparison?: string;
}>;
export type ObligationKind = "verified" | "reasoned" | "semantic" | "artifact";
export type ObligationDefinition = Readonly<{
  id: string;
  statement: string;
  /**
   * `reasoned` obligations concern the specification itself (a term's body against its type, a refinement's
   * validity). They have no verifier: a review records that the reasoning was done against the declaration as it
   * is now. `verified` obligations relate the specification to code and are bound to verifiers.
   */
  kind?: ObligationKind;
  declaration?: DeclarationReference;
  correspondence?: ObligationCorrespondence;
  bindings?: readonly ObligationBinding[];
}>;
export type ObligationRelation = Readonly<{
  id: string;
  relation: string;
  /** The implementation's full extent. Files no binding exercises are reported as uncovered. */
  subject?: readonly string[];
  /** Reference files for obligations without a declaration. */
  reference?: readonly string[];
  obligations: readonly ObligationDefinition[];
}>;
export type ObligationReview = Readonly<{ relationId: string; obligationId: string; bindingId: string }>;
