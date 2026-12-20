import type { AstDeclaration, CallArgument, Expression, IterationBinding } from "../core/ast.ts";
import { SemanticStop, stop, type SemanticDiagnostic } from "../core/diagnostics.ts";
import { atStart, type Span, type Specification } from "../core/model.ts";
import { indexSpecification, referenceKey } from "../core/specification-index.ts";
import { CollectionPoint, DuplicateMapKeyError, MapPoint, PointKeyBudgetError, RecordPoint, VariantPoint, listPoint, pointKey, pointsEqual, setPoint, unit, type Point } from "../core/values.ts";

export type { ScalarPoint } from "../core/values.ts";
export type ScalarSort = "Int" | "String" | "Bool" | "Null" | "Unit";
export type PointSort = ScalarSort | "List" | "Set" | "Record" | "Map" | "Sum";
type Bound = PointSort | "Never";
type Descriptor = { kind: "point"; value: Point } | { kind: "domain"; bound: Bound; restriction?: (value: Point) => boolean; element?: Descriptor; key?: Descriptor; fields?: ReadonlyMap<string, Descriptor> };
type Env = ReadonlyMap<string, Descriptor>;
type Shape = { bound: Bound; element?: Shape; key?: Shape; fields?: ReadonlyMap<string, Shape> };
export type PointShape = Readonly<{ sort: Bound; element?: PointShape; key?: PointShape; fields?: readonly Readonly<{ name: string; shape: PointShape }>[] }>;
type Plan = Shape & {
  fieldDependency?: true;
  point: boolean;
  comparable: boolean;
  evaluate(env: Env): Descriptor;
};
type Formal = { name: string; domain: Plan; node: Located };
type Family = { formals: Formal[]; body: Plan; result?: Plan; node: Located };
type Judgment<T> = T | SemanticDiagnostic;
export type FormedDeclaration = Readonly<{
  kind: "formed";
  parameters: readonly (Readonly<{ name: string }> & PointShape)[];
  /** The result domain's shape, if this declaration has a point contract. */
  resultSort?: Bound;
  admits(args: readonly Point[]): Judgment<{ kind: "admission"; admitted: boolean }>;
  point(args: readonly Point[]): Judgment<{ kind: "point"; value: Point }>;
  accepts(args: readonly Point[], value: Point): Judgment<{ kind: "membership"; member: boolean }>;
  member(args: readonly Point[], value: Point): Judgment<{ kind: "membership"; member: boolean }>;
  truth(args: readonly Point[]): Judgment<{ kind: "truth"; value: boolean }>;
}>;

