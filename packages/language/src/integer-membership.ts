import type { Declaration, Span, SyntaxNode, TokenNode } from "./model.ts";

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
  const [type, name, base, where, self, comparison, ...tail] = leaves;
  if (type?.type !== "TYPE" || !["IDENT", "STRING"].includes(name?.type) || base?.type !== "INT" ||
    where?.type !== "WHERE" || self?.type !== "SELF" || !["LT", "LTE"].includes(comparison?.type)) {
    return unsupported("Expected a direct int type with a single self < or self <= literal bound");
  }
  const negative = tail[0]?.type === "MINUS";
  const rest = negative ? tail.slice(1) : tail;
  const [digits, end, endType] = rest;
  if (rest.length !== 3 || digits?.type !== "UINT" || end?.type !== "END" || endType?.type !== "TYPE") {
    return unsupported("Expected only an integer literal and the end of the type");
  }
  const bound = BigInt(digits.text) * (negative ? -1n : 1n);
  return { kind: "evaluated", member: comparison.type === "LT" ? value < bound : value <= bound };
}
