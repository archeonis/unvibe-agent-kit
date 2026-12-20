import type { AstDeclaration, CallArgument, Expression } from "../core/ast.ts";
import { SemanticStop, stop, type SemanticDiagnostic } from "../core/diagnostics.ts";
import { atStart, type Span, type Specification } from "../core/model.ts";
import { indexSpecification, referenceKey } from "../core/specification-index.ts";
import { unit, type UnitValue } from "../core/values.ts";

export type V8ScalarPoint = bigint | string | boolean | null | UnitValue;
export type V8ScalarSort = "Int" | "String" | "Bool" | "Null" | "Unit";
type Bound = V8ScalarSort | "Never";
type Descriptor = { kind: "point"; value: V8ScalarPoint } | { kind: "domain"; bound: Bound; restriction?: (value: V8ScalarPoint) => boolean };
type Env = ReadonlyMap<string, Descriptor>;
type Plan = {
  bound: Bound;
  point: boolean;
  comparable: boolean;
  evaluate(env: Env): Descriptor;
};
type Formal = { name: string; domain: Plan; node: Located };
type Family = { formals: Formal[]; body: Plan; result?: Plan; node: Located };
type Judgment<T> = T | SemanticDiagnostic;
export type V8FormedDeclaration = Readonly<{
  kind: "formed";
  parameters: readonly Readonly<{ name: string; sort: V8ScalarSort }>[];
  /** The result domain's scalar bound, if this declaration has a point contract. */
  resultSort?: Bound;
  admits(args: readonly V8ScalarPoint[]): Judgment<{ kind: "admission"; admitted: boolean }>;
  point(args: readonly V8ScalarPoint[]): Judgment<{ kind: "point"; value: V8ScalarPoint }>;
  accepts(args: readonly V8ScalarPoint[], value: V8ScalarPoint): Judgment<{ kind: "membership"; member: boolean }>;
  member(args: readonly V8ScalarPoint[], value: V8ScalarPoint): Judgment<{ kind: "membership"; member: boolean }>;
  truth(args: readonly V8ScalarPoint[]): Judgment<{ kind: "truth"; value: boolean }>;
}>;

const primitive = new Set(["Int", "String", "Bool", "Null", "Unit", "Never"]);
type Located = { span: Span };
const point = (value: V8ScalarPoint): Descriptor => ({ kind: "point", value });
const domain = (bound: Bound): Descriptor => ({ kind: "domain", bound });
const truth = (value: boolean): Descriptor => value ? point(unit) : domain("Never");
function sortOf(value: unknown): V8ScalarSort | undefined {
  if (value === unit) return "Unit";
  if (value === null) return "Null";
  switch (typeof value) {
    case "bigint": return "Int";
    case "boolean": return "Bool";
    case "string": return "String";
  }
}
function member(value: V8ScalarPoint, descriptor: Descriptor): boolean {
  return descriptor.kind === "point" ? value === descriptor.value
    : sortOf(value) === descriptor.bound && (descriptor.restriction?.(value) ?? true);
}
const invalid = (node: Located, message: string): never => stop("invalid-model", message, node.span);
const unsupported = (node: Located, message: string): never => stop("unsupported", message, node.span);
function actual(node: Located, descriptor: Descriptor): V8ScalarPoint {
  return descriptor.kind === "point" ? descriptor.value : invalid(node, "Expected a scalar point");
}
function integer(node: Located, descriptor: Descriptor): bigint {
  const value = actual(node, descriptor);
  return typeof value === "bigint" ? boundedInteger(node, value) : invalid(node, "Expected an Int point");
}
function boundedInteger(node: Located, value: bigint): bigint {
  if ((value < 0n ? -value : value) >> 4096n) return stop("exhausted", "Integer bit budget exhausted", node.span);
  return value;
}

