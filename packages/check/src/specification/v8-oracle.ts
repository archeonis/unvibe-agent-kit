import { resolve } from "node:path";
import { compileV8Declaration, describeValue, loadSpecification, rules, selectDeclaration,
  type DeclarationTarget, type SemanticDiagnostic, type V8FormedDeclaration, type V8ScalarPoint } from "@archeonis/unvibe-language";

export type OracleOptions = Readonly<{
  projectRoot?: string;
  specification: string | readonly string[];
  moduleSources?: ReadonlyMap<string, string>;
  entry?: string;
  declaration: DeclarationTarget;
}>;
export type Verdict = Readonly<{ ok: true }> | Readonly<{ ok: false; reason: string }>;
export class OracleError extends Error {
  constructor(message: string, options?: ErrorOptions) { super(message, options); this.name = "OracleError"; }
}

export type V8PointOracle = Readonly<{
  name: string;
  parameters: V8FormedDeclaration["parameters"];
  resultSort: NonNullable<V8FormedDeclaration["resultSort"]>;
  admits(args: readonly V8ScalarPoint[]): boolean;
  accepts(args: readonly V8ScalarPoint[], observed: V8ScalarPoint): boolean;
  expected(args: readonly V8ScalarPoint[]): V8ScalarPoint;
  judge(args: readonly V8ScalarPoint[], observed: V8ScalarPoint): Verdict;
}>;

function diagnostic(error: SemanticDiagnostic): OracleError {
  const { span, kind, reason } = error;
  return new OracleError(`${span.file}:${span.start.line}:${span.start.column}: ${kind}: ${reason}`);
}
function unwrap<T extends { kind: string }>(result: T | SemanticDiagnostic): T {
  if ("reason" in result) throw diagnostic(result);
  return result;
}

/** Derive an exact oracle for a v8 point contract in the executable scalar fragment. */
export async function createV8PointOracle(options: OracleOptions): Promise<V8PointOracle> {
  const projectRoot = resolve(options.projectRoot ?? process.cwd());
  const spec = await loadSpecification({ ...options, projectRoot });
  const { target } = selectDeclaration(spec, options.declaration, options.entry);
  const name = target.segments.join(".");
  if (target.kind !== "type" || !rules(target.syntax, "valueExpression").length) {
    throw new OracleError(`${name}: a v8 point oracle requires an explicit point contract`);
  }
  const formed = compileV8Declaration(spec, target.id);
  if (formed.kind !== "formed") throw diagnostic(formed);
  const { resultSort, parameters } = formed;
  if (resultSort === undefined) throw new OracleError(`${name}: missing scalar result domain`);
  const admits: V8PointOracle["admits"] = (args) => unwrap(formed.admits(args)).admitted;
  const accepts: V8PointOracle["accepts"] = (args, value) => unwrap(formed.accepts(args, value)).member;
  const expected: V8PointOracle["expected"] = (args) => {
    const value = unwrap(formed.point(args)).value;
    if (!accepts(args, value)) throw new OracleError(`${name}: the specification's own point violates its result contract`);
    return value;
  };
  return {
    name, parameters, resultSort, admits, accepts, expected,
    judge(args, observation) {
      const point = expected(args);
      if (!accepts(args, observation)) return { ok: false, reason: `the result ${describeValue(observation)} does not belong to the result domain` };
      if (point !== observation) return { ok: false, reason: `the result ${describeValue(observation)} differs from the specification's ${describeValue(point)}` };
      return { ok: true };
    },
  };
}
