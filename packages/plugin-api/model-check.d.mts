import type { EncodedObservationValue, ObservationHost } from "./index.mjs";

type Position = Readonly<{ offset: number; line: number; column: number }>;
type Span = Readonly<{ file: string; start: Position; end: Position }>;
type Node<K extends string, Fields extends object = object> =
  K extends string ? Readonly<{ kind: K; span: Span } & Fields> : never;
type Identifier = Node<"identifier", { name: string }>;
type Field = Node<"field", { label: string; labelSpan: Span; value: ModelExpression }>;
type Pattern = Node<"variant-pattern", { tag: string; payload?: Identifier }>;
type Iteration =
  | Node<"domain-binding" | "collection-binding", { name: Identifier; source: ModelExpression }>
  | Node<"pattern-binding", { pattern: Pattern; source: ModelExpression }>;

export type DeclarationId = string;
export type ModelExpression =
  | Identifier | Node<"null" | "unit">
  | Node<"integer", { digits: string }>
  | Node<"string", { value: string }>
  | Node<"boolean", { value: boolean }>
  | Node<"group", { expression: ModelExpression }>
  | Node<"unary", { operator: "-" | "not"; operand: ModelExpression }>
  | Node<"binary", { operator: "+" | "-" | "*" | "++" | "union" | "intersection" | "difference" |
      "=" | "!=" | "<" | "<=" | ">" | ">=" | "in" | "not in" | "belongs to" | "not belongs to" |
      "and" | "or" | "implies" | "iff"; left: ModelExpression; right: ModelExpression }>
  | Node<"call", { callee: ModelExpression;
      arguments: readonly (ModelExpression | Node<"binder", { parameters: readonly Identifier[]; body: ModelExpression }>)[] }>
  | Node<"projection", { base: ModelExpression; label: string; labelSpan: Span }>
  | Node<"index", { base: ModelExpression; index: ModelExpression }>
  | Node<"let", { name: Identifier; value: ModelExpression; body: ModelExpression }>
  | Node<"if", { condition: ModelExpression; consequent: ModelExpression; alternative: ModelExpression }>
  | Node<"recursive", { name: Identifier; body: ModelExpression }>
  | Node<"product" | "record" | "sum", { fields: readonly Field[] }>
  | Node<"list" | "set", { items: readonly ModelExpression[] }>
  | Node<"map", { entries: readonly Node<"entry", { key: ModelExpression; value: ModelExpression }>[] }>
  | Node<"forall" | "exists", { bindings: readonly Iteration[]; body: ModelExpression }>
  | Node<"collect", { bindings: readonly Iteration[]; where?: ModelExpression; yield:
      Readonly<{ kind: "list" | "set"; value: ModelExpression }> |
      Readonly<{ kind: "map"; key: ModelExpression; value: ModelExpression }> }>
  | Node<"match", { subject: ModelExpression; cases: readonly Node<"case", { pattern: Pattern; body: ModelExpression }>[] }>;

export type ModelDeclaration = Node<"type", {
  id: DeclarationId;
  name: Identifier;
  parameters: readonly Node<"parameter", { name: Identifier; domain: ModelExpression }>[];
  result?: Node<"point" | "inclusion", { domain: ModelExpression }>;
  body: ModelExpression;
}>;

/** Formation and linking have completed. A backend must explicitly decline constructs it cannot translate. */
export type LinkedModel = Readonly<{
  digest: string;
  semanticRevision: string;
  declarations: readonly ModelDeclaration[];
  bindings: readonly Readonly<{ id: string; name: string; span: Span }>[];
  references: readonly Readonly<{ span: Span; targetId: DeclarationId }>[];
  lexicalReferences: readonly Readonly<{ span: Span; bindingId: string }>[];
}>;

export type ModelCarrier = Readonly<{ values: readonly EncodedObservationValue[]; provenance: string }>;
export type ModelCheckScope = Readonly<{
  /** Exact carrier used by scoped Unvibe evaluation. */
  carrier?: ModelCarrier;
  /** Backend search restrictions. Integer limits are inclusive decimal bounds, with mathematical arithmetic. */
  bounds?: readonly Readonly<{ binding: string; minimum: string; maximum: string }>[];
} & ({ kind: "finite" } | { kind: "depth"; maxSteps: number })>;

