import type { Span } from "./model.ts";

export type SemanticDiagnostic = Readonly<{
  kind: "unsupported" | "invalid-model" | "evaluation-error" | "execution-fault" | "undefined" | "incomplete" | "exhausted";
  reason: string;
  span: Span;
}>;

// Internal control transfer preserves the diagnostic at the node that emitted it.
export class SemanticStop extends Error {
  constructor(readonly diagnostic: SemanticDiagnostic) { super(diagnostic.reason); }
}

export function stop(kind: SemanticDiagnostic["kind"], reason: string, span: Span): never {
  throw new SemanticStop({ kind, reason, span });
}
