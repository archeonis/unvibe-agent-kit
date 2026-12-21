import { resolve } from "node:path";
import { compileDeclaration, describeValue, pointsEqual, loadSpecification, findAstDeclaration, selectDeclaration,
  type DeclarationTarget, type EvaluationScope, type SemanticDiagnostic, type FormedDeclaration, type Point, type Specification } from "@archeonis/unvibe-language";

export type OracleOptions = Readonly<{
  projectRoot?: string;
  specification: string | readonly string[];
  moduleSources?: ReadonlyMap<string, string>;
  entry?: string;
  declaration: DeclarationTarget;
  scope?: EvaluationScope;
}>;
export type Verdict = Readonly<{ ok: true }> | Readonly<{ ok: false; reason: string }>;
export type OracleJudgment = "formation" | "admission" | "point" | "result-membership";
export type OracleDiagnostic = Readonly<{ declarationId: string; judgment: OracleJudgment; diagnostic: SemanticDiagnostic }>;
export class OracleError extends Error {
  readonly details?: OracleDiagnostic;
  constructor(message: string, options?: ErrorOptions & { details?: OracleDiagnostic }) {
    super(message, options);
    this.name = "OracleError";
    if (options?.details) this.details = options.details;
  }
}

export type PointOracle = Readonly<{
  name: string;
  parameters: FormedDeclaration["parameters"];
  resultSort: NonNullable<FormedDeclaration["resultSort"]>;
  admits(args: readonly Point[]): boolean;
  accepts(args: readonly Point[], observed: Point): boolean;
  expected(args: readonly Point[]): Point;
  judge(args: readonly Point[], observed: Point): Verdict;
}>;

function diagnostic(details: OracleDiagnostic): OracleError {
  const { span, kind, reason } = details.diagnostic;
  return new OracleError(`${span.file}:${span.start.line}:${span.start.column}: ${kind}: ${reason}`, { details });
}

/** Derive an exact oracle for a point contract in the executable fragment. */
export async function createPointOracle(options: OracleOptions): Promise<PointOracle> {
  const projectRoot = resolve(options.projectRoot ?? process.cwd());
  const spec = await loadSpecification({ ...options, projectRoot });
  return pointOracleFromSpecification(spec,options);
}

/** Derive from the immutable model that the workflow already fingerprinted. */
export function pointOracleFromSpecification(spec: Specification, options: Pick<OracleOptions,"declaration"|"entry"|"scope">): PointOracle {
  const { target } = selectDeclaration(spec, options.declaration, options.entry);
  const name = target.segments.join(".");
  if (findAstDeclaration(spec, target.id)?.result?.kind !== "point") {
    throw new OracleError(`${name}: a point oracle requires an explicit point contract`);
  }
  const formed = compileDeclaration(spec, target.id, undefined, options.scope, { onAcceptedPrerequisite: () => {} });
  const declarationId = target.id;
  const unwrap = <T extends { kind: string }>(result: T | SemanticDiagnostic, judgment: OracleJudgment): T => {
    if ("reason" in result) throw diagnostic({ declarationId, judgment, diagnostic: result });
    return result;
  };
  if (formed.kind !== "formed") throw diagnostic({ declarationId, judgment: "formation", diagnostic: formed });
  const { resultSort, parameters } = formed;
  if (resultSort === undefined) throw new OracleError(`${name}: missing result domain`);
  const admits: PointOracle["admits"] = (args) => unwrap(formed.admits(args), "admission").admitted;
  const accepts: PointOracle["accepts"] = (args, value) => unwrap(formed.accepts(args, value), "result-membership").member;
  const expected: PointOracle["expected"] = (args) => {
    const contract = unwrap(formed.verifyAnnotation(args), "point");
    if (!contract.satisfied) throw new OracleError(`${name}: the specification's own point violates its result contract`);
    if (contract.observation === undefined) throw new OracleError(`${name}: the specification did not produce a point`);
    return contract.observation;
  };
  return {
    name, parameters, resultSort, admits, accepts, expected,
    judge(args, observation) {
      const point = expected(args);
      if (!accepts(args, observation)) return { ok: false, reason: `the result ${describeValue(observation)} does not belong to the result domain` };
      let equal: boolean;
      try { equal = pointsEqual(point, observation); }
      catch (error) { throw new OracleError(`${name}: point comparison unavailable`, { cause: error }); }
      if (!equal) return { ok: false, reason: `the result ${describeValue(observation)} differs from the specification's ${describeValue(point)}` };
      return { ok: true };
    },
  };
}
