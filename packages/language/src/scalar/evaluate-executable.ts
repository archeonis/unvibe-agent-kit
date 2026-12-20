import { SemanticStop, stop, type EvaluationOptions, type SemanticDiagnostic } from "../core/diagnostics.ts";
import type { Span } from "../core/model.ts";
import { indexedArgument, scalarSort, type Abstraction, type Callable, type Domain, type Evaluation, type Executable, type Expression, type RefinementCase, type SemanticValue } from "./executable-model.ts";

type Env = ReadonlyMap<number, SemanticValue>;
export function evaluationBudget(options: EvaluationOptions): Readonly<{ steps: number; integerBits: number }> | undefined {
  if (!options || typeof options !== "object") return undefined;
  try {
    if (Array.isArray(options)) return undefined;
    const { maxSteps = 10_000, maxIntegerBits = 4_096 } = options;
    if (!Number.isSafeInteger(maxSteps) || maxSteps <= 0 || maxSteps > 100_000 ||
        !Number.isSafeInteger(maxIntegerBits) || maxIntegerBits <= 0 || maxIntegerBits > 65_536) return undefined;
    return { steps: maxSteps, integerBits: maxIntegerBits };
  } catch { return undefined; }
}

/** Evaluate a compiled plan. Supplied arguments are values, never host callbacks. */
export function evaluateExecutable(executable: Executable, args: readonly SemanticValue[], options: EvaluationOptions = {}): Evaluation {
  if (executable.kind === "abstraction") {
    return { kind: "evaluation-error", reason: "Use a refinement membership check for an abstraction", span: executable.span };
  }
  return run<Evaluation>(executable.span, options, ({ checkValue, member, call }) => {
    if (!Array.isArray(args)) return stop("evaluation-error", "Expected an array of positional scalar arguments", executable.span);
    const arity = executable.kind === "type" ? 1 : executable.params.length;
    if (args.length !== arity) return stop("evaluation-error", `Expected ${arity} positional arguments`, executable.span);
    const values: SemanticValue[] = [];
    for (let index = 0; index < arity; index++) values.push(indexedArgument(args, index, executable.span));
    const value = executable.kind === "type"
      ? member(executable.domain, checkValue(values[0], executable.span), new Map())
      : call(executable, values);
    return { kind: "evaluated", value };
  });
}

export function evaluateRefinementCase(plan: Abstraction, concrete: SemanticValue, options: EvaluationOptions): RefinementCase {
  return run<RefinementCase>(plan.span, options, ({ checkValue, member, evaluate }) => {
    const actual = checkValue(concrete, plan.concrete.span);
    if (!member(plan.concrete, actual, new Map())) return { kind: "outside-concrete" };
    const abstract = evaluate(plan.mapping, new Map([[plan.binder.id, actual]]));
    const preserved = member(plan.abstract, abstract, new Map());
    return { kind: preserved ? "preserved" : "violation", abstract };
  });
}

type Evaluator = {
  checkValue(value: SemanticValue, span: Span): SemanticValue;
  member(domain: Domain, value: SemanticValue, env: Env): boolean;
  call(definition: Callable, args: readonly SemanticValue[]): SemanticValue;
  evaluate(node: Expression, env: Env): SemanticValue;
};

function run<T>(span: Span, options: EvaluationOptions, evaluatePlan: (evaluator: Evaluator) => T): T | SemanticDiagnostic {
  const budget = evaluationBudget(options);
  if (!budget) {
    return { kind: "evaluation-error", reason: "Invalid executable evaluation budget", span };
  }
  const { steps: stepLimit, integerBits } = budget;
  let steps = 0;
  let depth = 0;
  function within<T>(span: Span, work: () => T): T {
    if (++steps > stepLimit || depth >= 192) return stop("exhausted", "Executable evaluation budget exhausted", span);
    depth++;
    try { return work(); } finally { depth--; }
  }
  function checkValue(value: SemanticValue, span: Span): SemanticValue {
    if (scalarSort(value) === undefined) return stop("evaluation-error", "Expected a losslessly encoded scalar value", span);
    if (typeof value === "bigint" && (value < 0n ? -value : value) >> BigInt(integerBits) !== 0n) {
      return stop("exhausted", "Exact integer exceeded the evaluation bit budget", span);
    }
    return value;
  }
  function member(domain: Domain, value: SemanticValue, env: Env): boolean {
    return within(domain.span, () => {
      if (scalarSort(value) !== domain.sort) return false;
      if (domain.kind === "primitive") return true;
      if (!member(domain.base, value, env)) return false;
      return evaluate(domain.predicate, new Map([...env, [domain.binder.id, value]])) === true;
    });
  }
  function call(definition: Callable, args: readonly SemanticValue[]): SemanticValue {
    return within(definition.span, () => {
      if (args.length !== definition.params.length) return stop("evaluation-error", `Expected ${definition.params.length} arguments`, definition.span);
      const bindings = new Map<number, SemanticValue>();
      for (const [index, param] of definition.params.entries()) {
        const arg = checkValue(args[index], param.span);
        if (scalarSort(arg) !== param.sort) return stop("evaluation-error", `Argument ${index + 1} is not ${param.sort}`, param.span);
        bindings.set(param.id, arg);
      }
      return evaluate(definition.body, bindings);
    });
  }
  function evaluate(node: Expression, env: Env): SemanticValue {
    return within(node.span, () => {
      switch (node.kind) {
        case "literal": return checkValue(node.value, node.span);
        case "binding": {
          const actual = env.get(node.binder.id);
          if (actual === undefined) return stop("evaluation-error", "Missing lexical binding", node.span);
          return actual;
        }
        case "let": {
          const value = evaluate(node.value, env);
          return evaluate(node.body, new Map([...env, [node.binder.id, value]]));
        }
        case "if": return evaluate(evaluate(node.condition, env) === true ? node.yes : node.no, env);
        case "unary": {
          const value = evaluate(node.operand, env);
          return node.op === "not" ? value === false : checkValue(-(value as bigint), node.span);
        }
        case "membership": return member(node.domain, evaluate(node.value, env), env) !== node.negate;
        case "call": return call(node.definition, node.args.map((arg) => evaluate(arg, env)));
        case "binary": {
          const left = evaluate(node.left, env);
          // A decisive truth value must not suppress a fault or exhausted
          // budget in the other operand of a logical connective.
          const right = evaluate(node.right, env);
          switch (node.op) {
            case "and": return left === true && right === true;
            case "or": return left === true || right === true;
            case "implies": return left === false || right === true;
            case "iff": case "=": return left === right;
            case "!=": return left !== right;
            case "<": return (left as bigint) < (right as bigint);
            case "<=": return (left as bigint) <= (right as bigint);
            case ">": return (left as bigint) > (right as bigint);
            case ">=": return (left as bigint) >= (right as bigint);
            case "+": return checkValue((left as bigint) + (right as bigint), node.span);
            case "-": return checkValue((left as bigint) - (right as bigint), node.span);
            case "*": return checkValue((left as bigint) * (right as bigint), node.span);
          }
        }
      }
    });
  }
  try {
    return evaluatePlan({ checkValue, member, call, evaluate });
  } catch (error) {
    if (error instanceof SemanticStop) return error.diagnostic;
    return { kind: "evaluation-error", reason: "Executable evaluation failed", span };
  }
}