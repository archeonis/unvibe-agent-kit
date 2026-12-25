import type { EncodedObservationValue, ObservationHost, ObservationValue } from "./index.mjs";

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
export type ModelCheckScopeKind = "finite" | "depth" | "unbounded";
export type ModelCheckScope = Readonly<{
  /** Exact carrier used by scoped Unvibe evaluation. */
  carrier?: ModelCarrier;
  workLimit?: number;
  /** Backend search restrictions. Integer limits are inclusive decimal bounds, with mathematical arithmetic. */
  bounds?: readonly Readonly<{ binding: string; minimum: string; maximum: string }>[];
} & ({
  kind: "finite";
} | {
  kind: "depth";
  maxSteps: number;
} | {
  /** Mathematical scalar domains. Finite inner expressions can use authored finite literals. */
  kind: "unbounded";
  carrier?: never;
  bounds?: never;
})>;

export type ModelSystem =
  | Readonly<{ kind: "behavior" | "simulation-concrete"; declaration: DeclarationId }>
  /** The initial and terminal predicates take a state. The next predicate takes two states. */
  | Readonly<{ kind: "symbolic"; state: DeclarationId; initial: DeclarationId; next: DeclarationId; terminal?: DeclarationId }>;
export type ModelProperty =
  | Readonly<{ kind: "invariant"; predicate: DeclarationId }>
  | Readonly<{ kind: "reachability"; target: DeclarationId }>
  | Readonly<{ kind: "precedence" | "never-after"; first: DeclarationId; second: DeclarationId; key: DeclarationId }>
  | Readonly<{ kind: "at-most-once"; first: DeclarationId; key: DeclarationId }>
  /** Every reachable nonterminal state has at least one outgoing model transition. */
  | Readonly<{ kind: "deadlock-free" | "no-silent-divergence" | "no-preterminal-cycles" }>
  /** Whenever trigger holds, response holds at that or a later state on each admitted execution. */
  | Readonly<{ kind: "leads-to"; trigger: DeclarationId; response: DeclarationId }>;
export type ModelFairness = Readonly<{ kind: "weak" | "strong"; action: DeclarationId }>;

export type ModelCheckQuery = Readonly<{
  scope: ModelCheckScope;
  /** Optional candidate supplied for backend validation. */
  witness?: EncodedObservationValue;
  replay?: ModelWitness;
  claim: Readonly<{ kind: "truth" | "inhabitation"; declaration: DeclarationId; arguments?: readonly EncodedObservationValue[] }>
    | Readonly<{ kind:"inclusion"; declaration:DeclarationId }>
    | Readonly<{ kind:"constructive"; declaration:DeclarationId;
        cases?:Readonly<{values:readonly EncodedObservationValue[]; provenance:string}> }>
    /** Relation existence. Check progress independently on the concrete graph. */
    | Readonly<{ kind: "simulation"; declaration: DeclarationId }>
    | Readonly<{ kind: "behavior"; system: ModelSystem; property: ModelProperty;
        /** Each action is a two-state predicate on a transition of the system. */
        fairness?: readonly ModelFairness[];
        /** The default excludes an infinite implicit pause while a nonterminal step is enabled.
         * The "all" setting admits implicit pauses even when steps are enabled.
         * These settings apply to temporal evaluation. */
        stuttering?: "terminal" | "all" }>;
}>;
export type ModelCheckRequest = ModelCheckQuery & Readonly<{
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

export type ModelSimulation = Readonly<{
  concrete: readonly EncodedObservationValue[];
  abstract: readonly EncodedObservationValue[];
  pairs: readonly Readonly<{concrete:number; abstract:number; admitted:boolean; matches:readonly (readonly number[])[]}>[];
  coverage: readonly (readonly number[])[];
  proposed?: readonly number[];
}>;

export type ModelCheckHost = ObservationHost & Readonly<{
  readonly readBehavior: (declaration: DeclarationId, side?: "simulation-concrete") => ModelEvaluation<ModelTransitionGraph>;
  readonly readConstruction: (declaration:DeclarationId,
    cases:readonly EncodedObservationValue[]) => ModelEvaluation<readonly ConstructionCase[]>;
  readonly readSet: (value: ObservationValue) => readonly ObservationValue[] | undefined;
  readonly readSimulation: (declaration: DeclarationId, witness?: EncodedObservationValue) => ModelEvaluation<ModelSimulation>;
  readonly evaluateTruth: (declaration: DeclarationId, args: readonly EncodedObservationValue[]) => ModelEvaluation<boolean>;
  readonly evaluateMembership: (declaration: DeclarationId, args: readonly EncodedObservationValue[],
    value: EncodedObservationValue) => ModelEvaluation<boolean>;
  readonly evaluatePoint: (declaration: DeclarationId, args: readonly EncodedObservationValue[]) => ModelEvaluation<EncodedObservationValue>;
}>;

export type ConstructionCase = Readonly<{args:readonly EncodedObservationValue[]; outcome?:EncodedObservationValue; failure?:"undefined-result" | "inadmissible-result"}>;

export type ModelWitness =
  | Readonly<{ kind:"reachable"; states:readonly Readonly<{ state:number; depth:number; parent?:number }>[] }>
  | Readonly<{ kind:"closed"; states:readonly number[] }>
  | Readonly<{ kind: "assignment"; values: Readonly<Record<string, EncodedObservationValue>> }>
  | Readonly<{ kind: "relation"; pairs: EncodedObservationValue }>
  | Readonly<{ kind: "trace"; states: readonly EncodedObservationValue[];
      /** Projected edge IDs. Null denotes a stutter. A lasso closes at loopStart. */
      transitions?: readonly (number | null)[]; loopStart?: number }>;
/** Evidence for an actual path, with edge identities independent of projection order. */
export type ModelTrace = Readonly<{ kind: "trace"; states: readonly EncodedObservationValue[];
  transitions: readonly (string | null)[]; loopStart?: number }>;
/** Refuted inhabitation and relation existence can report scoped absence. */
export type ModelCounterexample = ModelWitness | Readonly<{ kind: "absence"; evidence?: string }>;
/** A trusted conclusion without a portable replay or an independently checked proof. */
export type SolverConclusion = Readonly<{
  conclusion: "unsat";
  translationRevision: string;
}>;
export type ProofIdentity = Readonly<{
  version: 1;
  scope: "unbounded";
  fragment: string;
  model: string;
  semanticRevision: string;
  statement: string;
  claim: Readonly<{state:DeclarationId;initial:DeclarationId;next:DeclarationId;invariant:DeclarationId}>;
  toolchain: Readonly<{version:string;binary:string;runtime:string}>;
  imports: readonly string[];
  axioms: readonly string[];
}>;
export type CheckedModelProof = ProofIdentity & Readonly<{
  proof: string;
  usedAxioms: Readonly<Record<string,readonly string[]>>;
  witnesses: Readonly<{initial:string;step:readonly [string,string]}>;
}>;
export type ModelCheckResult = Readonly<{ diagnostic?: string; solver?: SolverConclusion;
  checkedProof?: CheckedModelProof;
  proofDraft?: Readonly<{identity:ProofIdentity;source:string}>;
} & (
  | { status: "verified"; witness?: ModelWitness; evidence?: string }
  | { status: "refuted"; counterexample: ModelCounterexample }
  | { status: "unsupported" | "inconclusive" | "invalid" | "execution-fault"; reason: string }
)>;
