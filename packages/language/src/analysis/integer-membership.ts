import type { Declaration, Span, SyntaxNode, TokenNode } from "../core/model.ts";

export type IntegerMembership = Readonly<
  { kind: "evaluated"; member: boolean } |
  { kind: "unsupported"; reason: string; span: Span }
>;

/** Evaluate only a direct integer type with one upper-bound comparison against a literal. */
export function evaluateIntegerMembership(declaration: Declaration, value: bigint): IntegerMembership {
  const unsupported = (reason: string): IntegerMembership => ({ kind: "unsupported", reason, span: declaration.syntax.span });
  if (typeof value !== "bigint") return unsupported("Expected an exact bigint input");
  if (declaration.kind !== "type") return unsupported("Expected a type declaration");
  const leaves: TokenNode[] = [];
  const pending: SyntaxNode[] = [declaration.syntax];
  while (pending.length) {
    const node = pending.pop()!;
    if (node.kind === "token") leaves.push(node);
    else for (let i = node.children.length - 1; i >= 0; i--) pending.push(node.children[i]);
  }
  const [type, name, equals, restricted, open, base, comma, binder, arrow, subject, comparison, ...tail] = leaves;
  if (type?.text !== "type" || name?.type !== "IDENT" || equals?.text !== "=" || restricted?.text !== "Restricted" ||
    open?.text !== "(" || base?.text !== "Int" || comma?.text !== "," || binder?.type !== "IDENT" ||
    arrow?.text !== "=>" || subject?.text !== binder.text || !["<", "<="].includes(comparison?.text)) {
    return unsupported("Expected Restricted(Int, x => x < N) or its inclusive variant");
  }
  const negative = tail[0]?.text === "-";
  const rest = negative ? tail.slice(1) : tail;
  const [digits, close, end, endType] = rest;
  if (rest.length !== 4 || digits?.type !== "INTEGER" || close?.text !== ")" || end?.text !== "end" || endType?.text !== "type") {
    return unsupported("Expected a single literal bound");
  }
  const bound = BigInt(digits.text) * (negative ? -1n : 1n);
  return { kind: "evaluated", member: comparison.text === "<" ? value < bound : value <= bound };
}
