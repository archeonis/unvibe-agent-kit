import type { Import, Span } from "./model.ts";

export type AstNode<K extends string, Fields extends object = object> = K extends string ? Readonly<{ kind: K; span: Span } & Fields> : never;
export type Identifier = AstNode<"identifier", { name: string }>;
export type AstModule = AstNode<"module", {
  id: string;
  name: Identifier;
  description?: string;
  declarations: readonly AstDeclaration[];
  refinements?: readonly AstRefinement[];
  clauses: readonly ModuleClause[];
}>;
export type ModuleClause =
  | AstNode<"requires", { selectors: readonly (AstNode<"qualified", { module: Identifier; member: Identifier }> | AstNode<"wildcard", { module: Identifier }>)[] }>
  | AstNode<"provides", { names: readonly Identifier[] }>;
export type AstDeclaration = AstNode<"type", {
  id: string;
  name: Identifier;
  description?: string;
  parameters: readonly AstNode<"parameter", { name: Identifier; domain: Expression }>[];
  result?: AstNode<"point" | "inclusion", { domain: Expression }>;
  body: Expression;
}>;
export type RefinementReference = AstNode<"refinement-reference", { segments: readonly [string, string] }>;
export type ModelRefinementScope = AstNode<"model-scope", {
  settings: RefinementReference;
  sampling?: RefinementReference;
  carrier?: RefinementReference;
  invariant?: RefinementReference;
  witness?: RefinementReference;
  cases?: RefinementReference;
  key?: RefinementReference;
  symbolic?: Readonly<{initial:RefinementReference;next:RefinementReference;terminal?:RefinementReference}>;
}>;
export type AstRefinement = AstNode<"refinement", {
  id: string;
  name: Identifier;
} & ({mode:"truth"; claim:RefinementReference} | {
  claim: RefinementReference;
  scope: ModelRefinementScope;
} & ({ mode: "truth" | "safety" | "simulation" | "deadlock" | "inhabitation" | "constructive" | "inclusion" } | {
  mode: "leadsTo";
  trigger: RefinementReference;
  response: RefinementReference;
} | {
  mode: "reachability";
  target: RefinementReference;
} | {
  mode: "precedence" | "neverAfter";
  first: RefinementReference;
  second: RefinementReference;
} | {
  mode: "atMostOnce";
  first: RefinementReference;
}) | ({
  concrete: AstNode<"concrete-artifact", {
    path: string;
    carrier: RefinementReference;
    scope: RefinementReference;
    coverage?: RefinementReference;
    sampling?: RefinementReference;
  }> | AstNode<"observation-refinement", {
    observation: RefinementReference;
    scope: RefinementReference;
    carrier?: RefinementReference;
  }>;
} & ({
  mode: "traces";
  initial: RefinementReference;
  step: RefinementReference;
  gluing: RefinementReference;
} | {
  mode: "behavior";
  claim: RefinementReference;
  gluing: RefinementReference;
} | {
  mode: "predicate" | "operation";
  claim: RefinementReference;
})))>;
export type SourceAst = AstNode<"source", { imports: readonly Import[]; modules: readonly AstModule[] }>;

export type Literal =
  | AstNode<"integer", { digits: string }>
  | AstNode<"string", { value: string }>
  | AstNode<"boolean", { value: boolean }>
  | AstNode<"null"> | AstNode<"unit">;
export type BinaryOperator = "+" | "-" | "*" | "++" | "union" | "intersection" | "difference" |
  "=" | "!=" | "<" | "<=" | ">" | ">=" | "in" | "not in" | "belongs to" | "not belongs to" |
  "and" | "or" | "implies" | "iff";
export type Field = AstNode<"field", { label: string; labelSpan: Span; value: Expression }>;
export type MapEntry = AstNode<"entry", { key: Expression; value: Expression }>;
export type Pattern = AstNode<"variant-pattern", { tag: string; payload?: Identifier }>;
export type CallArgument = Expression | AstNode<"binder", { parameters: readonly Identifier[]; body: Expression }>;
export type IterationBinding =
  | AstNode<"domain-binding" | "collection-binding", { name: Identifier; source: Expression }>
  | AstNode<"pattern-binding", { pattern: Pattern; source: Expression }>;
export type Expression = Literal | Identifier
  | AstNode<"group", { expression: Expression }>
  | AstNode<"unary", { operator: "-" | "not"; operand: Expression }>
  | AstNode<"binary", { operator: BinaryOperator; left: Expression; right: Expression }>
  | AstNode<"call", { callee: Expression; arguments: readonly CallArgument[] }>
  | AstNode<"projection", { base: Expression; label: string; labelSpan: Span }>
  | AstNode<"index", { base: Expression; index: Expression }>
  | AstNode<"let", { name: Identifier; value: Expression; body: Expression }>
  | AstNode<"if", { condition: Expression; consequent: Expression; alternative: Expression }>
  | AstNode<"recursive", { name: Identifier; body: Expression }>
  | AstNode<"product" | "record" | "sum", { fields: readonly Field[] }>
  | AstNode<"list" | "set", { items: readonly Expression[] }>
  | AstNode<"map", { entries: readonly MapEntry[] }>
  | AstNode<"forall" | "exists", { bindings: readonly IterationBinding[]; body: Expression }>
  | AstNode<"collect", { bindings: readonly IterationBinding[]; where?: Expression; yield:
    Readonly<{ kind: "list" | "set"; value: Expression }> | Readonly<{ kind: "map"; key: Expression; value: Expression }> }>
  | AstNode<"match", { subject: Expression; cases: readonly AstNode<"case", { pattern: Pattern; body: Expression }>[] }>;
