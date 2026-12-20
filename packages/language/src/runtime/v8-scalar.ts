import { SemanticStop, stop, type SemanticDiagnostic } from "../core/diagnostics.ts";
import { atStart, rules, tokens, tokenValue, type Declaration, type RuleNode, type Specification } from "../core/model.ts";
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
type Formal = { name: string; domain: Plan; node: RuleNode };
type Family = { formals: Formal[]; body: Plan; result?: Plan; node: RuleNode };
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
const wrappers = new Set(["expression", "valueExpression", "iffExpression", "implication", "disjunction", "conjunction", "negation", "comparison", "collectionExpression", "additive", "multiplicative", "unary", "letValue"]);
const children = (node: RuleNode) => node.children.filter((child) => child.kind === "rule");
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
const invalid = (node: RuleNode, message: string): never => stop("invalid-model", message, node.span);
const unsupported = (node: RuleNode, message: string): never => stop("unsupported", message, node.span);
function actual(node: RuleNode, descriptor: Descriptor): V8ScalarPoint {
  return descriptor.kind === "point" ? descriptor.value : invalid(node, "Expected a scalar point");
}
function integer(node: RuleNode, descriptor: Descriptor): bigint {
  const value = actual(node, descriptor);
  return typeof value === "bigint" ? boundedInteger(node, value) : invalid(node, "Expected an Int point");
}
function boundedInteger(node: RuleNode, value: bigint): bigint {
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
  function budget<T>(node: RuleNode, run: () => T): T {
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
  function plan(node: RuleNode, bound: Bound, isPoint: boolean, comparable: boolean, run: Plan["evaluate"]): Plan {
    return { bound, point: isPoint, comparable, evaluate: (env) => budget(node, () => run(env)) };
  }
  const literal = (node: RuleNode, value: V8ScalarPoint) => plan(node, sortOf(value)!, true, true, () => point(value));
  function requirePoint(node: RuleNode, part: Plan, sort?: V8ScalarSort): void {
    if (!part.point || (sort && part.bound !== sort)) invalid(node, `Expected ${sort ? `an ${sort}` : "a scalar"} point`);
  }
  function requireTruth(node: RuleNode, part: Plan): void {
    if (part.bound !== "Unit" && part.bound !== "Never") invalid(node, "Expected a Unit-bounded truth domain, not Boolean data or a general domain");
  }
  function extend(scope: ReadonlyMap<string, Plan>, name: string, value: Plan): ReadonlyMap<string, Plan> {
    return new Map([...scope, [name, value]]);
  }
  function slot(node: RuleNode, name: string, bound: Bound, isPoint = true, comparable = true): Plan {
    return plan(node, bound, isPoint, comparable, (env) => env.get(name)!);
  }
  function form(input: RuleNode, scope: ReadonlyMap<string, Plan>): Plan {
    return budget(input, () => {
      let node = input;
      while (wrappers.has(node.rule) && node.children.length === 1 && node.children[0].kind === "rule") node = node.children[0];
      const parts = children(node);
      switch (node.rule) {
        case "postfix": return postfix(node, scope);
        case "primary": {
          if (parts[0]?.rule === "expression") return form(parts[0], scope);
          if (parts.length) return unsupported(node, `Scalar semantics do not cover ${parts[0].rule}`);
          const token = tokens(node)[0];
          if (token.type === "INTEGER") {
            if (token.text.length > 1234) return stop("exhausted", "Integer literal exceeds the bit budget", token.span);
            return literal(node, boundedInteger(node, BigInt(token.text)));
          }
          if (token.type === "STRING") return literal(node, tokenValue(token));
          if (token.text === "true" || token.text === "false") return literal(node, token.text === "true");
          if (token.text === "unit" || token.text === "null") return literal(node, token.text === "unit" ? unit : null);
          return unsupported(node, "Unsupported scalar literal");
        }
        case "letExpression": {
          const name = tokens(parts[0])[0].text;
          const initial = form(parts[1], scope);
          const body = form(parts[2], extend(scope, name, slot(node, name, initial.bound, initial.point, initial.comparable)));
          return plan(node, body.bound, body.point, body.comparable, (env) => body.evaluate(new Map([...env, [name, initial.evaluate(env)]])));
        }
        case "ifExpression": case "letValue": {
          const [test, yes, no] = parts.map((part) => form(part, scope));
          requireTruth(parts[0], test);
          const bound = yes.bound === "Never" ? no.bound : yes.bound;
          if (no.bound !== "Never" && no.bound !== bound) return unsupported(node, "Scalar formation needs a common branch bound");
          return plan(node, bound, yes.point && no.point, yes.comparable && no.comparable,
            (env) => (member(unit, test.evaluate(env)) ? yes : no).evaluate(env));
        }
        case "unary": case "multiplicative": case "additive": {
          const ops = tokens(node).map(({ text }) => text);
          const operands = parts.map((part) => form(part, scope));
          const sort = ops.includes("++") ? "String" : "Int";
          if (sort === "String" && ops.some((op) => op !== "++")) return unsupported(node, "Mixed scalar concatenation and arithmetic");
          for (const [index, operand] of operands.entries()) requirePoint(parts[index], operand, sort);
          return plan(node, sort, true, true, (env) => {
            if (sort === "String") {
              const result = operands.map((operand) => actual(node, operand.evaluate(env))).join("");
              if (result.length > 1_000_000) return stop("exhausted", "String size budget exhausted", node.span);
              return point(result);
            }
            const first = integer(node, operands[0].evaluate(env));
            if (node.rule === "unary") return point(-first);
            return point(operands.slice(1).reduce((left, operand, index) => {
              const right = integer(node, operand.evaluate(env));
              return boundedInteger(node, ops[index] === "+" ? left + right : ops[index] === "-" ? left - right : left * right);
            }, first));
          });
        }
        case "negation": case "conjunction": case "disjunction": case "implication": case "iffExpression": {
          const operands = parts.map((part) => form(part, scope));
          operands.forEach((operand, index) => requireTruth(parts[index], operand));
          return plan(node, "Unit", false, true, (env) => {
            const values = operands.map((operand) => member(unit, operand.evaluate(env)));
            switch (node.rule) {
              case "negation": return truth(!values[0]);
              case "conjunction": return truth(values.every(Boolean));
              case "disjunction": return truth(values.some(Boolean));
              case "implication": return truth(!values[0] || values[1]);
              default: return truth(values[0] === values[1]);
            }
          });
        }
        case "comparison": {
          const left = form(parts[0], scope);
          const right = form(parts[2], scope);
          const op = tokens(parts[1]).map(({ text }) => text).join(" ");
          if (op === "in" || op === "not in") return unsupported(node, "Collection containment is outside the scalar fragment");
          if (op === "belongs to" || op === "not belongs to") {
            requirePoint(parts[0], left);
            return plan(node, "Unit", false, true, (env) => truth(member(actual(node, left.evaluate(env)), right.evaluate(env)) === (op === "belongs to")));
          }
          if (op === "=" || op === "!=") {
            if (!left.comparable || !right.comparable) return unsupported(node, "Equality of captured descriptors is not implemented");
            return plan(node, "Unit", false, true, (env) => {
              const a = left.evaluate(env), b = right.evaluate(env);
              const equal = a.kind === "point" ? b.kind === "point" && a.value === b.value : b.kind === "domain" && a.bound === b.bound;
              return truth(equal === (op === "="));
            });
          }
          requirePoint(parts[0], left, "Int");
          requirePoint(parts[2], right, "Int");
          return plan(node, "Unit", false, true, (env) => {
            const a = integer(node, left.evaluate(env)), b = integer(node, right.evaluate(env));
            return truth(op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : a >= b);
          });
        }
        default: return unsupported(node, `Scalar semantics do not cover ${node.rule}`);
      }
    });
  }
  function postfix(node: RuleNode, scope: ReadonlyMap<string, Plan>): Plan {
    const [head, ...suffixes] = children(node);
    const nameNode = rules(head, "name")[0];
    if (!nameNode) return suffixes.length ? unsupported(node, "Scalar semantics do not cover projection or indexing") : form(head, scope);
    const name = tokens(nameNode)[0].text;
    const local = scope.get(name);
    if (local) return suffixes.length ? unsupported(node, "Scalar bindings cannot be projected or invoked") : local;
    const link = references.get(referenceKey(nameNode));
    if (link?.segments.length === 2) suffixes.shift();
    if (suffixes.length > 1 || (suffixes[0] && tokens(suffixes[0])[0].text !== "(")) return unsupported(node, "Scalar semantics do not cover projection or indexing");
    const args = suffixes[0] ? rules(suffixes[0], "argument") : [];
    const argument = (arg: RuleNode) => {
      const expression = rules(arg, "expression")[0];
      return expression ? form(expression, scope) : invalid(arg, "Expected a descriptor expression, not a binder");
    };
    if (link) {
      const callee = family(declarations.get(link.targetId)!);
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
      if (suffixes.length) return invalid(node, `${name} is not a family`);
      if (name === "Unit" || name === "Null") return literal(node, name === "Unit" ? unit : null);
      return plan(node, name as Bound, false, true, () => domain(name as Bound));
    }
    if (name === "Restricted") {
      const binder = args[1] && rules(args[1], "binderBody")[0];
      if (args.length !== 2 || !binder || tokens(binder)[0].type !== "IDENT") return invalid(node, "Restricted requires a descriptor and one lexical binder");
      const base = argument(args[0]);
      const variable = tokens(binder)[0].text;
      const predicateNode = rules(binder, "expression")[0];
      const predicate = form(predicateNode, extend(scope, variable, slot(binder, variable, base.bound)));
      requireTruth(predicateNode, predicate);
      return plan(node, base.bound, false, false, (env) => {
        const descriptor = base.evaluate(env);
        return { kind: "domain", bound: base.bound, restriction: (value) => member(value, descriptor) && member(unit, predicate.evaluate(new Map([...env, [variable, point(value)]]))) };
      });
    }
    return unsupported(node, `Scalar semantics do not cover ${name}`);
  }
  function family(target: Declaration): Family {
    const known = compiled.get(target.id);
    if (known) return known;
    const node = target.syntax;
    return budget(node, () => {
      if (target.kind !== "type") return invalid(node, "Expected a v8 type declaration");
      if (active.has(target.id)) return unsupported(node, "Recursive declarations are outside the scalar fragment");
      active.add(target.id);
      try {
        let scope: ReadonlyMap<string, Plan> = new Map();
        const [parameters] = rules(node, "parameters");
        const formals: Formal[] = [];
        for (const parameter of parameters ? rules(parameters, "parameter") : []) {
          const name = tokens(parameter)[0].text;
          if (scope.has(name)) return invalid(parameter, `Duplicate parameter ${name}`);
          const annotation = rules(parameter, "valueExpression")[0];
          const domain = form(annotation, scope);
          if (domain.bound === "Never") return unsupported(annotation, "An empty parameter bound has no scalar sort");
          scope = extend(scope, name, slot(parameter, name, domain.bound));
          formals.push({ name, domain, node: parameter });
        }
        const [annotation] = rules(node, "valueExpression");
        const result = annotation && form(annotation, scope);
        const expression = rules(node, "expression")[0];
        const body = form(expression, scope);
        if (result) requirePoint(expression, body);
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
