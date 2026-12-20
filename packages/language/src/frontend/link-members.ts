import { nameOf, rules, tokens, SpecificationError, type MemberDeclaration, type RuleNode, type Span } from "../core/model.ts";
import { rejectCycles, type Edge } from "./link-graph.ts";

const coreNames = new Set([
  "Never", "Unit", "Null", "Bool", "Int", "String", "Quote", "El", "List", "Set", "Map", "Union", "Intersect", "Difference", "Restricted",
  "Variant", "TagIs", "DefinedTruth", "cardinality", "keys", "entries", "Members", "fold", "repeat", "codeUnits", "fromCodeUnits", "defined",
]);
export const isV8CoreName = (name: string): boolean => coreNames.has(name) || /^U[₀-₉]+$/u.test(name);

type Scope = ReadonlyMap<string, ((span: Span) => void) | null>;
type Reference = { segments: readonly string[]; span: Span; headSpan: Span };
const children = (node: RuleNode) => node.children.filter((child) => child.kind === "rule");
const extend = (scope: Scope, names: readonly string[]): Scope => new Map([...scope, ...names.map((name) => [name, null] as const)]);
const identifiers = (node: RuleNode) => tokens(node).filter(({ type }) => type === "IDENT").map(({ text }) => text);
const fieldName = (node: RuleNode) => nameOf(rules(node, "name")[0] ?? node);
const labelNode = (node: RuleNode) => rules(node, "fieldName")[0];
const patternBindings = (node: RuleNode) => tokens(node)[0]?.type === "IDENT" ? identifiers(node).slice(1) : identifiers(node);
function distinctLabels(nodes: readonly RuleNode[], name: (node: RuleNode) => string, label: string): string[] {
  const seen = new Set<string>();
  return nodes.map((node) => {
    const value = name(node);
    if (seen.has(value)) throw new SpecificationError(`Duplicate ${label} ${JSON.stringify(value)}`, node.span);
    seen.add(value);
    return value;
  });
}

/** Resolve v8 surface references without assigning semantic descriptor shapes. */
export function linkMember(declaration: MemberDeclaration, link: (reference: Reference) => unknown): void {
  function walk(node: RuleNode, scope: Scope): void {
    for (;;) {
      switch (node.rule) {
        case "postfix": {
          const [primary, ...suffixes] = children(node);
          const [head] = rules(primary, "name");
          if (head) {
            const name = nameOf(head);
            scope.get(name)?.(head.span);
            const field = suffixes[0] && rules(suffixes[0], "fieldName")[0];
            if (!scope.has(name) && (field || !isV8CoreName(name))) {
              if (field) {
                link({ segments: [name, fieldName(field)], headSpan: head.span, span: { ...head.span, end: field.span.end } });
                suffixes.shift();
              } else link({ segments: [name], span: head.span, headSpan: head.span });
            }
          } else walk(primary, scope);
          for (const suffix of suffixes) walk(suffix, scope);
          return;
        }
        case "fieldName": case "pattern": return;
        case "binderBody":
          walk(rules(node, "expression")[0], extend(scope, identifiers(node)));
          return;
        case "letExpression":
          walk(rules(node, "letValue")[0], scope);
          walk(rules(node, "expression")[0], extend(scope, [nameOf(rules(node, "name")[0])]));
          return;
        case "recursiveType":
          walk(rules(node, "valueExpression")[0], extend(scope, identifiers(node)));
          return;
        case "matchBlock": {
          walk(rules(node, "valueExpression")[0], scope);
          const branches = rules(node, "matchCase");
          distinctLabels(branches.map((branch) => rules(branch, "pattern")[0]), nameOf, "match case");
          for (const branch of branches) walk(branch, scope);
          return;
        }
        case "matchCase":
          walk(rules(node, "expression")[0], extend(scope, patternBindings(rules(node, "pattern")[0])));
          return;
        case "forallBlock": case "existsBlock": case "collectBlock": {
          const [clauses, ...body] = children(node);
          let nested = scope;
          for (const clause of children(clauses)) {
            walk(rules(clause, "valueExpression")[0], nested);
            const [pattern] = rules(clause, "pattern");
            nested = extend(nested, pattern ? patternBindings(pattern) : identifiers(clause));
          }
          for (const expression of body) walk(expression, nested);
          return;
        }
        case "recordBlock": case "sumBlock": {
          const fields = rules(node, "field");
          distinctLabels(fields.map(labelNode), fieldName, node.rule === "recordBlock" ? "record field" : "sum case");
          for (const field of fields) walk(rules(field, "expression")[0], scope);
          return;
        }
        case "productBlock": {
          const fields = rules(node, "field");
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
        default: {
          const parts = children(node);
          if (parts.length === 1) { node = parts[0]; continue; }
          for (const child of parts) walk(child, scope);
          return;
        }
      }
    }
  }
  let scope: Scope = new Map();
  const [parameters] = rules(declaration.syntax, "parameters");
  for (const parameter of parameters ? rules(parameters, "parameter") : []) {
    walk(rules(parameter, "valueExpression")[0], scope);
    scope = extend(scope, identifiers(parameter));
  }
  for (const annotation of rules(declaration.syntax, "valueExpression")) walk(annotation, scope);
  for (const expression of rules(declaration.syntax, "expression")) walk(expression, scope);
}
