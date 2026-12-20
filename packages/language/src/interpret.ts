import { SemanticStop, stop, type EvaluationOptions, type SemanticDiagnostic } from "./executable-model.ts";
import { atStart, rules, tokens, tokenValue, type Declaration, type RuleNode, type Span, type Specification, type SyntaxNode, type TokenNode } from "./model.ts";
import {
  describeValue, keyOf, listOf, MapValue, mapOf, ProductValue, productOf, SetValue, setOf, SumValue, sumOf, unit, UnitValue, valuesEqual,
  type HostOptions, type Value,
} from "./values.ts";

type Env = ReadonlyMap<string, Value>;
type Primitive = "Int" | "String" | "Bool" | "Null" | "Unit";
export type TypeDescriptor = Readonly<{ name?: string }> & (
  | Readonly<{ kind: "primitive"; sort: Primitive }>
  | Readonly<{ kind: "restricted"; base: TypeDescriptor; binder: string; predicate: RuleNode; env: Env }>
  | Readonly<{ kind: "set" | "list"; element: TypeDescriptor }>
  | Readonly<{ kind: "map"; key: TypeDescriptor; value: TypeDescriptor }>
  | Readonly<{ kind: "product"; exact: boolean; fields: ReadonlyMap<string, TypeDescriptor> }>
  | Readonly<{ kind: "sum"; cases: ReadonlyMap<string, TypeDescriptor> }>
);
export type Interpretation = Readonly<{ kind: "evaluated"; value: Value }> | SemanticDiagnostic;
export type TypeResult = Readonly<{ kind: "type"; type: TypeDescriptor }> | SemanticDiagnostic;
export type MemberResult = Readonly<{ kind: "member"; member: boolean }> | SemanticDiagnostic;
export type HostResult = Readonly<{ kind: "value"; value: Value }> | SemanticDiagnostic;
export type SignatureResult = Readonly<{
  kind: "signature";
  parameters: readonly Readonly<{ name: string; type: TypeDescriptor }>[];
  result?: TypeDescriptor;
}> | SemanticDiagnostic;
export type Interpreter = Readonly<{
  /** Evaluate a term or predicate. Each argument must belong to its parameter type. */
  call(declarationId: string, args: readonly Value[]): Interpretation;
  /** The type that a type declaration denotes, with arguments when it has parameters. */
  typeOf(declarationId: string, args?: readonly Value[]): TypeResult;
  member(type: TypeDescriptor, value: Value): MemberResult;
  /** The parameter and result types of a term or predicate. A type that depends on an earlier parameter is unsupported. */
  signature(declarationId: string): SignatureResult;
  /** Convert a JavaScript value to a specification value, directed by a type, and check that it belongs. */
  fromHost(host: unknown, type: TypeDescriptor, options?: HostOptions): HostResult;
}>;

const primitives = new Set<string>(["Int", "String", "Bool", "Null", "Unit"]);
const typeConstructors = new Set(["Set", "List", "Map", "Restricted"]);
const isRule = (node: SyntaxNode): node is RuleNode => node.kind === "rule";
const ruleChildren = (node: RuleNode) => node.children.filter(isRule);

/** Descend through wrapper rules that only forward their single child. */
function core(node: RuleNode): RuleNode {
  while (node.children.length === 1 && isRule(node.children[0])) node = node.children[0];
  return node;
}

const leaves = (node: SyntaxNode): string[] => node.kind === "token" ? [node.text] : node.children.flatMap(leaves);
const firstToken = (node: SyntaxNode): TokenNode => node.kind === "token" ? node : firstToken(node.children[0]);
const nameText = (node: RuleNode) => tokens(node)[0].text;
const fieldText = (node: RuleNode) => { const token = firstToken(node); return token.type === "STRING" ? tokenValue(token) : token.text; };
const refKey = (node: { span: Span }) => `${node.span.file}\0${node.span.start.offset}`;
export const describeType = (type: TypeDescriptor): string => type.name ?? (type.kind === "primitive" ? type.sort : type.kind === "set" || type.kind === "list"
  ? `${type.kind === "set" ? "Set" : "List"}(${describeType(type.element)})` : type.kind === "map" ? `Map(${describeType(type.key)}, ${describeType(type.value)})` : type.kind);