/** Form one declaration and its transitive dependencies before exposing executable judgments. */
export function compileV8Declaration(spec: Specification, declarationId: string): V8FormedDeclaration | SemanticDiagnostic {
  const span = atStart(spec.entry);
  const { declarations, references } = indexSpecification(spec);
  const compiled = new Map<string, Family>();
  const active = new Set<string>();
  let depth = 0;
  let steps = 0;
  function budget<T>(node: Located, run: () => T): T {
    if (++steps > 200_000 || depth >= 192) return stop("exhausted", "Scalar formation or evaluation budget exhausted", node.span);
    depth++;
    try { return run(); } finally { depth--; }
  }
  function attempt<T>(work: () => T): Judgment<T> {
    steps = 0;
    try { return work(); } catch (error) {
      if (error instanceof SemanticStop) return error.diagnostic;
      throw error;
    }
  }
  function plan(node: Located, bound: Bound, isPoint: boolean, comparable: boolean, run: Plan["evaluate"]): Plan {
    return { bound, point: isPoint, comparable, evaluate: (env) => budget(node, () => run(env)) };
  }
  const literal = (node: Located, value: V8ScalarPoint) => plan(node, sortOf(value)!, true, true, () => point(value));
  function requirePoint(node: Located, part: Plan, sort?: V8ScalarSort): void {
    if (!part.point || (sort && part.bound !== sort)) invalid(node, `Expected ${sort ? `an ${sort}` : "a scalar"} point`);
  }
  function requireTruth(node: Located, part: Plan): void {
    if (part.bound !== "Unit" && part.bound !== "Never") invalid(node, "Expected a Unit-bounded truth domain, not Boolean data or a general domain");
  }
  function extend(scope: ReadonlyMap<string, Plan>, name: string, value: Plan): ReadonlyMap<string, Plan> {
    return new Map([...scope, [name, value]]);
  }
  function slot(node: Located, name: string, bound: Bound, isPoint = true, comparable = true): Plan {
    return plan(node, bound, isPoint, comparable, (env) => env.get(name)!);
  }
  function form(node: Expression, scope: ReadonlyMap<string, Plan>): Plan {
    return budget(node, () => {
      switch (node.kind) {
        case "identifier": case "projection": return application(node, node, undefined, scope);
        case "call": return application(node, node.callee, node.arguments, scope);
        case "group": return form(node.expression, scope);
        case "integer":
          if (node.digits.length > 1234) return stop("exhausted", "Integer literal exceeds the bit budget", node.span);
          return literal(node, boundedInteger(node, BigInt(node.digits)));
        case "string": case "boolean": return literal(node, node.value);
        case "unit": return literal(node, unit);
        case "null": return literal(node, null);
        case "let": {
          const { name } = node.name;
          const initial = form(node.value, scope);
          const body = form(node.body, extend(scope, name, slot(node, name, initial.bound, initial.point, initial.comparable)));
          return plan(node, body.bound, body.point, body.comparable, (env) => body.evaluate(new Map([...env, [name, initial.evaluate(env)]])));
        }
        case "if": {
          const test = form(node.condition, scope), yes = form(node.consequent, scope), no = form(node.alternative, scope);
          requireTruth(node.condition, test);
          const bound = yes.bound === "Never" ? no.bound : yes.bound;
          if (no.bound !== "Never" && no.bound !== bound) return unsupported(node, "Scalar formation needs a common branch bound");
          return plan(node, bound, yes.point && no.point, yes.comparable && no.comparable,
            (env) => (member(unit, test.evaluate(env)) ? yes : no).evaluate(env));
        }
        case "unary": {
          const operand = form(node.operand, scope);
          if (node.operator === "not") {
            requireTruth(node.operand, operand);
            return plan(node, "Unit", false, true, (env) => truth(!member(unit, operand.evaluate(env))));
          }
          requirePoint(node.operand, operand, "Int");
          return plan(node, "Int", true, true, (env) => point(-integer(node, operand.evaluate(env))));
        }
        case "binary": return binary(node, scope);
        default: return unsupported(node, `Scalar semantics do not cover ${node.kind}`);
      }
    });
  }
  function binary(node: Extract<Expression, { kind: "binary" }>, scope: ReadonlyMap<string, Plan>): Plan {
    const { operator: op } = node;
    const left = form(node.left, scope), right = form(node.right, scope);
    switch (op) {
      case "+": case "-": case "*": case "<": case "<=": case ">": case ">=": {
        requirePoint(node.left, left, "Int");
        requirePoint(node.right, right, "Int");
        const arithmetic = op === "+" || op === "-" || op === "*";
        return plan(node, arithmetic ? "Int" : "Unit", arithmetic, true, (env) => {
          const a = integer(node, left.evaluate(env)), b = integer(node, right.evaluate(env));
          if (arithmetic) return point(boundedInteger(node, op === "+" ? a + b : op === "-" ? a - b : a * b));
          return truth(op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : a >= b);
        });
      }
      case "++":
        requirePoint(node.left, left, "String");
        requirePoint(node.right, right, "String");
        return plan(node, "String", true, true, (env) => {
          const result = String(actual(node, left.evaluate(env))) + String(actual(node, right.evaluate(env)));
          if (result.length > 1_000_000) return stop("exhausted", "String size budget exhausted", node.span);
          return point(result);
        });
      case "and": case "or": case "implies": case "iff":
        requireTruth(node.left, left);
        requireTruth(node.right, right);
        return plan(node, "Unit", false, true, (env) => {
          const a = member(unit, left.evaluate(env)), b = member(unit, right.evaluate(env));
          return truth(op === "and" ? a && b : op === "or" ? a || b : op === "implies" ? !a || b : a === b);
        });
      case "belongs to": case "not belongs to":
        requirePoint(node.left, left);
        return plan(node, "Unit", false, true, (env) => truth(member(actual(node, left.evaluate(env)), right.evaluate(env)) === (op === "belongs to")));
      case "=": case "!=":
        if (!left.comparable || !right.comparable) return unsupported(node, "Equality of captured descriptors is not implemented");
        return plan(node, "Unit", false, true, (env) => {
          const a = left.evaluate(env), b = right.evaluate(env);
          const equal = a.kind === "point" ? b.kind === "point" && a.value === b.value : b.kind === "domain" && a.bound === b.bound;
          return truth(equal === (op === "="));
        });
      default: return unsupported(node, `Scalar semantics do not cover ${op}`);
    }
  }
  function application(node: Expression, calleeExpression: Expression, arguments_: readonly CallArgument[] | undefined, scope: ReadonlyMap<string, Plan>): Plan {
    const head = calleeExpression.kind === "projection" ? calleeExpression.base : calleeExpression;
    if (head.kind !== "identifier") return unsupported(node, "Scalar semantics need a named family or descriptor");
    const { name } = head;
    const local = scope.get(name);
    if (local) return calleeExpression.kind === "identifier" && !arguments_ ? local : unsupported(node, "Scalar bindings cannot be projected or invoked");
    const resolved = references.get(referenceKey(head));
    const qualified = calleeExpression.kind === "projection";
    if (qualified !== (resolved?.segments.length === 2) || (qualified && resolved!.span.end.offset !== calleeExpression.span.end.offset)) {
      return unsupported(node, "Scalar semantics do not cover projection");
    }
    const link = resolved;
    const args = arguments_ ?? [];
    const argument = (arg: CallArgument) => arg.kind === "binder" ? invalid(arg, "Expected a descriptor expression, not a binder") : form(arg, scope);
    if (link) {
      const target = declarations.get(link.targetId) ?? invalid(node, "Unresolved declaration identity");
      const callee = family(target);
      if (args.length !== callee.formals.length) return invalid(node, `Expected ${callee.formals.length} arguments to ${name}`);
      const actuals = args.map(argument);
      actuals.forEach((value, index) => {
        requirePoint(args[index], value);
        const bound = callee.formals[index].domain.bound;
        if (bound !== "Never" && value.bound !== bound) invalid(args[index], `Expected an argument of sort ${bound}`);
      });
      return plan(node, callee.body.bound, callee.body.point, callee.body.comparable, (env) => {
        const values = actuals.map((value) => actual(node, value.evaluate(env)));
        return callee.body.evaluate(admit(callee, values) ?? invalid(node, "Inadmissible family argument"));
      });
    }
    if (primitive.has(name)) {
      if (arguments_) return invalid(node, `${name} is not a family`);
      if (name === "Unit" || name === "Null") return literal(node, name === "Unit" ? unit : null);
      return plan(node, name as Bound, false, true, () => domain(name as Bound));
    }
    if (name === "Restricted") {
      const binder = args[1];
      if (args.length !== 2 || binder.kind !== "binder" || binder.parameters.length !== 1) return invalid(node, "Restricted requires a descriptor and one lexical binder");
      const base = argument(args[0]);
      const variable = binder.parameters[0].name;
      const predicateNode = binder.body;
      const predicate = form(predicateNode, extend(scope, variable, slot(binder, variable, base.bound)));
      requireTruth(predicateNode, predicate);
      return plan(node, base.bound, false, false, (env) => {
        const descriptor = base.evaluate(env);
        return { kind: "domain", bound: base.bound, restriction: (value) => member(value, descriptor) && member(unit, predicate.evaluate(new Map([...env, [variable, point(value)]]))) };
      });
    }
    return unsupported(node, `Scalar semantics do not cover ${name}`);
  }
  function family(target: AstDeclaration): Family {
    const known = compiled.get(target.id);
    if (known) return known;
    const node = target;
    return budget(node, () => {
      if (active.has(target.id)) return unsupported(node, "Recursive declarations are outside the scalar fragment");
      active.add(target.id);
      try {
        let scope: ReadonlyMap<string, Plan> = new Map();
        const formals: Formal[] = [];
        for (const parameter of node.parameters) {
          const { name } = parameter.name;
          if (scope.has(name)) return invalid(parameter, `Duplicate parameter ${name}`);
          const domain = form(parameter.domain, scope);
          if (domain.bound === "Never") return unsupported(parameter.domain, "An empty parameter bound has no scalar sort");
          scope = extend(scope, name, slot(parameter, name, domain.bound));
          formals.push({ name, domain, node: parameter });
        }
        const result = node.result && form(node.result, scope);
        const body = form(node.body, scope);
        if (result) requirePoint(node.body, body);
        const value = { formals, body, result, node };
        compiled.set(target.id, value);
        return value;
      } finally { active.delete(target.id); }
    });
  }
  function admit(target: Family, args: readonly V8ScalarPoint[]): Env | undefined {
    if (!Array.isArray(args) || args.length !== target.formals.length) return stop("evaluation-error", `Expected ${target.formals.length} positional arguments`, target.node.span);
    const env = new Map<string, Descriptor>();
    for (const [index, { name, domain, node }] of target.formals.entries()) {
      const property = Object.getOwnPropertyDescriptor(args, index);
      if (!property || !("value" in property) || sortOf(property.value) === undefined) return stop("evaluation-error", "Expected a scalar point argument", node.span);
      const value = property.value as V8ScalarPoint;
      if (typeof value === "bigint") boundedInteger(node, value);
      if (!member(value, domain.evaluate(env))) return undefined;
      env.set(name, point(value));
    }
    return env;
  }

  const target = declarations.get(declarationId);
  if (!target) return { kind: "invalid-model", reason: `Unknown declaration ${declarationId}`, span };
  return attempt<V8FormedDeclaration>(() => {
    const formed = family(target);
    const { node, body, result, formals } = formed;
    const admitted = (args: readonly V8ScalarPoint[]): Env => admit(formed, args) ?? stop("evaluation-error", "Arguments do not belong to their parameter domains", node.span);
    return {
      kind: "formed" as const,
      parameters: formals.map(({ name, domain }) => ({ name, sort: domain.bound as V8ScalarSort })),
      ...(result ? { resultSort: result.bound } : {}),
      admits: (args) => attempt(() => ({ kind: "admission", admitted: admit(formed, args) !== undefined })),
      point: (args) => attempt(() => {
        requirePoint(node, body);
        return { kind: "point", value: actual(node, body.evaluate(admitted(args))) };
      }),
      accepts: (args, value) => attempt(() => {
        if (!result) return invalid(node, "No point contract was declared");
        if (!sortOf(value)) return stop("evaluation-error", "Expected a scalar observation", node.span);
        return { kind: "membership", member: member(value, result.evaluate(admitted(args))) };
      }),
      member: (args, value) => attempt(() => {
        if (!sortOf(value)) return stop("evaluation-error", "Expected a scalar observation", node.span);
        return { kind: "membership", member: member(value, body.evaluate(admitted(args))) };
      }),
      truth: (args) => attempt(() => {
        requireTruth(node, body);
        return { kind: "truth", value: member(unit, body.evaluate(admitted(args))) };
      }),
    } satisfies V8FormedDeclaration;
  });
}