const primitive = new Set(["Int", "String", "Bool", "Null", "Unit", "Never"]);
type Located = { span: Span };
const point = (value: Point): Descriptor => ({ kind: "point", value });
const domain = (bound: Bound): Descriptor => ({ kind: "domain", bound });
const truth = (value: boolean): Descriptor => value ? point(unit) : domain("Never");
function sortOf(value: unknown): PointSort | undefined {
  if (value instanceof CollectionPoint) return value.sort;
  if (value instanceof RecordPoint) return "Record";
  if (value instanceof MapPoint) return "Map";
  if (value instanceof VariantPoint) return "Sum";
  if (value === unit) return "Unit";
  if (value === null) return "Null";
  switch (typeof value) {
    case "bigint": return "Int";
    case "boolean": return "Bool";
    case "string": return "String";
  }
}
function member(value: Point, descriptor: Descriptor): boolean {
  if (descriptor.kind === "point") return pointsEqual(value, descriptor.value);
  if (sortOf(value) !== descriptor.bound || !(descriptor.restriction?.(value) ?? true)) return false;
  if (value instanceof CollectionPoint && descriptor.element) return value.items.every((item) => member(item, descriptor.element!));
  if (value instanceof MapPoint && descriptor.key && descriptor.element) return value.entries.every(([key, item]) => member(key, descriptor.key!) && member(item, descriptor.element!));
  if (value instanceof VariantPoint && descriptor.fields) {
    const payload = descriptor.fields.get(value.tag);
    return !!payload && member(value.payload, payload);
  }
  if (value instanceof RecordPoint && descriptor.fields) return [...descriptor.fields].every(([label, field]) =>
    Object.hasOwn(value.fields, label) && member(value.fields[label], field));
  return true;
}
function sameDomain(a: Descriptor, b: Descriptor): boolean {
  if (a.kind === "point") return b.kind === "point" && pointsEqual(a.value, b.value);
  return b.kind === "domain" && a.bound === b.bound &&
    (a.element && b.element ? sameDomain(a.element, b.element) : a.element === b.element) &&
    (a.key && b.key ? sameDomain(a.key, b.key) : a.key === b.key) &&
    (a.fields && b.fields ? a.fields.size === b.fields.size && [...a.fields].every(([label, field]) => {
      const corresponding = b.fields!.get(label);
      return corresponding !== undefined && sameDomain(field, corresponding);
    }) : a.fields === b.fields);
}
function commonShape(a: Shape, b: Shape): Shape | undefined {
  if (a.bound === "Never") return b;
  if (b.bound === "Never") return a;
  if (a.bound !== b.bound) return undefined;
  if (a.bound === "Sum" && a.fields && b.fields) {
    const fields = new Map(a.fields);
    for (const [label, shape] of b.fields) {
      const existing = fields.get(label);
      const shared = existing ? commonShape(existing, shape) : shape;
      if (!shared) return { bound: "Sum" };
      fields.set(label, shared);
    }
    return { bound: "Sum", fields };
  }
  const fields = a.fields && b.fields ? new Map([...a.fields].flatMap(([label, shape]) => {
    const other = b.fields!.get(label);
    const shared = other && commonShape(shape, other);
    return shared ? [[label, shared] as const] : [];
  })) : undefined;
  const element = a.element && b.element ? commonShape(a.element, b.element) : undefined;
  const key = a.key && b.key ? commonShape(a.key, b.key) : undefined;
  return { bound: a.bound, fields, element, key };
}
const joinElements = (a: Shape, b: Shape) => a.element && b.element ? commonShape(a.element, b.element) : undefined;
function collectionPoint(node: Located, sort: "Set" | "List", items: readonly Point[]): CollectionPoint {
  if (items.length > 100_000) return stop("exhausted", "Collection point size budget exhausted", node.span);
  return sort === "Set" ? setPoint(items) : listPoint(items);
}
function collection(node: Located, descriptor: Descriptor): CollectionPoint {
  const value = actual(node, descriptor);
  return value instanceof CollectionPoint ? value : invalid(node, "Expected a collection point");
}
const invalid = (node: Located, message: string): never => stop("invalid-model", message, node.span);
const unsupported = (node: Located, message: string): never => stop("unsupported", message, node.span);
function actual(node: Located, descriptor: Descriptor): Point {
  return descriptor.kind === "point" ? descriptor.value : invalid(node, "Expected a point");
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
export function compileDeclaration(spec: Specification, declarationId: string): FormedDeclaration | SemanticDiagnostic {
  const span = atStart(spec.entry);
  const { declarations, references } = indexSpecification(spec);
  const compiled = new Map<string, Family>();
  const active = new Set<string>();
  let depth = 0;
  let steps = 0;
  function budget<T>(node: Located, run: () => T): T {
    if (++steps > 200_000 || depth >= 192) return stop("exhausted", "Formation or evaluation budget exhausted", node.span);
    depth++;
    try { return run(); } finally { depth--; }
  }
  function attempt<T>(work: () => T): Judgment<T> {
    steps = 0;
    try { return work(); } catch (error) {
      if (error instanceof SemanticStop) return error.diagnostic;
      if (error instanceof DuplicateMapKeyError) return { kind: "invalid-model", reason: error.message, span };
      if (error instanceof PointKeyBudgetError) return { kind: "exhausted", reason: error.message, span };
      throw error;
    }
  }
  function plan(node: Located, bound: Bound, isPoint: boolean, comparable: boolean, run: Plan["evaluate"], element?: Shape["element"], fields?: Shape["fields"], key?: Shape): Plan {
    return { bound, point: isPoint, comparable, element, fields, key, evaluate: (env) => budget(node, () => run(env)) };
  }
  const literal = (node: Located, value: Point) => plan(node, sortOf(value)!, true, true, () => point(value));
  function requirePoint(node: Located, part: Plan, sort?: PointSort): void {
    if (!part.point || (sort && part.bound !== sort && part.bound !== "Never")) invalid(node, `Expected ${sort ? `an ${sort}` : "a"} point`);
  }
  function requireTruth(node: Located, part: Plan): void {
    if (part.bound !== "Unit" && part.bound !== "Never") invalid(node, "Expected a Unit-bounded truth domain, not Boolean data or a general domain");
  }
  function extend(scope: ReadonlyMap<string, Plan>, name: string, value: Plan): ReadonlyMap<string, Plan> {
    return new Map([...scope, [name, value]]);
  }
  function slot(node: Located, name: string, bound: Bound, isPoint = true, comparable = true, element?: Shape["element"], fields?: Shape["fields"], key?: Shape): Plan {
    return plan(node, bound, isPoint, comparable, (env) => env.get(name)!, element, fields, key);
  }
  function form(node: Expression, scope: ReadonlyMap<string, Plan>): Plan {
    return budget(node, () => {
      switch (node.kind) {
        case "identifier": return application(node, node, undefined, scope);
        case "projection": {
          if (node.base.kind === "identifier" && !scope.has(node.base.name) && references.get(referenceKey(node.base))?.segments.length === 2) {
            return application(node, node, undefined, scope);
          }
          const base = form(node.base, scope);
          requirePoint(node.base, base, "Record");
          const field = base.fields?.get(node.label);
          if (!field) return invalid(node, `Record shape does not guarantee field ${JSON.stringify(node.label)}`);
          return plan(node, field.bound, true, true, (env) => {
            const value = actual(node.base, base.evaluate(env));
            if (!(value instanceof RecordPoint) || !Object.hasOwn(value.fields, node.label)) return invalid(node, "Expected the projected record field");
            return point(value.fields[node.label]);
          }, field.element, field.fields, field.key);
        }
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
          const body = form(node.body, extend(scope, name, slot(node, name, initial.bound, initial.point, initial.comparable, initial.element, initial.fields, initial.key)));
          return plan(node, body.bound, body.point, body.comparable, (env) => body.evaluate(new Map([...env, [name, initial.evaluate(env)]])), body.element, body.fields, body.key);
        }
        case "if": {
          const test = form(node.condition, scope), yes = form(node.consequent, scope), no = form(node.alternative, scope);
          requireTruth(node.condition, test);
          const shape = commonShape(yes, no);
          if (!shape) return unsupported(node, "Formation needs a common branch bound");
          return plan(node, shape.bound, yes.point && no.point, yes.comparable && no.comparable,
            (env) => (member(unit, test.evaluate(env)) ? yes : no).evaluate(env), shape.element, shape.fields, shape.key);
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
        case "record": case "product": case "sum": {
          const fields = new Map<string, Plan>();
          let fieldScope = scope;
          if (node.kind === "product") {
            for (const field of node.fields) {
              fieldScope = extend(fieldScope, field.label, { ...slot(field, field.label, "Never"), fieldDependency: true });
            }
          }
          for (const field of node.fields) {
            const value = form(field.value, fieldScope);
            if (node.kind === "record") requirePoint(field.value, value);
            fields.set(field.label, value);
          }
          return plan(node, node.kind === "sum" ? "Sum" : "Record", node.kind === "record", [...fields.values()].every((field) => field.comparable), (env) => {
            if (node.kind === "record") return point(new RecordPoint([...fields].map(([label, field]) => [label, actual(node, field.evaluate(env))])));
            return { kind: "domain", bound: node.kind === "sum" ? "Sum" : "Record", fields: new Map([...fields].map(([label, field]) => [label, field.evaluate(env)])) };
          }, undefined, fields);
        }
        case "map": {
          const entries = node.entries.map(({ key, value }) => {
            const k = form(key, scope), v = form(value, scope);
            requirePoint(key, k); requirePoint(value, v);
            return { k, v };
          });
          const keys = entries.reduce<Shape | undefined>((shape, { k }) => shape && commonShape(shape, k), { bound: "Never" });
          const items = entries.reduce<Shape | undefined>((shape, { v }) => shape && commonShape(shape, v), { bound: "Never" });
          return plan(node, "Map", true, true, (env) => point(new MapPoint(entries.map(({ k, v }) =>
            [actual(node, k.evaluate(env)), actual(node, v.evaluate(env))]))), items, undefined, keys);
        }
        case "match": return match(node, scope);
        case "list": case "set": {
          const items = node.items.map((item) => form(item, scope));
          for (const [index, item] of items.entries()) requirePoint(node.items[index], item);
          const element = items.reduce<Shape | undefined>((shape, item) => shape && commonShape(shape, item), { bound: "Never" });
          const sort = node.kind === "set" ? "Set" : "List";
          return plan(node, sort, true, true, (env) => point(collectionPoint(node, sort,
            items.map((item) => actual(node, item.evaluate(env))))), element);
        }
        case "forall": case "exists": case "collect": return iterate(node, scope);
        case "binary": return binary(node, scope);
        default: return unsupported(node, `Executable semantics do not cover ${node.kind}`);
      }
    });
  }
  function match(node: Extract<Expression, { kind: "match" }>, scope: ReadonlyMap<string, Plan>): Plan {
    const subject = form(node.subject, scope);
    requirePoint(node.subject, subject, "Sum");
    if (!subject.fields) return unsupported(node.subject, "Match needs known variant payload shapes");
    const branches = new Map(node.cases.map((branch) => {
      const { tag, payload } = branch.pattern;
      const shape = subject.fields!.get(tag);
      if (!shape) return invalid(branch.pattern, `Unknown match tag ${JSON.stringify(tag)}`);
      const local = payload ? extend(scope, payload.name, slot(payload, payload.name, shape.bound, true, true, shape.element, shape.fields, shape.key)) : scope;
      return [tag, { payload, body: form(branch.body, local) }] as const;
    }));
    if ([...subject.fields.keys()].some((tag) => !branches.has(tag))) return unsupported(node, "Non-exhaustive match requires semantic undefinedness");
    const bodies = [...branches.values()].map(({ body }) => body);
    const shape = bodies.reduce<Shape | undefined>((previous, body) => previous && commonShape(previous, body), { bound: "Never" });
    if (!shape) return unsupported(node, "Formation needs a common branch bound");
    return plan(node, shape.bound, bodies.every((body) => body.point), bodies.every((body) => body.comparable), (env) => {
      const value = actual(node.subject, subject.evaluate(env));
      if (!(value instanceof VariantPoint)) return invalid(node.subject, "Expected a variant point");
      const branch = branches.get(value.tag);
      if (!branch) return invalid(node, "Unexpected variant tag after admission");
      return branch.body.evaluate(branch.payload ? new Map([...env, [branch.payload.name, point(value.payload)]]) : env);
    }, shape.element, shape.fields, shape.key);
  }
  function iterate(node: Extract<Expression, { kind: "forall" | "exists" | "collect" }>, scope: ReadonlyMap<string, Plan>): Plan {
    const binders = node.bindings.map((binding: IterationBinding) => {
      if (binding.kind !== "collection-binding") return unsupported(binding, "Typed and pattern binders are not implemented");
      const source = form(binding.source, scope);
      requireCollection(binding.source, source);
      if (!source.element) return unsupported(binding, "The collection needs a common element shape");
      const { name } = binding.name;
      scope = extend(scope, name, slot(binding, name, source.element.bound, true, true, source.element.element, source.element.fields, source.element.key));
      return { source, name };
    });
    const traverse = (initial: Env, leaf: (local: Env) => void) => {
      const visit = (index: number, local: Env): void => budget(node, () => {
        if (index === binders.length) return leaf(local);
        const { source, name } = binders[index];
        for (const value of collection(node, source.evaluate(local)).items) visit(index + 1, new Map([...local, [name, point(value)]]));
      });
      visit(0, initial);
    };
    if (node.kind === "collect") {
      const filter = node.where && form(node.where, scope);
      if (filter) requireTruth(node.where!, filter);
      const item = form(node.yield.value, scope);
      requirePoint(node.yield.value, item);
      if (node.yield.kind === "map") {
        const key = form(node.yield.key, scope);
        requirePoint(node.yield.key, key);
        return plan(node, "Map", true, true, (env) => {
          const entries: [Point, Point][] = [];
          traverse(env, (local) => {
            if (!filter || member(unit, filter.evaluate(local))) {
              if (entries.length >= 100_000) return stop("exhausted", "Map point size budget exhausted", node.span);
              entries.push([actual(node, key.evaluate(local)), actual(node, item.evaluate(local))]);
            }
          });
          return point(new MapPoint(entries));
        }, item, undefined, key);
      }
      const sort = node.yield.kind === "set" ? "Set" : "List";
      return plan(node, sort, true, true, (env) => {
        const items: Point[] = [];
        traverse(env, (local) => {
          if (!filter || member(unit, filter.evaluate(local))) {
            if (items.length >= 100_000) return stop("exhausted", "Collection point size budget exhausted", node.span);
            items.push(actual(node, item.evaluate(local)));
          }
        });
        return point(collectionPoint(node, sort, items));
      }, item);
    }
    const body = form(node.body, scope);
    requireTruth(node.body, body);
    return plan(node, "Unit", false, true, (env) => {
      const all = node.kind === "forall";
      let verdict = all;
      traverse(env, (local) => {
        const holds = member(unit, body.evaluate(local));
        verdict = all ? verdict && holds : verdict || holds;
      });
      return truth(verdict);
    });
  }
  function requireCollection(node: Located, part: Plan): void {
    if (!part.point || (part.bound !== "List" && part.bound !== "Set")) invalid(node, "Expected a finite collection point");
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
      case "in": case "not in":
        requirePoint(node.left, left);
        if (right.bound === "Map") requirePoint(node.right, right, "Map");
        else requireCollection(node.right, right);
        return plan(node, "Unit", false, true, (env) => {
          const needle = actual(node, left.evaluate(env));
          const source = actual(node.right, right.evaluate(env));
          const found = source instanceof MapPoint ? source.has(needle) : source instanceof CollectionPoint && source.items.some((item) => pointsEqual(item, needle));
          return truth(found === (op === "in"));
        });
      case "union": case "intersection": case "difference": {
        requirePoint(node.left, left, "Set");
        requirePoint(node.right, right, "Set");
        const element = op === "union" ? joinElements(left, right) : left.element;
        return plan(node, "Set", true, true, (env) => {
          const a = collection(node, left.evaluate(env)).items, b = collection(node, right.evaluate(env)).items;
          const keys = new Set(b.map(pointKey));
          return point(collectionPoint(node, "Set", op === "union" ? [...a, ...b] : a.filter((item) => keys.has(pointKey(item)) === (op === "intersection"))));
        }, element);
      }
      case "++":
        if (left.bound === "List" && right.bound === "List") {
          requirePoint(node.left, left, "List");
          requirePoint(node.right, right, "List");
          const element = joinElements(left, right);
          return plan(node, "List", true, true, (env) => point(collectionPoint(node, "List", [
            ...collection(node, left.evaluate(env)).items, ...collection(node, right.evaluate(env)).items,
          ])), element);
        }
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
          const equal = a.kind === "point" ? b.kind === "point" && pointsEqual(a.value, b.value) : b.kind === "domain" && sameDomain(a, b);
          return truth(equal === (op === "="));
        });
      default: return unsupported(node, `Executable semantics do not cover ${op}`);
    }
  }
  function application(node: Expression, calleeExpression: Expression, arguments_: readonly CallArgument[] | undefined, scope: ReadonlyMap<string, Plan>): Plan {
    const head = calleeExpression.kind === "projection" ? calleeExpression.base : calleeExpression;
    if (head.kind !== "identifier") return unsupported(node, "Scalar semantics need a named family or descriptor");
    const { name } = head;
    const local = scope.get(name);
    if (local?.fieldDependency) return unsupported(node, "Dependent product fields are not implemented");
    if (local) return calleeExpression.kind === "identifier" && !arguments_ ? local : unsupported(node, "Scalar bindings cannot be projected or invoked");
    const resolved = references.get(referenceKey(head));
    const qualified = calleeExpression.kind === "projection";
    if (qualified !== (resolved?.segments.length === 2) || (qualified && resolved!.span.end.offset !== calleeExpression.span.end.offset)) {
      return unsupported(node, "Executable semantics do not cover projection");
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
      }, callee.body.element, callee.body.fields, callee.body.key);
    }
    if (primitive.has(name)) {
      if (arguments_) return invalid(node, `${name} is not a family`);
      if (name === "Unit" || name === "Null") return literal(node, name === "Unit" ? unit : null);
      return plan(node, name as Bound, false, true, () => domain(name as Bound));
    }
    if (name === "List" || name === "Set") {
      if (args.length !== 1) return invalid(node, `${name} requires one element descriptor`);
      const element = argument(args[0]);
      return plan(node, name, false, element.comparable, (env) => ({ kind: "domain", bound: name, element: element.evaluate(env) }), element);
    }
    if (name === "Map") {
      if (args.length !== 2) return invalid(node, "Map requires key and value descriptors");
      if (args[1].kind === "binder") return unsupported(args[1], "Dependent map domains are not implemented");
      const key = argument(args[0]), element = argument(args[1]);
      return plan(node, "Map", false, key.comparable && element.comparable, (env) => ({ kind: "domain", bound: "Map",
        key: key.evaluate(env), element: element.evaluate(env) }), element, undefined, key);
    }
    if (name === "Variant" || name === "TagIs") {
      const construct = name === "Variant";
      const label = args[construct ? 0 : 1];
      if (args.length !== 2 || label?.kind !== "string") return unsupported(node, `${name} needs a literal string tag`);
      const payload = argument(args[construct ? 1 : 0]);
      if (construct) {
        requirePoint(args[1], payload);
        return plan(node, "Sum", true, true, (env) => point(new VariantPoint(label.value, actual(node, payload.evaluate(env)))),
          undefined, new Map([[label.value, payload]]));
      }
      requirePoint(args[0], payload, "Sum");
      if (!payload.fields) return unsupported(node, "TagIs needs a known sum shape");
      if (!payload.fields.has(label.value)) return invalid(label, `Unknown variant tag ${JSON.stringify(label.value)}`);
      return plan(node, "Unit", false, true, (env) => {
        const value = actual(node, payload.evaluate(env));
        return truth(value instanceof VariantPoint && value.tag === label.value);
      });
    }
    if (name === "keys" || name === "entries") {
      if (args.length !== 1) return invalid(node, `${name} requires one point`);
      const source = argument(args[0]);
      if (name === "keys" && source.bound === "Record") {
        requirePoint(args[0], source, "Record");
        return plan(node, "Set", true, true, (env) => {
          const value = actual(node, source.evaluate(env));
          if (!(value instanceof RecordPoint)) return invalid(node, "Expected a record point");
          return point(collectionPoint(node, "Set", Object.keys(value.fields)));
        }, { bound: "String" });
      }
      requirePoint(args[0], source, "Map");
      const shape: Shape | undefined = name === "keys" ? source.key : source.key && source.element
        ? { bound: "Record", fields: new Map([["key", source.key], ["value", source.element]]) } : undefined;
      return plan(node, "Set", true, true, (env) => {
        const value = actual(node, source.evaluate(env));
        if (!(value instanceof MapPoint)) return invalid(node, "Expected a map point");
        const items = value.entries.map(([key, element]) => name === "keys" ? key : new RecordPoint([["key", key], ["value", element]]));
        return point(collectionPoint(node, "Set", items));
      }, shape);
    }
    if (name === "cardinality") {
      if (args.length !== 1) return invalid(node, "cardinality requires one collection point");
      const source = argument(args[0]);
      if (source.bound === "String") {
        requirePoint(args[0], source, "String");
        return plan(node, "Int", true, true, (env) => point(BigInt(String(actual(node, source.evaluate(env))).length)));
      }
      if (source.bound === "Map") {
        requirePoint(args[0], source, "Map");
        return plan(node, "Int", true, true, (env) => {
          const value = actual(node, source.evaluate(env));
          if (!(value instanceof MapPoint)) return invalid(node, "Expected a map point");
          return point(BigInt(value.entries.length));
        });
      }
      requireCollection(args[0], source);
      return plan(node, "Int", true, true, (env) => point(BigInt(collection(node, source.evaluate(env)).items.length)));
    }
    if (name === "Restricted") {
      const binder = args[1];
      if (args.length !== 2 || binder.kind !== "binder" || binder.parameters.length !== 1) return invalid(node, "Restricted requires a descriptor and one lexical binder");
      const base = argument(args[0]);
      const variable = binder.parameters[0].name;
      const predicateNode = binder.body;
      const predicate = form(predicateNode, extend(scope, variable, slot(binder, variable, base.bound, true, true, base.element, base.fields, base.key)));
      requireTruth(predicateNode, predicate);
      return plan(node, base.bound, false, false, (env) => {
        const descriptor = base.evaluate(env);
        return { kind: "domain", bound: base.bound, restriction: (value) => member(value, descriptor) && member(unit, predicate.evaluate(new Map([...env, [variable, point(value)]]))) };
      }, base.element, base.fields, base.key);
    }
    return unsupported(node, `Executable semantics do not cover ${name}`);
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
          scope = extend(scope, name, slot(parameter, name, domain.bound, true, true, domain.element, domain.fields, domain.key));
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
  function admit(target: Family, args: readonly Point[]): Env | undefined {
    if (!Array.isArray(args) || args.length !== target.formals.length) return stop("evaluation-error", `Expected ${target.formals.length} positional arguments`, target.node.span);
    const env = new Map<string, Descriptor>();
    for (const [index, { name, domain, node }] of target.formals.entries()) {
      const property = Object.getOwnPropertyDescriptor(args, index);
      if (!property || !("value" in property) || sortOf(property.value) === undefined) return stop("evaluation-error", "Expected a point argument", node.span);
      const value = property.value as Point;
      if (typeof value === "bigint") boundedInteger(node, value);
      if (!member(value, domain.evaluate(env))) return undefined;
      env.set(name, point(value));
    }
    return env;
  }

  function publicShape(shape: Shape): PointShape {
    return { sort: shape.bound, ...(shape.element ? { element: publicShape(shape.element) } : {}), ...(shape.key ? { key: publicShape(shape.key) } : {}),
      ...(shape.fields ? { fields: [...shape.fields].map(([name, field]) => ({ name, shape: publicShape(field) })) } : {}) };
  }
  const target = declarations.get(declarationId);
  if (!target) return { kind: "invalid-model", reason: `Unknown declaration ${declarationId}`, span };
  return attempt<FormedDeclaration>(() => {
    const formed = family(target);
    const { node, body, result, formals } = formed;
    const admitted = (args: readonly Point[]): Env => admit(formed, args) ?? stop("evaluation-error", "Arguments do not belong to their parameter domains", node.span);
    return {
      kind: "formed" as const,
      parameters: formals.map(({ name, domain }) => ({ name, ...publicShape(domain) })),
      ...(result ? { resultSort: result.bound } : {}),
      admits: (args) => attempt(() => ({ kind: "admission", admitted: admit(formed, args) !== undefined })),
      point: (args) => attempt(() => {
        requirePoint(node, body);
        return { kind: "point", value: actual(node, body.evaluate(admitted(args))) };
      }),
      accepts: (args, value) => attempt(() => {
        if (!result) return invalid(node, "No point contract was declared");
        if (!sortOf(value)) return stop("evaluation-error", "Expected a point observation", node.span);
        return { kind: "membership", member: member(value, result.evaluate(admitted(args))) };
      }),
      member: (args, value) => attempt(() => {
        if (!sortOf(value)) return stop("evaluation-error", "Expected a point observation", node.span);
        return { kind: "membership", member: member(value, body.evaluate(admitted(args))) };
      }),
      truth: (args) => attempt(() => {
        requireTruth(node, body);
        return { kind: "truth", value: member(unit, body.evaluate(admitted(args))) };
      }),
    } satisfies FormedDeclaration;
  });
}
