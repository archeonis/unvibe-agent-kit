import { nameOf, rules, tokens, SpecificationError, type MemberDeclaration, type RuleNode, type Span } from "../core/model.ts";

import { rejectCycles, type Edge } from "./link-graph.ts";

const coreNames = new Set([
  "Never", "Unit", "Null", "Bool", "Int", "String", "Literal", "List", "Set", "Map", "Intersect", "Restricted", "El",
  "cardinality", "keys", "entries", "Members", "fold", "repeat", "codeUnits", "fromCodeUnits", "tag", "defined",
]);

const v8CoreNames = new Set([
  "Never", "Unit", "Null", "Bool", "Int", "String", "Quote", "El", "List", "Set", "Map", "Union", "Intersect", "Difference", "Restricted",
  "Variant", "TagIs", "DefinedTruth", "cardinality", "keys", "entries", "Members", "fold", "repeat", "codeUnits", "fromCodeUnits", "defined",
]);

export const isV8CoreName = (name: string): boolean => v8CoreNames.has(name) || /^U[₀-₉]+$/u.test(name);

// Ordinary calls take values. These unqualified Core forms introduce
// type positions or a binder whose body is not an ordinary value operand.
const typeArgumentIntrinsics = new Set(["List", "Set", "Map", "Intersect", "Restricted", "El", "Members"]);

type Scope = ReadonlyMap<string, boolean | ((span: Span) => void)>;
type Reference = { segments: readonly string[]; span: Span; headSpan: Span; mayBeConstructor?: boolean };
const childRules = (node: RuleNode) => node.children.filter((child) => child.kind === "rule");
const extend = (scope: Scope, names: readonly string[]): Scope => new Map([...scope, ...names.map((name) => [name, false] as const)]);
const identifiers = (node: RuleNode) => tokens(node).filter(({ type }) => type === "IDENT").map(({ text }) => text);
const fieldName = (node: RuleNode) => nameOf(rules(node, "valueName")[0] ?? rules(node, "name")[0] ?? node);
const labelNode = (node: RuleNode) => rules(node, "fieldName")[0];
function distinctLabels(nodes: readonly RuleNode[], name: (node: RuleNode) => string, label: string): string[] {
  const seen = new Set<string>();
  return nodes.map((node) => {
    const value = name(node);
    if (seen.has(value)) throw new SpecificationError(`Duplicate ${label} ${JSON.stringify(value)}`, node.span);
    seen.add(value);
    return value;
  });
}
const patternBindings = (node: RuleNode) => tokens(node)[0]?.type === "IDENT" ? identifiers(node).slice(1) : identifiers(node);

type ResolveReference = (reference: Reference) => MemberDeclaration | undefined;

type ResolveAnnotation = (owner: MemberDeclaration, head: RuleNode, field?: RuleNode) => MemberDeclaration | undefined;

function annotationReference(node: RuleNode) {
  for (;;) {
    const children = childRules(node);
    if (node.rule !== "postfix") {
      if (children.length !== 1 || tokens(node).some(({ text }) => text !== "(" && text !== ")")) return;
      [node] = children;
      continue;
    }
    const [primary, suffix, extra] = children;
    const [head] = rules(primary, "valueName");
    if (!head && !suffix) { node = primary; continue; }
    const field = suffix && rules(suffix, "fieldName")[0];
    if (head && !extra && (!suffix || field)) return { head, field };
    return;
  }
}

function isUniverseAnnotation(node: RuleNode, owner: MemberDeclaration, resolve: ResolveAnnotation, locals: ReadonlySet<string>): boolean {
  const seen = new Set<string>();
  for (;;) {
    const ref = annotationReference(node);
    if (!ref) return false;
    const { head, field } = ref;
    if (locals.has(nameOf(head))) return false;
    if (!field && /^U[₀-₉]+$/u.test(nameOf(head))) return true;
    const target = resolve(owner, head, field);
    if (target?.kind !== "type" || seen.has(target.id) || rules(target.syntax, "parameters").length) return false;
    seen.add(target.id);
    [node] = rules(target.syntax, "expression");
    owner = target;
    locals = new Set();
  }
}

export function expectsTypeArgument(callee: MemberDeclaration, formals: readonly RuleNode[], actuals: readonly RuleNode[], index: number,
  resolve: ResolveAnnotation, callerLocals: ReadonlySet<string>, caller = callee): boolean {
  const formal = formals[index];
  const annotation = formal && rules(formal, "valueExpression")[0];
  if (!annotation) return false;
  const earlier = formals.slice(0, index).map((part) => identifiers(part)[0]);
  const ref = annotationReference(annotation);
  const dependency = ref && !ref.field ? earlier.lastIndexOf(nameOf(ref.head)) : -1;
  if (dependency >= 0) {
    const [actual] = actuals[dependency] ? rules(actuals[dependency], "expression") : [];
    return !!actual && isUniverseAnnotation(actual, caller, resolve, callerLocals);
  }
  return isUniverseAnnotation(annotation, callee, resolve, new Set(earlier));
}

