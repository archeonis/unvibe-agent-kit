import { SemanticStop, type EvaluationOptions, type SemanticDiagnostic } from "../core/diagnostics.ts";
import { createHash } from "node:crypto";
import { compileExecutable } from "../scalar/compile-executable.ts";
import { loadedSourceSnapshot } from "../frontend/load.ts";
import { evaluateExecutable, evaluateRefinementCase, evaluationBudget } from "../scalar/evaluate-executable.ts";
import { indexedArgument, type Evaluation, type SemanticValue } from "../scalar/executable-model.ts";
import type { Span, Specification } from "../core/model.ts";

export type OracleProvenance = Readonly<{
  declarationId: string;
  evaluatorVersion: "v7-scalar-2";
  valueEncoding: "v7-scalars-js-1";
  modelDigest: string;
  files: readonly Readonly<{ file: string; sourceDigest: string }>[];
}>;
const oracleArities = new WeakMap<object, number>();
export type SpecificationOracle = Readonly<{
  kind: "ready";
  span: Span;
  provenance: OracleProvenance;
  evaluate: (values: readonly SemanticValue[], options?: EvaluationOptions) => Evaluation;
}> | SemanticDiagnostic;

function provenance(snapshotSpec: Specification | undefined, declarationId: string, span: Span): OracleProvenance | SemanticDiagnostic {
  if (!snapshotSpec) return { kind: "invalid-model", reason: "Source evidence requires an original model from loadSpecification", span };
  const spec = snapshotSpec;
  const files = [...spec.files].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const snapshot = [];
  for (const { path, sourceDigest, imports } of files) {
    if (sourceDigest === undefined) return { kind: "invalid-model", reason: `Missing loaded source identity for ${path}`, span };
    snapshot.push({ file: path, sourceDigest, imports: imports.map((entry) => entry.file) });
  }
  const evaluatorVersion = "v7-scalar-2";
  const valueEncoding = "v7-scalars-js-1";
  return Object.freeze({
    declarationId, evaluatorVersion, valueEncoding,
    files: Object.freeze(snapshot.map(({ file, sourceDigest }) => Object.freeze({ file, sourceDigest }))),
    modelDigest: createHash("sha256").update(JSON.stringify({ entries: [...spec.entries].sort(), snapshot })).digest("hex"),
  });
}

/** Derive a reusable oracle from a loaded membership or predicate declaration. */
export function createSpecificationOracle(spec: Specification, declarationId: string): SpecificationOracle {
  const snapshot = loadedSourceSnapshot(spec);
  const result = compileExecutable(snapshot ?? spec, declarationId);
  if (result.kind !== "compiled") return result;
  const { executable } = result;
  if (executable.kind !== "type" && executable.kind !== "predicate") {
    return { kind: "unsupported", reason: "An oracle requires a type membership or predicate claim", span: executable.span };
  }
  const source = provenance(snapshot, declarationId, executable.span);
  if ("kind" in source) return source;
  const oracle: SpecificationOracle = Object.freeze({ kind: "ready", provenance: source, span: executable.span,
    evaluate: (values: readonly SemanticValue[], options?: EvaluationOptions) => evaluateExecutable(executable, values, options) });
  oracleArities.set(oracle, executable.kind === "type" ? 1 : executable.params.length);
  return oracle;
}

export type AnalysisOptions = EvaluationOptions & Readonly<{ maxCases?: number }>;
type Counts = Record<SemanticDiagnostic["kind"], number>;
type Traversal = Readonly<{
  domainSize: number;
  maxCases: number;
  maxSteps?: number;
  maxIntegerBits?: number;
  visited: number;
  evaluated: number;
  complete: boolean;
  diagnostics: Readonly<Counts>;
  firstDiagnostic?: SemanticDiagnostic;
  provenance?: OracleProvenance;
}>;
export type ModelAnalysis = Traversal & Readonly<{
  accepted: number;
  rejected: number;
  witness?: readonly SemanticValue[];
  counterexample?: readonly SemanticValue[];
}>;
export type RefinementMembershipAnalysis = Traversal & Readonly<{
  outsideConcrete: number;
  preserved: number;
  violated: number;
  counterexample?: Readonly<{ concrete: SemanticValue; abstract: SemanticValue }>;
}>;

