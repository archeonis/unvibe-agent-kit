import type { AstDeclaration, CallArgument, Identifier, IterationBinding } from "../core/ast.ts";
import { SpecificationError, type Span, type Symbol } from "../core/model.ts";
import { rejectCycles, type Edge } from "./link-graph.ts";

const coreNames = new Set([
  "Never", "Unit", "Null", "Bool", "Int", "String", "Quote", "El", "List", "Set", "Map", "Union", "Intersect", "Difference", "Restricted",
  "Variant", "TagIs", "DefinedTruth", "cardinality", "keys", "entries", "Members", "fold", "repeat", "codeUnits", "fromCodeUnits", "defined",
]);
export const isCoreName = (name: string): boolean => coreNames.has(name) || /^U[₀-₉]+$/u.test(name);

type Scope = ReadonlyMap<string, { id: string; dependency?: (span: Span) => void }>;
type Reference = { segments: readonly string[]; span: Span; headSpan: Span; bareCall?: true };
function distinctLabels(nodes: readonly { label: string; span: Span }[], description: string): string[] {
  const seen = new Set<string>();
  return nodes.map(({ label, span }) => {
    if (seen.has(label)) throw new SpecificationError(`Duplicate ${description} ${JSON.stringify(label)}`, span);
    seen.add(label);
    return label;
  });
}

/** Resolve surface references directly from the typed AST, without assigning descriptor shapes. */
export function linkMember(declaration: AstDeclaration, link: (reference: Reference) => void, noteCall?: (name: string, span: Span) => void,
  lexical?: { define(binding: Symbol): void; use(bindingId: string, span: Span): void }): void {
  function define(name: string, span: Span) {
    const id = JSON.stringify([declaration.id, "binding", span.start.offset]);
    lexical?.define({ id, name, span, kind: "binding" });
    return { id };
  }
  const extend = (scope: Scope, names: readonly Identifier[]): Scope => new Map([...scope, ...names.map(({ name, span }) => [name, define(name, span)] as const)]);
  function bindings(nodes: readonly IterationBinding[], scope: Scope): Scope {
    for (const binding of nodes) {
      walk(binding.source, scope);
      if (binding.kind !== "pattern-binding") scope = extend(scope, [binding.name]);
      else if (binding.pattern.payload) scope = extend(scope, [binding.pattern.payload]);
    }
    return scope;
  }
  function walk(root: CallArgument, initial: Scope): void {
    const pending: [CallArgument, Scope][] = [[root, initial]];
    for (let next; (next = pending.pop());) {
      const [node, scope] = next;
      const push = (...nodes: CallArgument[]) => { for (let i = nodes.length - 1; i >= 0; i--) pending.push([nodes[i], scope]); };
      switch (node.kind) {
        case "identifier": {
          const binding = scope.get(node.name);
          if (binding) { lexical?.use(binding.id, node.span); binding.dependency?.(node.span); }
          else if (!isCoreName(node.name)) link({ segments: [node.name], span: node.span, headSpan: node.span });
          break;
        }
        case "projection":
          if (node.base.kind === "identifier" && !scope.has(node.base.name)) {
            link({ segments: [node.base.name, node.label], span: node.span, headSpan: node.base.span });
          } else push(node.base);
          break;
        case "group": push(node.expression); break;
        case "unary": push(node.operand); break;
        case "binary": push(node.left, node.right); break;
        case "if": push(node.condition, node.consequent, node.alternative); break;
        case "call": {
          const { callee } = node;
          if (callee.kind === "identifier") noteCall?.(callee.name, callee.span);
          if (callee.kind === "identifier" && !scope.has(callee.name) && !isCoreName(callee.name)) {
            link({ segments: [callee.name], span: callee.span, headSpan: callee.span, bareCall: true });
            push(...node.arguments);
          } else push(callee, ...node.arguments);
          break;
        }
        case "index": push(node.base, node.index); break;
        case "binder": pending.push([node.body, extend(scope, node.parameters)]); break;
        case "let":
          pending.push([node.body, extend(scope, [node.name])]);
          push(node.value);
          break;
        case "recursive": pending.push([node.body, extend(scope, [node.name])]); break;
        case "match":
          walk(node.subject, scope);
          distinctLabels(node.cases.map(({ pattern }) => ({ label: pattern.tag, span: pattern.span })), "match case");
          for (const branch of node.cases) walk(branch.body, branch.pattern.payload ? extend(scope, [branch.pattern.payload]) : scope);
          break;
        case "forall": case "exists": pending.push([node.body, bindings(node.bindings, scope)]); break;
        case "collect": {
          const nested = bindings(node.bindings, scope);
          pending.push([node.yield.value, nested]);
          if (node.yield.kind === "map") pending.push([node.yield.key, nested]);
          if (node.where) pending.push([node.where, nested]);
          break;
        }
        case "list": case "set": push(...node.items); break;
        case "map": for (const { key, value } of [...node.entries].reverse()) push(key, value); break;
        case "record": case "sum":
          distinctLabels(node.fields.map(({ label, labelSpan }) => ({ label, span: labelSpan })), node.kind === "record" ? "record field" : "sum case");
          push(...node.fields.map(({ value }) => value));
          break;
        case "product": {
          distinctLabels(node.fields.map(({ label, labelSpan }) => ({ label, span: labelSpan })), "product field");
          const fields = node.fields.map(({ label, labelSpan }) => [label, define(label, labelSpan)] as const);
          const dependencies = new Map<string, Edge[]>();
          for (const field of node.fields) {
            const edges: Edge[] = [];
            const nested = new Map(scope);
            for (const [name, binding] of fields) nested.set(name, { ...binding, dependency: (span) => edges.push({ targetId: name, span }) });
            walk(field.value, nested);
            dependencies.set(field.label, edges);
          }
          rejectCycles(dependencies, "Cyclic product field dependency");
          break;
        }
        case "integer": case "string": case "boolean": case "unit": case "null": break;
        default: { const exhaustive: never = node; throw new Error(`Unknown AST node ${exhaustive}`); }
      }
    }
  }
  let scope: Scope = new Map();
  for (const parameter of declaration.parameters) {
    walk(parameter.domain, scope);
    scope = extend(scope, [parameter.name]);
  }
  if (declaration.result) walk(declaration.result.domain, scope);
  walk(declaration.body, scope);
}