function createWalker(link: ResolveReference, resolveAnnotation: ResolveAnnotation, outerUse?: (span: Span) => void, step?: (span: Span) => void,
  caller?: MemberDeclaration, revision: "v7" | "v8" = "v7") {
  const nameRule = revision === "v8" ? "name" : "valueName";
  function walk(node: RuleNode, scope: Scope, tagOperand = false, valueContext = false): void {
    for (;;) {
    step?.(node.span);
    switch (node.rule) {
      case "postfix": {
        const [primary, ...suffixes] = childRules(node);
        const [head] = rules(primary, nameRule);
        let typeArguments: RuleNode | undefined;
        let target: MemberDeclaration | undefined;
        if (head) {
          const name = nameOf(head);
          const binding = scope.get(name);
          if (typeof binding === "function") binding(head.span);
          else if (binding) outerUse?.(head.span);
          const field = suffixes[0] && rules(suffixes[0], "fieldName")[0];
          const coreName = revision === "v8" ? isV8CoreName(name) : coreNames.has(name) || /^U[₀-₉]+$/u.test(name);
          const first = suffixes[0];
          if (!scope.has(name) && first && tokens(first)[0]?.text === "(" &&
              typeArgumentIntrinsics.has(name)) typeArguments = first;
          // Core names have special meaning only when unqualified. Resolve
          // dotted names even when the expected module was not loaded.
          if (!scope.has(name) && (field || !coreName)) {
            if (field) {
              target = link({ segments: [name, fieldName(field)], headSpan: head.span, span: { ...head.span, end: field.span.end } });
              suffixes.shift();
            } else {
              // A call head may be a sum constructor; its domain is not known at this stage.
              const mayBeConstructor = revision === "v7" && (tagOperand || (suffixes[0] !== undefined && tokens(suffixes[0])[0]?.text === "("));
              target = link({ segments: [name], span: head.span, headSpan: head.span, mayBeConstructor });
            }
          }
        } else {
          // A projection can return a type without making its base a type
          // position (for example a record containing a type-valued field).
          const firstToken = suffixes[0] && tokens(suffixes[0])[0]?.text;
          walk(primary, scope, tagOperand, valueContext || firstToken === "." || firstToken === "[");
        }
        const parameterList = target && rules(target.syntax, "parameters")[0];
        const parameters = parameterList ? rules(parameterList, "parameter") : [];
        for (const [index, suffix] of suffixes.entries()) {
          const token = tokens(suffix)[0]?.text;
          if (revision === "v7" && index === 0 && token === "(" && target && parameters.length) {
            const actuals = rules(suffix, "argument");
            const locals = new Set(scope.keys());
            for (const [argumentIndex, argument] of actuals.entries()) {
              const typeContext = expectsTypeArgument(target, parameters, actuals, argumentIndex, resolveAnnotation, locals, caller);
              walk(argument, scope, false, !typeContext);
            }
          } else walk(suffix, scope, false, token === "[" || token === "(" && suffix !== typeArguments);
        }
        return;
      }
      case "comparison": {
        const [left, operator, right] = childRules(node);
        const typeMembership = operator && tokens(operator).some(({ text }) => text === "belongs");
        // Comparison operands are values, except for the type on the right
        // of belongs to. A wrapper with no operator inherits its context.
        walk(left, scope, tagOperand, !!operator || valueContext);
        if (right) {
          let head = left;
          while (head.rule !== "postfix" && childRules(head).length === 1) head = childRules(head)[0];
          const primary = rules(head, "primary")[0];
          const name = primary && rules(primary, "valueName")[0];
          walk(right, scope, !!name && nameOf(name) === "tag" && !scope.has("tag"), !typeMembership);
        }
        return;
      }
      case "fieldName":
      case "pattern":
        return;
      case "binderBody":
        walk(rules(node, "expression")[0], extend(scope, identifiers(node)), false, valueContext);
        return;
      case "letExpression":
        // The initializer is a value expression; explicit exact/open
        // product descriptors still introduce a dependent field scope.
        walk(rules(node, "letValue")[0], scope, false, true);
        walk(rules(node, "expression")[0], extend(scope, [nameOf(rules(node, nameRule)[0])]), false, valueContext);
        return;
      case "recursiveType":
        walk(rules(node, "valueExpression")[0], extend(scope, identifiers(node)));
        return;
      case "matchBlock":
        // Scrutinize a value even when the match itself yields a type.
        walk(rules(node, "valueExpression")[0], scope, false, true);
        const branches = rules(node, "matchCase");
        if (revision === "v8") distinctLabels(branches.map((branch) => rules(branch, "pattern")[0]), nameOf, "match case");
        for (const branch of branches) walk(branch, scope, false, valueContext);
        return;
      case "matchCase":
        walk(rules(node, "expression")[0], extend(scope, patternBindings(rules(node, "pattern")[0])), false, valueContext);
        return;
      case "forallBlock":
      case "existsBlock":
      case "collectBlock": {
        const [clauses, ...body] = childRules(node);
        let nested = scope;
        for (const clause of childRules(clauses)) {
          const valueSource = clause.rule === "generator" || tokens(clause).some(({ text }) => text === "in");
          walk(rules(clause, "valueExpression")[0], nested, false, valueSource);
          const [pattern] = rules(clause, "pattern");
          const bindings = pattern ? patternBindings(pattern) : identifiers(clause);
          nested = extend(nested, bindings);
        }
        const yieldToken = node.rule === "collectBlock" ? tokens(node).find(({ text }) => text === "yield") : undefined;
        for (const expression of body) {
          // Keep the where predicate distinct from yielded elements or key/value pairs.
          const yieldValue = yieldToken !== undefined && expression.span.start.offset >= yieldToken.span.end.offset;
          walk(expression, nested, false, yieldValue);
        }
        return;
      }
      case "listLiteral":
      case "setLiteral":
      case "mapBlock":
        // Literal elements, keys and entries are value positions, regardless
        // of the context in which the surrounding collection is used.
        for (const child of childRules(node)) walk(child, scope, false, true);
        return;
      case "recordBlock": case "sumBlock":
        if (revision === "v8") {
          const fields = rules(node, "field");
          distinctLabels(fields.map(labelNode), fieldName, node.rule === "recordBlock" ? "record field" : "sum case");
          for (const field of fields) walk(rules(field, "expression")[0], scope);
          return;
        }
        for (const field of childRules(node)) walk(field, scope, tagOperand, valueContext);
        return;
      case "productBlock": {
        // A literal's labels do not bind its value expressions. Explicit
        // exact/open descriptors keep the dependent field scope even as values.
        const fields = rules(node, "field");
        if (revision === "v8") {
          const names = distinctLabels(fields.map(labelNode), fieldName, "product field");
          const dependencies = new Map<string, Edge[]>();
          for (const [index, field] of fields.entries()) {
            const edges: Edge[] = [];
            const bindings = new Map(scope);
            for (const name of names) bindings.set(name, (span) => edges.push({ targetId: name, span }));
            walk(rules(field, "expression")[0], bindings);
            dependencies.set(names[index], edges);
          }
          rejectCycles(dependencies, "Cyclic product field dependency");
          return;
        }
        const literal = revision === "v7" && valueContext && tokens(node)[0]?.text === "product";
        const fieldScope = literal ? scope : extend(scope, fields.map((field) => fieldName(rules(field, "fieldName")[0])));
        for (const field of fields) walk(rules(field, "expression")[0], fieldScope, false, literal);
        return;
      }
      default: {
        const children = childRules(node);
        // Grammar precedence wrappers do not each need a JS stack frame.
        if (children.length === 1) { node = children[0]; continue; }
        for (const child of children) walk(child, scope, tagOperand, valueContext);
        return;
      }
    }
    }
  }
  return walk;
}