function traverse<T>(source: OracleProvenance | SemanticDiagnostic, span: Span, cases: readonly T[], options: AnalysisOptions,
  check: (candidate: T, budget: EvaluationOptions) => SemanticDiagnostic | undefined): Traversal {
  let maxCases = 0;
  let evaluation: EvaluationOptions | undefined;
  const diagnostics: Counts = { unsupported: 0, "invalid-model": 0, "evaluation-error": 0, exhausted: 0 };
  let firstDiagnostic: SemanticDiagnostic | undefined;
  let visited = 0;
  let evaluated = 0;
  let domainSize = 0;
  const record = (diagnostic: SemanticDiagnostic) => {
    diagnostics[diagnostic.kind]++;
    firstDiagnostic ??= diagnostic;
  };
  const inputError = (reason: string): SemanticDiagnostic => ({ kind: "evaluation-error", reason, span });
  try {
    // Read each option once and pass only the validated values to candidates.
    const budget = evaluationBudget(options);
    const { maxCases: maximum = 1_000 } = budget ? options : {};
    if (budget && Number.isSafeInteger(maximum) && maximum >= 1 && maximum <= 100_000) maxCases = maximum;
    const count = Array.isArray(cases) ? cases.length : undefined;
    if (count === undefined || !Number.isSafeInteger(count) || count < 0) record(inputError("Expected an array of cases"));
    else {
      domainSize = count;
      if (!budget) record(inputError("Invalid executable evaluation budget"));
      else if (!maxCases) record(inputError("Invalid case budget"));
      else if ("kind" in source) record(source);
      else {
        evaluation = Object.freeze({ maxSteps: budget.steps, maxIntegerBits: budget.integerBits });
        for (let index = 0; index < Math.min(domainSize, maxCases); index++) {
          visited++;
          try {
            const diagnostic = check(indexedArgument(cases, index, span), evaluation);
            if (diagnostic) record(diagnostic);
            else evaluated++;
          } catch (error) {
            record(error instanceof SemanticStop ? error.diagnostic : inputError("Unable to read or evaluate a case"));
          }
        }
      }
    }
  } catch {
    record(inputError("Unable to read the case array"));
  }
  return { domainSize, maxCases, ...evaluation, visited, evaluated, diagnostics,
    complete: firstDiagnostic === undefined && visited === domainSize,
    ...(firstDiagnostic ? { firstDiagnostic } : {}), ...("kind" in source ? {} : { provenance: source }) };
}

/** Analyze only the supplied finite list; exhaustion never stands for false. */
export function analyzeModel(oracle: SpecificationOracle, cases: readonly (readonly SemanticValue[])[], options: AnalysisOptions = {}): ModelAnalysis {
  let accepted = 0;
  let rejected = 0;
  let witness: readonly SemanticValue[] | undefined;
  let counterexample: readonly SemanticValue[] | undefined;
  const arity = oracleArities.get(oracle);
  const source = oracle.kind !== "ready" ? oracle : arity !== undefined ? oracle.provenance
    : { kind: "evaluation-error", reason: "Expected the original source-derived oracle, not a surrogate", span: oracle.span } as const;
  const summary = traverse(source, oracle.span, cases, options, (candidate, budget) => {
    if (oracle.kind !== "ready") return oracle;
    if (!Array.isArray(candidate)) return { kind: "evaluation-error", reason: "Expected a tuple of arguments", span: oracle.span };
    const count = candidate.length;
    if (count !== arity) {
      return { kind: "evaluation-error", reason: arity === undefined ? "Invalid argument tuple length" : `Expected ${arity} positional arguments`, span: oracle.span };
    }
    const tuple: SemanticValue[] = [];
    // Use one immutable snapshot for evaluation and evidence; never consult
    // a caller-supplied iterator or re-read a candidate after evaluation.
    for (let index = 0; index < count; index++) tuple.push(indexedArgument(candidate, index, oracle.span));
    Object.freeze(tuple);
    const result = oracle.evaluate(tuple, budget);
    if (result.kind !== "evaluated") return result;
    if (result.value === true) { accepted++; witness ??= tuple; }
    else if (result.value === false) { rejected++; counterexample ??= tuple; }
    else return { kind: "evaluation-error", reason: "Expected a truth or membership verdict", span: oracle.span };
  });
  return { ...summary, accepted, rejected, ...(witness === undefined ? {} : { witness }), ...(counterexample === undefined ? {} : { counterexample }) };
}

/** Check candidate-level range preservation, not full v7 refinement validity. */
export function analyzeRefinementMembership(spec: Specification, declarationId: string, cases: readonly SemanticValue[], options: AnalysisOptions = {}): RefinementMembershipAnalysis {
  const snapshot = loadedSourceSnapshot(spec);
  const result = compileExecutable(snapshot ?? spec, declarationId);
  const abstraction = result.kind === "compiled" && result.executable.kind === "abstraction" ? result.executable : undefined;
  const span = result.kind === "compiled" ? result.executable.span : result.span;
  const source = abstraction ? provenance(snapshot, declarationId, span)
    : result.kind !== "compiled" ? result
      : { kind: "unsupported", reason: "Expected a scalar refinement abstraction", span } as const;
  let outsideConcrete = 0;
  let preserved = 0;
  let violated = 0;
  let counterexample: RefinementMembershipAnalysis["counterexample"];
  const summary = traverse(source, span, cases, options, (concrete, budget) => {
    if (!abstraction) return { kind: "unsupported", reason: "Missing executable abstraction", span };
    const outcome = evaluateRefinementCase(abstraction, concrete, budget);
    if (outcome.kind === "outside-concrete") outsideConcrete++;
    else if (outcome.kind === "preserved") preserved++;
    else if (outcome.kind === "violation") {
      violated++;
      counterexample ??= { concrete, abstract: outcome.abstract };
    } else if ("reason" in outcome) return outcome;
  });
  return { ...summary, outsideConcrete, preserved, violated, ...(counterexample === undefined ? {} : { counterexample }) };
}
