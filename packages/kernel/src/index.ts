export { challenge, type ChallengeDefinition, type ChallengeOptions, type ChallengeResult } from "./manual/challenge.ts";
export { check, CheckError } from "./manual/check.ts";
export type {
  CheckCallback, CheckContext, CheckDefinition, CheckFailure, CheckObservation, CheckObservations,
  CheckOptions, CheckReport, OracleOrigin, VerificationMethod, VerificationOracle,
} from "./manual/check.ts";
export { readSpecificationFingerprint, type SpecificationBinding } from "./specification/specification-fingerprint.ts";
export { expandTrackedPaths } from "./core/tracked-paths.ts";
export { createPointOracle, OracleError, type OracleOptions, type OracleDiagnostic, type OracleJudgment, type PointOracle, type Verdict } from "./specification/point-oracle.ts";
export * from "@archeonis/unvibe-language";

export { RefinementError, type RefinementErrorCode, type ArtifactRef, type AdapterRef, type Endpoint, type ClaimArgument,
  type EvidenceSlot, type ClaimTemplate, type RefinementDeclaration, type EndpointOperand, type ClaimRoles, type TrustedClaim,
  type Refinement, type SlotValue, type InstantiatedClaim } from "./refinement/registration.ts";
export * from "./refinement/verification.ts";
export { pinnedArtifact } from "./refinement/pinned-verifier.ts";
export * from "./refinement/node-acquisition.ts";
export * from "./refinement/project.ts";
export * from "./refinement/binding.ts";
export * from "./refinement/binding-plan.ts";
export * from "./refinement/verifier-kernel.ts";
export type { TraceCoverageAuthority, TraceSampling } from "./refinement/concrete-traces.ts";
export * from "./refinement/semantic-verifier.ts";
export * from "./refinement/verifier-state.ts";
export type { PointObserver } from "./observation.ts";

export { validateProject as validate } from "@archeonis/unvibe-language";
export { generateSutContract } from "./refinement/generate-sut.ts";
export { generate, listGenerators, type GenerateOptions } from "./generation/generate.ts";
export { verify, type VerifyOptions } from "./refinement/verify-project.ts";
export { intentDecisionsFile, parseIntentDecisions, readIntentDecisions, resolveIntentDecisions,
  type IntentApproval, type IntentDecision, type IntentDecisions, type IntentLink, type IntentLinkResolution } from "./intent/decisions.ts";
export { inspectIntentEvidence, type IntentEvidenceOptions } from "./intent/evidence.ts";
export type { IntentRetirement, IntentReview } from "./intent/decisions.ts";
export { ChallengeQueryError, parseChallengeQuery, readChallengeQuery, resolveChallengeQuery,
  type ChallengeQuery } from "./challenge/query.ts";
export { challengeWitnessByteLimit, readChallengeWitnesses, replayChallenge, searchChallenge,
  type ChallengeEdge, type ChallengeEvent, type ChallengeTrace, type ChallengeWitnessPair } from "./challenge/traces.ts";
export { compareChallengeModel } from "./challenge/compare.ts";
export { obligationSurfacesFile, parseObligationSurfaces, type ObligationSurfaces, type ObligationSurface,
  type DerivationScope, type DerivedJudgment, type ObligationWaiver } from "./obligations/config.ts";
export { type DerivedCandidate } from "./obligations/plan.ts";
