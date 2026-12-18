import type { Span } from "./model.ts";

export type SemanticValue = bigint | string | boolean | null;
export type ScalarSort = "Int" | "String" | "Bool" | "Null";
export type Sort = ScalarSort | "Prop";
export type SemanticDiagnostic = Readonly<{
  kind: "unsupported" | "invalid-model" | "evaluation-error" | "exhausted";
  reason: string;
  span: Span;
}>;

type Located = Readonly<{ span: Span }>;
export type Binding = Located & Readonly<{ id: number; sort: ScalarSort }>;
export type Domain = Located & Readonly<{ sort: ScalarSort }> & (
  { readonly kind: "primitive" } |
  { readonly kind: "restricted"; readonly base: Domain; readonly binder: Binding; readonly predicate: Expression }
);
export type Binary = "+" | "-" | "*" | "=" | "!=" | "<" | "<=" | ">" | ">=" | "and" | "or" | "implies" | "iff";
export type Expression = Located & Readonly<{ sort: Sort }> & (
  { readonly kind: "literal"; readonly value: SemanticValue } |
  { readonly kind: "binding"; readonly binder: Binding } |
  { readonly kind: "let"; readonly binder: Binding; readonly value: Expression; readonly body: Expression } |
  { readonly kind: "if"; readonly condition: Expression; readonly yes: Expression; readonly no: Expression } |
  { readonly kind: "unary"; readonly op: "not" | "-"; readonly operand: Expression } |
  { readonly kind: "binary"; readonly op: Binary; readonly left: Expression; readonly right: Expression } |
  { readonly kind: "membership"; readonly value: Expression; readonly domain: Domain; readonly negate: boolean } |
  { readonly kind: "call"; readonly definition: Callable; readonly args: readonly Expression[] }
);

export type Callable = Located & Readonly<{
  kind: "term" | "predicate";
  declarationId: string;
  params: readonly Binding[];
  body: Expression;
}>;
export type Abstraction = Located & Readonly<{
  kind: "abstraction";
  declarationId: string;
  concrete: Domain;
  abstract: Domain;
  binder: Binding;
  mapping: Expression;
}>;
export type Executable = Callable | Abstraction | (Located & Readonly<{ kind: "type"; declarationId: string; domain: Domain }>);
export type Compilation = Readonly<{ kind: "compiled"; executable: Executable }> | SemanticDiagnostic;
export type Evaluation = Readonly<{ kind: "evaluated"; value: SemanticValue }> | SemanticDiagnostic;
export type EvaluationOptions = Readonly<{ maxSteps?: number; maxIntegerBits?: number }>;
export type RefinementCase = Readonly<{ kind: "outside-concrete" } | { kind: "preserved" | "violation"; abstract: SemanticValue }> | SemanticDiagnostic;

// Internal control transfer preserves the diagnostic at the node that emitted it.
export class SemanticStop extends Error {
  constructor(readonly diagnostic: SemanticDiagnostic) { super(diagnostic.reason); }
}
export function stop(kind: SemanticDiagnostic["kind"], reason: string, span: Span): never {
  throw new SemanticStop({ kind, reason, span });
}

export function indexedArgument<T>(array: readonly T[], index: number, span: Span): T {
  const slot = Object.getOwnPropertyDescriptor(array, index);
  if (!slot || !("value" in slot)) return stop("evaluation-error", `Expected an own data element at index ${index}`, span);
  return slot.value as T;
}

export function scalarSort(value: unknown): ScalarSort | undefined {
  if (value === null) return "Null";
  switch (typeof value) {
    case "bigint": return "Int";
    case "string": return "String";
    case "boolean": return "Bool";
  }
}