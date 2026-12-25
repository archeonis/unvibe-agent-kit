import type { CallArgument, Expression, IterationBinding, Pattern } from "@archeonis/unvibe-language";

const label = (name: string) => JSON.stringify(name);
const pattern = ({ tag, payload }: Pattern) => `${label(tag)}${payload ? `(${payload.name})` : ""}`;
const binding = (node: IterationBinding): string => node.kind === "pattern-binding"
  ? `${pattern(node.pattern)} matches ${renderExpression(node.source)}`
  : `${node.name.name}${node.kind === "domain-binding" ? ": " : " in "}${renderExpression(node.source)}`;
function argument(node: CallArgument): string {
  if (node.kind !== "binder") return renderExpression(node);
  const names = node.parameters.map(({ name }) => name).join(", ");
  return `${node.parameters.length === 1 ? names : `(${names})`} => ${renderExpression(node.body)}`;
}

/** Render the AST for human-readable comparisons, independently of source layout. */
export function renderExpression(node: Expression): string {
  const show = renderExpression;
  switch (node.kind) {
    case "identifier": return node.name;
    case "integer": return node.digits;
    case "string": return JSON.stringify(node.value);
    case "boolean": return String(node.value);
    case "unit": case "null": return node.kind;
    case "group": return `(${show(node.expression)})`;
    case "unary": return `${node.operator}${node.operator === "not" ? " " : ""}${show(node.operand)}`;
    case "binary": return `${show(node.left)} ${node.operator} ${show(node.right)}`;
    case "call": return `${show(node.callee)}(${node.arguments.map(argument).join(", ")})`;
    case "projection": return `${show(node.base)}.${label(node.label)}`;
    case "index": return `${show(node.base)}[${show(node.index)}]`;
    case "let": return `let ${node.name.name} = ${show(node.value)} in ${show(node.body)}`;
    case "if": return `if ${show(node.condition)} then ${show(node.consequent)} else ${show(node.alternative)}`;
    case "recursive": return `recursive ${node.name.name}. ${show(node.body)}`;
    case "product": case "record": case "sum":
      return `${node.kind} ${node.fields.map((field) => `${label(field.label)}: ${show(field.value)}`).join(", ")} end ${node.kind}`;
    case "list": case "set": return `${node.kind === "set" ? "set" : ""}[${node.items.map(show).join(", ")}]`;
    case "map": return `map ${node.entries.map((entry) => `${show(entry.key)} -> ${show(entry.value)}`).join(", ")} end map`;
    case "forall": case "exists": return `${node.kind} ${node.bindings.map(binding).join(", ")} where ${show(node.body)} end ${node.kind}`;
    case "collect": return `collect ${node.yield.kind} ${node.bindings.map(binding).join(", ")}${node.where ? ` where ${show(node.where)}` : ""} yield ${node.yield.kind === "map" ? `${show(node.yield.key)} -> ` : ""}${show(node.yield.value)} end collect`;
    case "match": return `match ${show(node.subject)} ${node.cases.map((branch) => `case ${pattern(branch.pattern)} then ${show(branch.body)} end case`).join(" ")} end match`;
  }
}