export type ModelSystem =
  | Readonly<{ kind: "behavior"; declaration: DeclarationId }>
  /** The initial and terminal predicates take a state. The next predicate takes two states. */
  | Readonly<{ kind: "symbolic"; state: DeclarationId; initial: DeclarationId; next: DeclarationId; terminal?: DeclarationId }>;
export type ModelProperty =
  | Readonly<{ kind: "invariant"; predicate: DeclarationId }>
  /** Every reachable nonterminal state has at least one outgoing model transition. */
  | Readonly<{ kind: "deadlock-free" }>
  /** Whenever trigger holds, response holds at that or a later state on each admitted execution. */
  | Readonly<{ kind: "leads-to"; trigger: DeclarationId; response: DeclarationId }>;
export type ModelFairness = Readonly<{ kind: "weak" | "strong"; action: DeclarationId }>;

export type ModelCheckQuery = Readonly<{
  scope: ModelCheckScope;
  claim: Readonly<{ kind: "truth" | "inhabitation"; declaration: DeclarationId; arguments?: readonly EncodedObservationValue[] }>
    | Readonly<{ kind: "behavior"; system: ModelSystem; property: ModelProperty;
        /** Each action is a two-state predicate on a transition of the system. */
        fairness?: readonly ModelFairness[];
        /** Add implicit self-loops at every state or only at terminal states (default).
         * This completion applies to temporal evaluation, not the deadlock check. */
        stuttering?: "terminal" | "all" }>;
}>;
export type ModelCheckRequest = ModelCheckQuery & Readonly<{
  apiVersion: 1;
  model: LinkedModel;
}>;

export type ModelTransition = Readonly<{
  id: number;
  from: number;
  to: number;
  event: Readonly<{ kind: "silent" }> | Readonly<{
    kind: "visible"; direction: "input" | "output";
    label: EncodedObservationValue; input: EncodedObservationValue; output: EncodedObservationValue;
  }>;
}>;
export type ModelTransitionGraph = Readonly<{
  states: readonly EncodedObservationValue[];
  initial: readonly number[];
  terminal: readonly number[];
  transitions: readonly ModelTransition[];
}>;
export type ModelEvaluation<T> =
  | Readonly<{ status: "available"; value: T }>
  | Readonly<{ status: "inconclusive" | "invalid"; reason: string }>;

export interface ModelCheckHost extends ObservationHost {
  readonly readBehavior: (declaration: DeclarationId) => ModelEvaluation<ModelTransitionGraph>;
  readonly evaluateTruth: (declaration: DeclarationId, args: readonly EncodedObservationValue[]) => ModelEvaluation<boolean>;
}

export type ModelWitness =
  | Readonly<{ kind: "assignment"; values: Readonly<Record<string, EncodedObservationValue>> }>
  | Readonly<{ kind: "trace"; states: readonly EncodedObservationValue[];
      /** Edge IDs for a projected graph. For a lasso, the last edge leads back to loopStart. */
      transitions?: readonly number[]; loopStart?: number }>;
/** A refuted inhabitation claim can carry scoped absence evidence when there is no value to return. */
export type ModelCounterexample = ModelWitness | Readonly<{ kind: "absence"; evidence?: string }>;
export type ModelCheckResult = Readonly<{ diagnostic?: string } & (
  | { status: "verified"; witness?: ModelWitness; evidence?: string }
  | { status: "refuted"; counterexample: ModelCounterexample }
  | { status: "unsupported" | "inconclusive" | "invalid" | "execution-fault"; reason: string }
)>;

export interface ModelCheckPlugin {
  readonly apiVersion: 1;
  readonly engine: Readonly<{ name: string; version: string }>;
  check(request: ModelCheckRequest, host: ModelCheckHost, signal?: AbortSignal): ModelCheckResult | Promise<ModelCheckResult>;
}
