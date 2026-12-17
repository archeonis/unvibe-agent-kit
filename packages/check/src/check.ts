import { resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { loadSpecification, selectDeclaration, type Declaration, type DeclarationSelection, type DeclarationTarget, type Specification } from "@archeonis/unvibe-language";
import { observed, type CheckObservation } from "./observation.ts";

export type { CheckObservation } from "./observation.ts";
export type VerificationMethod = "consistency" | "exhaustive" | "property" | "model" | "refinement" | "architecture" | "metric" | "regression";
export type VerificationOracle = "specification" | "independent-model" | "structural-rule";

export type CheckDefinition = Readonly<{
  obligationId?: string;
  specification: string | readonly string[];
  moduleSources?: ReadonlyMap<string, string>;
  entry?: string;
  target: DeclarationTarget;
  method: VerificationMethod;
  scope: unknown;
  oracle: VerificationOracle;
  regressionId?: string;
  projectRoot?: string;
}>;

export type CheckContext = Readonly<{ spec: Specification; target: Declaration }>;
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
  | { kind: "execution"; stage: "callback" | "expected" | ComparisonStage | "report" }
  | { kind: "mismatch"; stage: ComparisonStage; expected: CheckObservation; observed: CheckObservation };

export type CheckReport = Readonly<{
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

export class CheckError extends Error {
  constructor(readonly failure: CheckFailure, readonly definition: CheckDefinition, cause: unknown) {
    const target = typeof definition.target === "string" ? definition.target : JSON.stringify(definition.target);
    super([
      `Unvibe check failed: ${target}`,
      `specification=${typeof definition.specification === "string" ? definition.specification : JSON.stringify(definition.specification)}`,
      `method=${definition.method}`,
      `oracle=${definition.oracle}`,
      `scope=${renderScope(definition.scope)}`,
      `${failure.kind}/${failure.stage}${cause instanceof Error ? `: ${cause.message}` : ""}`,
    ].join("; "), { cause });
    this.name = "CheckError";
  }
}

/** Run one test linked to a declaration, without workflow or runner state. */
export async function check(definition: CheckDefinition, predicate: CheckCallback | CheckObservations, options: CheckOptions = {}): Promise<void> {
  const fail = (failure: CheckFailure, cause: unknown) => new CheckError(failure, definition, cause);
  if (definition.method === "regression" && !definition.regressionId) {
    throw fail({ kind: "setup", stage: "definition" }, new Error("Regression check requires regressionId"));
  }
  let spec: Specification;
  try {
    const projectRoot = resolve(definition.projectRoot ?? process.cwd());
    spec = await loadSpecification({ projectRoot, specification: definition.specification, moduleSources: definition.moduleSources });
  } catch (error) {
    throw fail({ kind: "setup", stage: "load" }, error);
  }
  let selection: DeclarationSelection;
  try {
    selection = selectDeclaration(spec, definition.target, definition.entry);
  } catch (error) {
    throw fail({ kind: "setup", stage: "selection" }, error);
  }
  const context = { spec, target: selection.target };
  const onReport = options.onReport;
  if (!onReport) return execute(predicate, context, fail);

  const { method, oracle, scope, obligationId, regressionId } = definition;
  const report = (outcome: CheckReport["outcome"]) => onReport({
    entry: selection.entry, targetId: selection.target.id, method, oracle, scope,
    ...(obligationId === undefined ? {} : { obligationId }),
    ...(regressionId === undefined ? {} : { regressionId }), outcome,
  });
  try {
    await execute(predicate, context, fail);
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
  const observe = async (stage: "expected" | ComparisonStage, observation: Observation) => {
    try {
      return observed(await observation(context));
    } catch (error) {
      throw fail({ kind: "execution", stage }, error);
    }
  };
  const expected = await observe("expected", predicate.expected);
  const compare = async (stage: ComparisonStage, observation: Observation) => {
    const actual = await observe(stage, observation);
    if (!isDeepStrictEqual(actual, expected)) {
      throw fail({ kind: "mismatch", stage, expected, observed: actual },
        new Error(`Expected ${JSON.stringify(expected)}, observed ${JSON.stringify(actual)}`));
    }
  };
  if (predicate.specification) await compare("specification", predicate.specification);
  await compare("actual", predicate.actual);
}