/** The structure of a type once names and restrictions are looked through. */
export type Shape = "Int" | "String" | "Bool" | "Null" | "Unit" | "Set" | "List" | "Map" | "Product" | "Sum";
export function shapeOf(type: TypeDescriptor): Shape {
  switch (type.kind) {
    case "primitive": return type.sort;
    case "restricted": return shapeOf(type.base);
    case "set": return "Set";
    case "list": return "List";
    case "map": return "Map";
    case "product": return "Product";
    case "sum": return "Sum";
  }
}

type Callee = Readonly<{ kind: "declaration"; target: Declaration }> | Readonly<{ kind: "builtin"; name: string }>;

export function createInterpreter(spec: Specification, options: EvaluationOptions = {}): Interpreter {
  const declarations = new Map(spec.files.flatMap((file) => file.declarations.map((declaration) => [declaration.id, declaration] as const)));
  const references = new Map(spec.references.map((reference) => [refKey(reference), reference]));
  const stepLimit = options.maxSteps ?? 200_000;
  const bitLimit = options.maxIntegerBits ?? 4_096;
  if (!Number.isSafeInteger(stepLimit) || stepLimit <= 0 || stepLimit > 2_000_000 || !Number.isSafeInteger(bitLimit) || bitLimit <= 0 || bitLimit > 65_536) {
    throw new RangeError("Invalid interpreter budget");
  }
  let steps = 0;
  let depth = 0;
  const activeTypes = new Set<string>();

  function within<T>(span: Span, work: () => T): T {
    if (++steps > stepLimit || depth >= 192) return stop("exhausted", "Interpreter budget exhausted", span);
    depth++;
    try { return work(); } finally { depth--; }
  }
  const fail = (node: RuleNode, reason: string): never => stop("evaluation-error", reason, node.span);
  const refuse = (node: RuleNode, reason: string): never => stop("unsupported", reason, node.span);
  function attempt<T>(span: Span, work: () => T): T | SemanticDiagnostic {
    steps = 0;
    depth = 0;
    activeTypes.clear();
    try { return work(); }
    catch (error) {
      if (error instanceof SemanticStop) return error.diagnostic;
      if (error instanceof RangeError && /Duplicate map key/.test(error.message)) return { kind: "evaluation-error", reason: error.message, span };
      throw error;
    }
  }
  function integer(value: bigint, node: RuleNode): bigint {
    if ((value < 0n ? -value : value) >> BigInt(bitLimit) !== 0n) return stop("exhausted", "Exact integer exceeded the evaluation bit budget", node.span);
    return value;
  }

  // ---- names ------------------------------------------------------------------------------------------------------
  function resolveHead(head: RuleNode, next?: RuleNode): { callee: Callee; consumed: number } {
    const name = nameText(head);
    const link = references.get(refKey(head));
    if (!link) {
      if (primitives.has(name) || typeConstructors.has(name) || ["cardinality", "keys", "entries", "repeat", "fold", "Members", "codeUnits", "fromCodeUnits"].includes(name)) {
        return { callee: { kind: "builtin", name }, consumed: 0 };
      }
      return stop("invalid-model", `Unknown name ${name}`, head.span);
    }
    const target = declarations.get(link.targetId);
    if (!target) return stop("invalid-model", `Unknown declaration for ${name}`, head.span);
    if (link.segments.length === 1) return { callee: { kind: "declaration", target }, consumed: 0 };
    const field = next && rules(next, "fieldName")[0];
    if (!field || link.segments.length !== 2 || field.span.end.offset !== link.span.end.offset) return stop("invalid-model", `Cannot resolve ${link.segments.join(".")}`, head.span);
    return { callee: { kind: "declaration", target }, consumed: 1 };
  }

  /** Whether an `in` or `belongs to` operand names a type, so that the test is membership in it. */
  function namesType(node: RuleNode, env: Env): boolean {
    const found = core(node);
    if (found.rule === "productBlock") return tokens(found).some(({ text }) => text === "exact" || text === "open");
    if (found.rule === "sumBlock") return true;
    const head = found.rule === "valueName" ? found : found.rule === "postfix" ? core(found.children[0] as RuleNode) : undefined;
    if (!head || head.rule !== "valueName" || env.has(nameText(head))) return false;
    const next = found.rule === "postfix" ? ruleChildren(found)[1] : undefined;
    const { callee } = resolveHead(head, next);
    return callee.kind === "builtin" ? primitives.has(callee.name) || typeConstructors.has(callee.name) : callee.target.kind === "type";
  }

  // ---- declarations -----------------------------------------------------------------------------------------------
  const parametersOf = (target: Declaration) => rules(target.syntax, "parameters").flatMap((list) => rules(list, "parameter"))
    .map((parameter) => ({ name: nameText(parameter), node: rules(parameter, "valueExpression")[0] }));
  const bodyOf = (target: Declaration) => rules(target.syntax, "expression")[0];

  function bindParameters(target: Declaration, args: readonly Value[], node: RuleNode): Env {
    const parameters = parametersOf(target);
    if (args.length !== parameters.length) return fail(node, `Expected ${parameters.length} arguments`);
    let env: Env = new Map();
    for (const [index, { name, node: typeNode }] of parameters.entries()) {
      const type = typeIn(typeNode, env);
      if (!isMember(type, args[index])) return fail(typeNode, `Argument ${index + 1} (${name}) does not belong to ${describeType(type)}`);
      env = new Map([...env, [name, args[index]]]);
    }
    return env;
  }

  function callDeclaration(target: Declaration, args: readonly Value[], node: RuleNode): Value {
    return within(node.span, () => {
      if (target.kind !== "term" && target.kind !== "predicate") return fail(node, `${target.segments.join(".")} is a ${target.kind}, not a term or predicate`);
      const result = evalValue(bodyOf(target), bindParameters(target, args, node));
      if (target.kind === "predicate" && typeof result !== "boolean") return fail(bodyOf(target), "A predicate must be Bool");
      return result;
    });
  }

  function declaredType(target: Declaration, args: readonly Value[], node: RuleNode): TypeDescriptor {
    if (target.kind !== "type") return stop("invalid-model", `${target.segments.join(".")} is a ${target.kind}, not a type`, node.span);
    const guard = `${target.id}(${args.map(keyOf).join(",")})`;
    if (activeTypes.has(guard)) return refuse(node, "Recursive types are not supported");
    activeTypes.add(guard);
    try {
      const described = typeIn(bodyOf(target), bindParameters(target, args, node));
      return { ...described, name: target.segments.join(".") } as TypeDescriptor;
    } finally { activeTypes.delete(guard); }
  }

  // ---- types ------------------------------------------------------------------------------------------------------
  function typeIn(input: RuleNode, env: Env): TypeDescriptor {
    return within(input.span, () => {
      const node = core(input);
      switch (node.rule) {
        case "primary": return typeIn(rules(node, "expression")[0], env);
        case "valueName": return namedType(node, [], undefined, env);
        case "postfix": {
          const [head, ...suffixes] = ruleChildren(node);
          const found = core(head);
          if (found.rule !== "valueName") return refuse(node, "Only a named type can be applied to arguments");
          const call = suffixes.find((suffix) => tokens(suffix)[0]?.text === "(");
          return namedType(found, suffixes, call, env);
        }
        case "productBlock": {
          const exact = !tokens(node).some(({ text }) => text === "open");
          return { kind: "product", exact, fields: new Map(rules(node, "field").map((field) => [fieldText(rules(field, "fieldName")[0]), typeIn(rules(field, "expression")[0], env)])) };
        }
        case "sumBlock": return { kind: "sum", cases: new Map(rules(node, "field").map((field) => [fieldText(rules(field, "fieldName")[0]), typeIn(rules(field, "expression")[0], env)])) };
        default: return refuse(node, `${node.rule} is not a supported type expression`);
      }
    });
  }

  function namedType(head: RuleNode, suffixes: readonly RuleNode[], call: RuleNode | undefined, env: Env): TypeDescriptor {
    const name = nameText(head);
    if (env.has(name)) return refuse(head, "Types held in variables are not supported");
    const { callee, consumed } = resolveHead(head, suffixes[0]);
    const rest = suffixes.slice(consumed);
    if (rest.length > (call ? 1 : 0) || (call && rest[0] !== call)) return refuse(head, "Projection from a type is not supported");
    const argumentNodes = call ? rules(call, "argument") : [];
    if (callee.kind === "declaration") {
      return declaredType(callee.target, argumentNodes.map((argument) => evalValue(rules(argument, "expression")[0] ?? argument, env)), head);
    }
    if (primitives.has(callee.name)) {
      if (call) return fail(head, `${callee.name} takes no arguments`);
      return { kind: "primitive", sort: callee.name as Primitive };
    }
    const element = (index: number) => {
      const argument = argumentNodes[index];
      const expression = argument && rules(argument, "expression")[0];
      return expression ? typeIn(expression, env) : fail(head, `${callee.name} needs a type argument`);
    };
    switch (callee.name) {
      case "Set": case "List":
        if (argumentNodes.length !== 1) return fail(head, `${callee.name} takes one type`);
        return { kind: callee.name === "Set" ? "set" : "list", element: element(0) };
      case "Map":
        if (argumentNodes.length !== 2 || rules(argumentNodes[1], "binderBody").length) return refuse(head, "Dependent map types are not supported");
        return { kind: "map", key: element(0), value: element(1) };
      case "Restricted": {
        const binder = argumentNodes[1] && rules(argumentNodes[1], "binderBody")[0];
        if (argumentNodes.length !== 2 || !binder) return fail(head, "Restricted takes a type and a binder x => predicate");
        if (tokens(binder)[0]?.text === "(") return refuse(binder, "A restriction binds a single value");
        return { kind: "restricted", base: element(0), binder: tokens(binder)[0].text, predicate: rules(binder, "expression")[0], env };
      }
      default: return refuse(head, `${callee.name} is not a type`);
    }
  }

  function isMember(type: TypeDescriptor, value: Value): boolean {
    return within(atStart(spec.entry), () => {
      switch (type.kind) {
        case "primitive": switch (type.sort) {
          case "Int": return typeof value === "bigint";
          case "String": return typeof value === "string";
          case "Bool": return typeof value === "boolean";
          case "Null": return value === null;
          case "Unit": return value instanceof UnitValue;
        }
        case "restricted": {
          if (!isMember(type.base, value)) return false;
          const verdict = evalValue(type.predicate, new Map([...type.env, [type.binder, value]]));
          if (typeof verdict !== "boolean") return fail(type.predicate, "A restriction must be Bool");
          return verdict;
        }
        case "set": return value instanceof SetValue && value.items.every((item) => isMember(type.element, item));
        case "list": return Array.isArray(value) && value.every((item) => isMember(type.element, item));
        case "map": return value instanceof MapValue && value.entries.every(([key, item]) => isMember(type.key, key) && isMember(type.value, item));
        case "product": {
          if (!(value instanceof ProductValue)) return false;
          if (type.exact && value.fields.size !== type.fields.size) return false;
          return [...type.fields].every(([name, field]) => value.fields.has(name) && isMember(field, value.fields.get(name)!));
        }
        case "sum": return value instanceof SumValue && type.cases.has(value.tag) && isMember(type.cases.get(value.tag)!, value.payload);
      }
    });
  }

  // ---- expressions ------------------------------------------------------------------------------------------------
  const bool = (value: Value, node: RuleNode): boolean => typeof value === "boolean" ? value : fail(node, "Expected a Bool");
  const int = (value: Value, node: RuleNode): bigint => typeof value === "bigint" ? value : fail(node, "Expected an Int");
  const elements = (value: Value, node: RuleNode): readonly Value[] => value instanceof SetValue ? value.items : Array.isArray(value) ? value
    : fail(node, "Expected a set or a list to range over");

  function evalValue(input: RuleNode, env: Env): Value {
    return within(input.span, () => {
      const node = core(input);
      const parts = ruleChildren(node);
      switch (node.rule) {
        case "valueName": {
          const name = nameText(node);
          if (env.has(name)) return env.get(name)!;
          return nullary(resolveHead(node).callee, node);
        }
        case "postfix": return postfix(node, env);
        case "primary": return primary(node, env);
        case "unary": return integer(-int(evalValue(parts[0], env), node), node);
        case "multiplicative": return parts.slice(1).reduce((left, part) => integer(int(left, node) * int(evalValue(part, env), part), part), evalValue(parts[0], env));
        case "additive": {
          const operators = tokens(node).map(({ text }) => text);
          return parts.slice(1).reduce((left, part, index) => arithmetic(operators[index], left, evalValue(part, env), part), evalValue(parts[0], env));
        }
        case "collectionExpression": {
          const operators = tokens(node).map(({ text }) => text);
          return parts.slice(1).reduce((left, part, index) => setOperation(operators[index], left, evalValue(part, env), part), evalValue(parts[0], env));
        }
        case "comparison": return comparison(node, parts, env);
        case "negation": return !bool(evalValue(parts[0], env), node);
        case "conjunction": return parts.every((part) => bool(evalValue(part, env), part));
        case "disjunction": return parts.some((part) => bool(evalValue(part, env), part));
        case "implication": return !bool(evalValue(parts[0], env), parts[0]) || bool(evalValue(parts[1], env), parts[1]);
        case "iffExpression": return parts.slice(1).reduce((left, part) => left === bool(evalValue(part, env), part), bool(evalValue(parts[0], env), parts[0]));
        case "ifExpression": return evalValue(bool(evalValue(parts[0], env), parts[0]) ? parts[1] : parts[2], env);
        case "letValue": return evalValue(bool(evalValue(parts[0], env), parts[0]) ? parts[1] : parts[2], env);
        case "letExpression": return evalValue(parts[2], new Map([...env, [nameText(parts[0]), evalValue(parts[1], env)]]));
        case "productBlock":
          if (tokens(node).some(({ text }) => text === "exact" || text === "open")) return refuse(node, "A product type used as a value is not supported");
          return distinctFields(rules(node, "field").map((field) => [fieldText(rules(field, "fieldName")[0]), evalValue(rules(field, "expression")[0], env)] as const), node);
        case "setLiteral": return setOf(parts.map((part) => evalValue(part, env)));
        case "listLiteral": return listOf(parts.map((part) => evalValue(part, env)));
        case "mapBlock": return distinctEntries(rules(node, "mapEntry").map((entry) => {
          const [key, value] = rules(entry, "expression");
          return [evalValue(key, env), evalValue(value, env)] as const;
        }), node);
        case "collectBlock": return collect(node, env);
        case "matchBlock": return match(node, env);
        case "forallBlock": return quantify(node, env, true);
        case "existsBlock": return quantify(node, env, false);
        case "sumBlock": case "recursiveType": return refuse(node, "A type used as a value is not supported");
        default: return refuse(node, `Executable semantics do not support ${node.rule}`);
      }
    });
  }

  function distinctFields(fields: readonly (readonly [string, Value])[], node: RuleNode): Value {
    const names = new Set(fields.map(([name]) => name));
    if (names.size !== fields.length) return fail(node, "A product repeats a field name");
    return new ProductValue(fields);
  }
  function distinctEntries(entries: readonly (readonly [Value, Value])[], node: RuleNode): Value {
    if (new Set(entries.map(([key]) => keyOf(key))).size !== entries.length) return fail(node, "A map repeats a key");
    return mapOf(entries);
  }

  function primary(node: RuleNode, env: Env): Value {
    const parenthesized = rules(node, "expression")[0];
    if (parenthesized) return evalValue(parenthesized, env);
    const token = tokens(node)[0];
    switch (token.type === "STRING" || token.type === "INTEGER" ? token.type : token.text) {
      case "STRING": return tokenValue(token);
      case "INTEGER": return integer(BigInt(token.text), node);
      case "true": return true;
      case "false": return false;
      case "null": return null;
      case "unit": return unit;
      default: return refuse(node, `Executable semantics do not support ${token.text}`);
    }
  }

  function nullary(callee: Callee, node: RuleNode): Value {
    if (callee.kind === "builtin") return primitives.has(callee.name) || typeConstructors.has(callee.name)
      ? refuse(node, "A type used as a value is not supported") : fail(node, `${callee.name} needs arguments`);
    if (callee.target.kind === "type") return refuse(node, "A type used as a value is not supported");
    return callDeclaration(callee.target, [], node);
  }

  function postfix(node: RuleNode, env: Env): Value {
    const [head, ...suffixes] = ruleChildren(node);
    const found = core(head);
    let current: Value | undefined;
    let callee: Callee | undefined;
    let index = 0;
    if (found.rule === "valueName" && !env.has(nameText(found))) {
      const resolved = resolveHead(found, suffixes[0]);
      callee = resolved.callee;
      index = resolved.consumed;
    } else current = evalValue(head, env);
    for (; index < suffixes.length; index++) {
      const suffix = suffixes[index];
      const opener = tokens(suffix)[0].text;
      if (opener === "(") {
        if (!callee) return fail(suffix, "Only a term, predicate or intrinsic can be called");
        current = invoke(callee, rules(suffix, "argument"), env, suffix);
        callee = undefined;
        continue;
      }
      if (callee) { current = nullary(callee, found); callee = undefined; }
      if (opener === ".") current = project(current!, fieldText(rules(suffix, "fieldName")[0]), suffix);
      else current = indexInto(current!, evalValue(rules(suffix, "expression")[0], env), suffix);
    }
    return callee ? nullary(callee, found) : current!;
  }

  function project(value: Value, name: string, node: RuleNode): Value {
    if (!(value instanceof ProductValue)) return fail(node, `Cannot read field ${name} of a value that is not a product`);
    return value.fields.has(name) ? value.fields.get(name)! : fail(node, `The product has no field ${name}`);
  }

  function indexInto(value: Value, at: Value, node: RuleNode): Value {
    if (Array.isArray(value)) {
      const position = int(at, node);
      return position >= 0n && position < BigInt(value.length) ? value[Number(position)] : fail(node, `Index ${position} is outside the list`);
    }
    if (value instanceof MapValue) {
      const found = value.entries.find(([key]) => valuesEqual(key, at));
      return found ? found[1] : fail(node, `The map has no key ${describeValue(at)}`);
    }
    return fail(node, "Only a list or a map can be indexed");
  }

  function invoke(callee: Callee, argumentNodes: readonly RuleNode[], env: Env, node: RuleNode): Value {
    const expressions = argumentNodes.map((argument) => rules(argument, "expression")[0]);
    if (callee.kind === "declaration") {
      if (expressions.some((expression) => expression === undefined)) return refuse(node, "A function argument is not supported");
      return callDeclaration(callee.target, expressions.map((expression) => evalValue(expression, env)), node);
    }
    switch (callee.name) {
      case "cardinality": case "keys": case "entries": {
        if (expressions.length !== 1 || expressions[0] === undefined) return fail(node, `${callee.name} takes one argument`);
        const value = evalValue(expressions[0], env);
        if (callee.name === "cardinality") {
          return value instanceof SetValue ? BigInt(value.items.length) : value instanceof MapValue ? BigInt(value.entries.length)
            : Array.isArray(value) ? BigInt(value.length) : fail(node, "cardinality takes a set, a list or a map");
        }
        if (!(value instanceof MapValue)) return fail(node, `${callee.name} takes a map`);
        return callee.name === "keys" ? setOf(value.entries.map(([key]) => key))
          : setOf(value.entries.map(([key, item]) => productOf({ key, value: item })));
      }
      default: return refuse(node, `${callee.name} is not supported`);
    }
  }

  function arithmetic(operator: string, left: Value, right: Value, node: RuleNode): Value {
    if (operator === "++") {
      if (typeof left === "string" && typeof right === "string") return left + right;
      if (Array.isArray(left) && Array.isArray(right)) return listOf([...left, ...right]);
      return fail(node, "++ joins two strings or two lists");
    }
    const a = int(left, node);
    const b = int(right, node);
    return integer(operator === "+" ? a + b : a - b, node);
  }

  function setOperation(operator: string, left: Value, right: Value, node: RuleNode): Value {
    if (!(left instanceof SetValue) || !(right instanceof SetValue)) return fail(node, `${operator} takes two sets`);
    const present = new Set(right.items.map(keyOf));
    switch (operator) {
      case "union": return setOf([...left.items, ...right.items]);
      case "intersection": return setOf(left.items.filter((item) => present.has(keyOf(item))));
      default: return setOf(left.items.filter((item) => !present.has(keyOf(item))));
    }
  }

  function comparison(node: RuleNode, parts: readonly RuleNode[], env: Env): Value {
    const operator = leaves(parts[1]).join(" ");
    const negate = operator.startsWith("not ");
    if (operator.endsWith("in") || operator.endsWith("belongs to")) {
      const left = evalValue(parts[0], env);
      if (namesType(parts[2], env)) return isMember(typeIn(parts[2], env), left) !== negate;
      const right = evalValue(parts[2], env);
      if (!(right instanceof SetValue) && !Array.isArray(right)) return fail(parts[2], `${operator} takes a set, a list or a type`);
      return elements(right, parts[2]).some((item) => valuesEqual(item, left)) !== negate;
    }
    const left = evalValue(parts[0], env);
    const right = evalValue(parts[2], env);
    switch (operator) {
      case "=": return valuesEqual(left, right);
      case "!=": return !valuesEqual(left, right);
      default: {
        if (typeof left !== "bigint" || typeof right !== "bigint") return fail(node, "Order is defined on Int");
        return operator === "<" ? left < right : operator === "<=" ? left <= right : operator === ">" ? left > right : left >= right;
      }
    }
  }

  function collect(node: RuleNode, env: Env): Value {
    const kind = tokens(node).find(({ text }) => text === "set" || text === "list" || text === "map")!.text;
    const generators = rules(rules(node, "generators")[0], "generator");
    const expressions = rules(node, "expression");
    const filtered = tokens(node).some(({ text }) => text === "where");
    const filter = filtered ? expressions[0] : undefined;
    const yields = expressions.slice(filtered ? 1 : 0);
    const results: Value[] = [];
    const pairs: (readonly [Value, Value])[] = [];
    const visit = (index: number, scope: Env): void => {
      if (index === generators.length) {
        if (filter && !bool(evalValue(filter, scope), filter)) return;
        if (kind === "map") pairs.push([evalValue(yields[0], scope), evalValue(yields[1], scope)]);
        else results.push(evalValue(yields[0], scope));
        return;
      }
      const generator = generators[index];
      if (rules(generator, "pattern").length) return refuse(generator, "Pattern generators are not supported");
      for (const item of elements(evalValue(rules(generator, "valueExpression")[0], scope), generator)) {
        visit(index + 1, new Map([...scope, [nameText(generator), item]]));
      }
    };
    visit(0, env);
    return kind === "set" ? setOf(results) : kind === "list" ? listOf(results) : distinctEntries(pairs, node);
  }

  function quantify(node: RuleNode, env: Env, universal: boolean): Value {
    const binders = rules(rules(node, "binders")[0], "binder");
    const body = rules(node, "expression")[0];
    const visit = (index: number, scope: Env): boolean => {
      if (index === binders.length) return bool(evalValue(body, scope), body);
      const binder = binders[index];
      if (tokens(binder).some(({ text }) => text === ":")) return refuse(binder, "A quantifier over a type needs a finite enumeration of a type, which is not supported");
      const items = elements(evalValue(rules(binder, "valueExpression")[0], scope), binder);
      const holds = (item: Value) => visit(index + 1, new Map([...scope, [nameText(binder), item]]));
      return universal ? items.every(holds) : items.some(holds);
    };
    return visit(0, env);
  }

  function match(node: RuleNode, env: Env): Value {
    const subject = evalValue(rules(node, "valueExpression")[0], env);
    if (!(subject instanceof SumValue)) return fail(node, "match takes a sum value");
    for (const branch of rules(node, "matchCase")) {
      const pattern = rules(branch, "pattern")[0];
      const [tag, binder] = tokens(pattern).filter(({ text }) => text !== "(" && text !== ")");
      if ((tag.type === "STRING" ? tokenValue(tag) : tag.text) !== subject.tag) continue;
      return evalValue(rules(branch, "expression")[0], binder ? new Map([...env, [binder.text, subject.payload]]) : env);
    }
    return fail(node, `No case matches ${subject.tag}`);
  }

  // ---- host values ------------------------------------------------------------------------------------------------
  function convert(host: unknown, type: TypeDescriptor, path: string, int: "bigint" | "number"): Value {
    const received = host === null ? "null" : host === undefined ? "undefined" : typeof host === "object" ? host.constructor?.name ?? "object" : `${typeof host} ${String(host)}`;
    const wrong = (expected: string): never => stop("evaluation-error", `${path}: expected ${expected}, received ${received}`, atStart(spec.entry));
    const problem = (reason: string): never => stop("evaluation-error", `${path}: ${reason}`, atStart(spec.entry));
    switch (type.kind) {
      case "restricted": return convert(host, type.base, path, int);
      case "primitive": switch (type.sort) {
        case "Int":
          if (int === "number") {
            if (typeof host !== "number") return wrong("a number Int");
            return Number.isSafeInteger(host) ? BigInt(host) : problem(`expected a safe integer, received ${host}`);
          }
          return typeof host === "bigint" ? host : wrong("a bigint Int");
        case "String": return typeof host === "string" ? host : wrong("a String");
        case "Bool": return typeof host === "boolean" ? host : wrong("a Bool");
        case "Null": return host === null ? null : wrong("null");
        case "Unit": return host === undefined ? unit : wrong("undefined for Unit");
      }
      case "set": return host instanceof Set ? setOf([...host].map((item, index) => convert(item, type.element, `${path}[${index}]`, int))) : wrong("a Set");
      case "list": return Array.isArray(host) ? listOf(host.map((item, index) => convert(item, type.element, `${path}[${index}]`, int))) : wrong("an array");
      case "map": {
        if (!(host instanceof Map)) return wrong("a Map");
        const entries = [...host].map(([key, item]) => [convert(key, type.key, `${path}.key`, int), convert(item, type.value, `${path}[${String(key)}]`, int)] as const);
        return new Set(entries.map(([key]) => keyOf(key))).size === entries.length ? mapOf(entries) : problem("the map has two keys that are the same value");
      }
      case "product": {
        if (typeof host !== "object" || host === null || Array.isArray(host) || host instanceof Set || host instanceof Map) return wrong("a product object");
        const record = host as Record<string, unknown>;
        for (const name of type.fields.keys()) if (!Object.hasOwn(record, name)) return problem(`missing field ${name}`);
        if (type.exact) for (const name of Object.keys(record)) if (!type.fields.has(name)) return problem(`unexpected field ${name}`);
        return new ProductValue([...type.fields].map(([name, field]) => [name, convert(record[name], field, `${path}.${name}`, int)] as const));
      }
      case "sum": {
        const record = host as { tag?: unknown; value?: unknown } | null;
        if (typeof record !== "object" || record === null || typeof record.tag !== "string" || !Object.hasOwn(record, "value")) return problem("expected a sum value ({ tag, value })");
        const payload = type.cases.get(record.tag);
        return payload ? sumOf(record.tag, convert(record.value, payload, `${path}.${record.tag}`, int)) : problem(`unknown case ${record.tag}`);
      }
    }
  }

  return {
    call: (declarationId, args) => {
      const target = declarations.get(declarationId);
      return attempt(atStart(spec.entry), () => {
        if (!target) return stop("invalid-model", `Unknown declaration ${declarationId}`, atStart(spec.entry));
        return { kind: "evaluated" as const, value: callDeclaration(target, args, target.syntax) };
      });
    },
    typeOf: (declarationId, args = []) => {
      const target = declarations.get(declarationId);
      return attempt(atStart(spec.entry), () => {
        if (!target) return stop("invalid-model", `Unknown declaration ${declarationId}`, atStart(spec.entry));
        return { kind: "type" as const, type: declaredType(target, args, target.syntax) };
      });
    },
    member: (type, value) => attempt(atStart(spec.entry), () => ({ kind: "member" as const, member: isMember(type, value) })),
    signature: (declarationId) => {
      const target = declarations.get(declarationId);
      return attempt(atStart(spec.entry), () => {
        if (!target) return stop("invalid-model", `Unknown declaration ${declarationId}`, atStart(spec.entry));
        if (target.kind !== "term" && target.kind !== "predicate") return stop("invalid-model", `${target.segments.join(".")} is a ${target.kind}`, target.syntax.span);
        const parameters = parametersOf(target).map(({ name, node }) => ({ name, type: typeIn(node, new Map()) }));
        const result = target.kind === "term" ? typeIn(rules(target.syntax, "valueExpression")[0], new Map()) : undefined;
        return { kind: "signature" as const, parameters, ...(result ? { result } : {}) };
      });
    },
    fromHost: (host, type, hostOptions = {}) => attempt(atStart(spec.entry), () => {
      const value = convert(host, type, "$", hostOptions.int ?? "bigint");
      if (hostOptions.check !== false && !isMember(type, value)) return stop("evaluation-error", `$: the value does not belong to ${describeType(type)}`, atStart(spec.entry));
      return { kind: "value" as const, value };
    }),
  };
}
