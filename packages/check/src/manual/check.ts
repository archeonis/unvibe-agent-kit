import { resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { findAstTarget, loadSpecification, selectDeclaration, type AstDeclaration, type AstModule, type Declaration, type DeclarationSelection, type Specification } from "@archeonis/unvibe-language";
import { observed, type CheckObservation } from "../core/observation.ts";
import { fingerprintSelection, isSpecificationFingerprint, type SpecificationBinding } from "../specification/specification-fingerprint.ts";

export type { CheckObservation } from "../core/observation.ts";
const methods = ["consistency", "exhaustive", "property", "model", "refinement", "architecture", "metric", "regression"] as const;
const oracles = ["specification", "independent-model", "structural-rule"] as const;
const origins = ["manual", "interpreted", "generated", "unknown"] as const;
export type VerificationMethod = typeof methods[number];
export type VerificationOracle = typeof oracles[number];
export type OracleOrigin = typeof origins[number];

type ClaimMetadata = Readonly<{
  /** Caller label, not a clause resolved by check. */
  claimId?: string;
  oracleOrigin?: OracleOrigin;
  /** Actual runner-supplied scope; not inferred from the declared scope. */
  observationScope?: unknown;
}>;

export type CheckDefinition = SpecificationBinding & ClaimMetadata & Readonly<{
  obligationId?: string;
  method: VerificationMethod;
  scope: unknown;
  oracle: VerificationOracle;
  regressionId?: string;
  /** Optional marker captured after reviewing the test against this specification. */
  reviewedSpecificationFingerprint?: string;
}>;

export type CheckContext = Readonly<{ spec: Specification; target: Declaration; targetAst: AstDeclaration | AstModule }>;
export type CheckCallback = (context: CheckContext) => void | Promise<void>;
type Observation = (context: CheckContext) => CheckObservation | Promise<CheckObservation>;
export type CheckObservations = Readonly<{
  expected: Observation;
  specification?: Observation;
  actual: Observation;
}>;

type ComparisonStage = "specification" | "actual";
export type CheckFailure =
  | { kind: "setup"; stage: "definition" | "load" | "selection" }
  | { kind: "setup"; stage: "freshness"; entry: string; targetId: string; reviewedFingerprint: string; currentFingerprint: string }
  | { kind: "execution"; stage: "callback" | "expected" | ComparisonStage | "report" }
  | { kind: "mismatch"; stage: ComparisonStage; expected: CheckObservation; observed: CheckObservation };

export type CheckReport = ClaimMetadata & Readonly<{
  entry: string;
  targetId: string;
  method: VerificationMethod;
  oracle: VerificationOracle;
  scope: unknown;
  obligationId?: string;
  regressionId?: string;
  outcome: { kind: "passed" }
    | { kind: "execution"; stage: "callback" | "expected" | ComparisonStage }
    | { kind: "mismatch"; stage: ComparisonStage };
}>;
export type CheckOptions = Readonly<{ onReport?: (report: CheckReport) => void | Promise<void> }>;

function renderScope(scope: unknown): string {
  try {
    return JSON.stringify(scope) ?? "<not JSON>";
  } catch {
    return "<not JSON>";
  }
}

function errorDetail(cause: unknown): string {
  try {
    const message = cause instanceof Error ? cause.message : undefined;
    return typeof message === "string" ? `: ${message}` : "";
  } catch { return ""; }
}

export class CheckError extends Error {
  constructor(readonly failure: CheckFailure, readonly definition: CheckDefinition, cause: unknown, details: Partial<CheckDefinition> = definition) {
    const target = typeof details?.target === "string" ? details.target : renderScope(details?.target);
    super([
      `Unvibe check failed: ${target}`,
      `specification=${typeof details?.specification === "string" ? details.specification : renderScope(details?.specification)}`,
      `method=${typeof details?.method === "string" ? details.method : renderScope(details?.method)}`,
      `oracle=${typeof details?.oracle === "string" ? details.oracle : renderScope(details?.oracle)}`,
      `scope=${renderScope(details?.scope)}`,
      `${failure.kind}/${failure.stage}${errorDetail(cause)}`,
    ].join("; "), { cause });
    this.name = "CheckError";
  }
}

/** Run one test linked to a declaration, without workflow or runner state. */
export async function check(definition: CheckDefinition, predicate: CheckCallback | CheckObservations, options: CheckOptions = {}): Promise<void> {
  let details: Partial<CheckDefinition> = {};
  const fail = (failure: CheckFailure, cause: unknown) => {
    const diagnostic = { ...details };
    // Error-only context must not turn a successful unreported check into
    // a failing one, or replace the original error if a getter throws.
    for (const key of ["target", "oracle", "scope"] as const) {
      if (key in diagnostic) continue;
      try { Object.assign(diagnostic, { [key]: definition?.[key] }); } catch { /* Optional context. */ }
    }
    return new CheckError(failure, definition, cause, diagnostic);
  };
  let validated: CheckCallback | CheckObservations;
  let reviewedFingerprint: string | undefined;
  try {
    if (!definition || (typeof definition !== "object" && typeof definition !== "function")) {
      throw new TypeError("Expected a check definition with configuration properties");
    }
    const { method } = definition;
    details = { method };
    if (!methods.includes(method)) throw new TypeError("Unknown verification method");
    if (!options || (typeof options !== "object" && typeof options !== "function")) throw new TypeError("Expected check options with configuration properties");
    if (method === "regression") {
      const { regressionId } = definition;
      if (typeof regressionId !== "string" || !regressionId) throw new TypeError("Regression check requires regressionId");
    }
    reviewedFingerprint = definition.reviewedSpecificationFingerprint;
    if (reviewedFingerprint !== undefined && !isSpecificationFingerprint(reviewedFingerprint)) {
      throw new TypeError("reviewedSpecificationFingerprint must be a fingerprint from readSpecificationFingerprint()");
    }
    if (typeof predicate === "function") validated = predicate;
    else {
      if (!predicate || typeof predicate !== "object") {
        throw new TypeError("Expected a check callback or structured observations");
      }
      // Loading and selection can install observation functions. Resolve
      // each property only when its original execution stage is reached.
      validated = predicate;
    }
  } catch (error) {
    throw fail({ kind: "setup", stage: "definition" }, error);
  }
  let spec: Specification;
  try {
    const projectRoot = resolve(definition.projectRoot ?? process.cwd());
    const specification = definition.specification;
    details = { ...details, specification };
    spec = await loadSpecification({ projectRoot, specification, moduleSources: definition.moduleSources });
  } catch (error) {
    throw fail({ kind: "setup", stage: "load" }, error);
  }
  let selection: DeclarationSelection;
  let targetAst: CheckContext["targetAst"];
  let currentFingerprint: string | undefined;
  try {
    // A loader may update the caller's selection. Preserve the baseline
    // timing and keep the resolved identity stable once the check starts.
    const target = definition.target;
    details = { ...details, target };
    selection = selectDeclaration(spec, target, definition.entry);
    const ast = findAstTarget(spec, selection.target.id);
    if (!ast) throw new TypeError(`Missing AST target ${selection.target.id}`);
    targetAst = ast;
    if (reviewedFingerprint !== undefined) currentFingerprint = fingerprintSelection(spec, selection);
  } catch (error) {
    throw fail({ kind: "setup", stage: "selection" }, error);
  }
  const { entry, target } = selection;
  const targetId = target.id;
  if (reviewedFingerprint !== undefined && currentFingerprint !== undefined && reviewedFingerprint !== currentFingerprint) {
    throw fail({ kind: "setup", stage: "freshness", entry, targetId, reviewedFingerprint, currentFingerprint },
      new Error(`Specification changed for ${targetId} from ${JSON.stringify(entry)} (reviewed ${reviewedFingerprint}, current ${currentFingerprint}). Review the test against the current specification before updating the marker.`));
  }
  const context = { spec, target, targetAst };
  let report: ((outcome: CheckReport["outcome"]) => void | Promise<void>) | undefined;
  try {
    const onReport = options.onReport;
    if (onReport !== undefined && typeof onReport !== "function") throw new TypeError("onReport must be a function");
    if (onReport) {
      const { method, oracle, scope, obligationId, regressionId, claimId, oracleOrigin } = definition;
      details = { ...details, method, oracle, scope };
      if (!methods.includes(method)) throw new TypeError("Unknown verification method");
      if (!oracles.includes(oracle)) throw new TypeError("Unknown verification oracle");
      if (oracleOrigin !== undefined && !origins.includes(oracleOrigin)) throw new TypeError("Unknown oracle origin");
      for (const [key, label] of Object.entries({ claimId, obligationId, regressionId })) {
        if (label !== undefined && typeof label !== "string") throw new TypeError(`${key} must be a string`);
      }
      // The regression gate ran at setup. A re-read here supplies optional
      // report metadata, not a second gate on executing the callback.
      report = (outcome) => {
        const { observationScope } = definition;
        return onReport({
          entry, targetId, method, oracle, scope,
          ...(obligationId === undefined ? {} : { obligationId }),
          ...(regressionId === undefined ? {} : { regressionId }),
          ...(claimId === undefined ? {} : { claimId }),
          ...(oracleOrigin === undefined ? {} : { oracleOrigin }),
          ...(observationScope === undefined ? {} : { observationScope }),
          outcome,
        });
      };
    }
  } catch (error) {
    throw fail({ kind: "setup", stage: "definition" }, error);
  }
  if (!report) return execute(validated, context, fail);
  try {
    await execute(validated, context, fail);
  } catch (error) {
    if (error instanceof CheckError) {
      const { kind, stage } = error.failure;
      if (kind !== "setup" && stage !== "report") {
        try {
          await report(kind === "mismatch" ? { kind: "mismatch", stage } : { kind: "execution", stage });
        } catch (reportError) {
          throw new AggregateError([error, fail({ kind: "execution", stage: "report" }, reportError)], error.message, { cause: error });
        }
      }
    }
    throw error;
  }
  try {
    await report({ kind: "passed" });
  } catch (error) {
    throw fail({ kind: "execution", stage: "report" }, error);
  }
}

async function execute(
  predicate: CheckCallback | CheckObservations, context: CheckContext,
  fail: (failure: CheckFailure, cause: unknown) => CheckError,
): Promise<void> {
  if (typeof predicate === "function") {
    try {
      await predicate(context);
    } catch (error) {
      throw fail({ kind: "execution", stage: "callback" }, error);
    }
    return;
  }
  const readObservation = <K extends "expected" | ComparisonStage>(stage: K): CheckObservations[K] => {
    try { return predicate[stage]; }
    catch (error) { throw fail({ kind: "execution", stage }, error); }
  };
  const observe = async (stage: "expected" | ComparisonStage, observation: Observation | undefined) => {
    try {
      if (typeof observation !== "function") throw new TypeError(`${stage} must be an observation function`);
      return observed(await observation(context));
    } catch (error) {
      throw fail({ kind: "execution", stage }, error);
    }
  };
  const expectedObservation = readObservation("expected");
  if (typeof expectedObservation !== "function") {
    throw fail({ kind: "setup", stage: "definition" }, new TypeError("Structured checks require an expected observation function"));
  }
  const expected = await observe("expected", expectedObservation);
  const compare = async (stage: ComparisonStage, observation: Observation | undefined) => {
    const actual = await observe(stage, observation);
    if (!isDeepStrictEqual(actual, expected)) {
      throw fail({ kind: "mismatch", stage, expected, observed: actual },
        new Error(`Expected ${JSON.stringify(expected)}, observed ${JSON.stringify(actual)}`));
    }
  };
  // Preserve both legacy reads for a present observer and do not yield
  // when it is absent. Undefined is absence; other nonfunctions are errors.
  const specificationProbe = readObservation("specification");
  if (specificationProbe !== undefined) {
    if (typeof specificationProbe !== "function") {
      throw fail({ kind: "execution", stage: "specification" }, new TypeError("specification must be an observation function"));
    }
    await compare("specification", readObservation("specification"));
  }
  await compare("actual", readObservation("actual"));
}