/** Visit references to the selected outer bindings, respecting nested shadowing. */
export function visitOuterBindings(root: RuleNode, names: readonly string[], use: (span: Span) => void, step: (span: Span) => void, resolve: ResolveReference, resolveAnnotation: ResolveAnnotation): void {
  createWalker(resolve, resolveAnnotation, use, step)(root, new Map(names.map((name) => [name, true])));
}

/** Link names available from surface syntax. Tag identity and expression sorts need type elaboration. */
export function linkMember(declaration: MemberDeclaration, link: ResolveReference, resolveAnnotation: ResolveAnnotation, revision: "v7" | "v8"): void {
  const walk = createWalker(link, resolveAnnotation, undefined, undefined, declaration, revision);
  let scope: Scope = new Map();
  const [parameters] = rules(declaration.syntax, "parameters");
  for (const parameter of parameters ? rules(parameters, "parameter") : []) {
    walk(rules(parameter, "valueExpression")[0], scope);
    scope = extend(scope, identifiers(parameter));
  }
  for (const annotation of rules(declaration.syntax, "valueExpression")) walk(annotation, scope);
  const expressionScope = declaration.kind === "refinement"
    ? extend(scope, tokens(declaration.syntax).some(({ text }) => text === "gluing") ? ["concrete", "abstract"] : ["concrete"])
    : scope;
  for (const expression of rules(declaration.syntax, "expression")) walk(expression, expressionScope);
}
