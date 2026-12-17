import { nameOf, rules, tokens, type MemberDeclaration, type RuleNode, type Span } from "./model.ts";

const coreNames = new Set([
  "Never", "Unit", "Null", "Bool", "Int", "String", "Literal", "List", "Set", "Map", "Intersect", "Restricted", "El",
  "cardinality", "keys", "entries", "Members", "fold", "repeat", "codeUnits", "fromCodeUnits", "tag", "defined",
]);

type Scope = ReadonlySet<string>;
type Reference = { segments: readonly string[]; span: Span; headSpan: Span; mayBeConstructor?: boolean };
const childRules = (node: RuleNode) => node.children.filter((child) => child.kind === "rule");
const extend = (scope: Scope, names: readonly string[]): Scope => new Set([...scope, ...names]);
const identifiers = (node: RuleNode) => tokens(node).filter(({ type }) => type === "IDENT").map(({ text }) => text);
const fieldName = (node: RuleNode) => nameOf(rules(node, "valueName")[0] ?? node);
const patternBindings = (node: RuleNode) => tokens(node)[0]?.type === "IDENT" ? identifiers(node).slice(1) : identifiers(node);

/** Link names available from surface syntax. Tag identity and expression sorts need type elaboration. */
export function linkMember(declaration: MemberDeclaration, link: (reference: Reference) => void): void {
  function walk(node: RuleNode, scope: Scope, tagOperand = false): void {
    switch (node.rule) {
      case "postfix": {
        const [primary, ...suffixes] = childRules(node);
        const [head] = rules(primary, "valueName");
        if (head) {
          const name = nameOf(head);
          if (!scope.has(name) && !coreNames.has(name) && !/^U[₀-₉]+$/u.test(name)) {
            const field = suffixes[0] && rules(suffixes[0], "fieldName")[0];
            if (field) {
              link({ segments: [name, fieldName(field)], headSpan: head.span, span: { ...head.span, end: field.span.end } });
              suffixes.shift();
            } else {
              // A call head may be a sum constructor; its domain is not known at this stage.
              const mayBeConstructor = tagOperand || (suffixes[0] !== undefined && tokens(suffixes[0])[0]?.text === "(");
              link({ segments: [name], span: head.span, headSpan: head.span, mayBeConstructor });
            }
          }
        } else walk(primary, scope);
        for (const suffix of suffixes) walk(suffix, scope);
        return;
      }
      case "comparison": {
        const [left, , right] = childRules(node);
        walk(left, scope, tagOperand);
        if (right) {
          let head = left;
          while (head.rule !== "postfix" && childRules(head).length === 1) head = childRules(head)[0];
          const primary = rules(head, "primary")[0];
          const name = primary && rules(primary, "valueName")[0];
          walk(right, scope, !!name && nameOf(name) === "tag" && !scope.has("tag"));
        }
        return;
      }
      case "fieldName":
      case "pattern":
        return;
      case "binderBody":
        walk(rules(node, "expression")[0], extend(scope, identifiers(node)));
        return;
      case "letExpression":
        walk(rules(node, "letValue")[0], scope);
        walk(rules(node, "expression")[0], extend(scope, [nameOf(rules(node, "valueName")[0])]));
        return;
      case "recursiveType":
        walk(rules(node, "valueExpression")[0], extend(scope, identifiers(node)));
        return;
      case "matchCase":
        walk(rules(node, "expression")[0], extend(scope, patternBindings(rules(node, "pattern")[0])));
        return;
      case "forallBlock":
      case "existsBlock":
      case "collectBlock": {
        const [clauses, ...body] = childRules(node);
        let nested = scope;
        for (const clause of childRules(clauses)) {
          walk(rules(clause, "valueExpression")[0], nested);
          const [pattern] = rules(clause, "pattern");
          const bindings = pattern ? patternBindings(pattern) : identifiers(clause);
          nested = extend(nested, bindings);
        }
        for (const expression of body) walk(expression, nested);
        return;
      }
      case "productBlock": {
        // The CST does not distinguish a dependent product type from a product value.
        const fields = rules(node, "field");
        const fieldScope = extend(scope, fields.map((field) => fieldName(rules(field, "fieldName")[0])));
        for (const field of fields) walk(rules(field, "expression")[0], fieldScope);
        return;
      }
      default:
        for (const child of childRules(node)) walk(child, scope, tagOperand);
    }
  }
  let scope: Scope = new Set();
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
