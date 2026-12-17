export type Position = Readonly<{ offset: number; line: number; column: number }>;
export type Span = Readonly<{ file: string; start: Position; end: Position }>;
export type TokenNode = Readonly<{
  kind: "token";
  type: string;
  text: string;
  span: Span;
  // Integer digits are strings so JSON cannot lose precision.
  value?: string | boolean | null;
}>;
export type RuleNode = Readonly<{ kind: "rule"; rule: string; children: readonly SyntaxNode[]; span: Span }>;
export type SyntaxNode = RuleNode | TokenNode;
export type MemberKind = "type" | "operation" | "typestate" | "session" | "role" | "composition" | "refinement" | "constraint" | "predicate";
export type DeclarationKind = MemberKind | "module" | "externalModule";
type NamedDeclaration = Readonly<{ id: string; name: string; description?: string; syntax: RuleNode }>;
export type MemberDeclaration = NamedDeclaration & Readonly<{
  kind: MemberKind;
  segments: readonly [module: string, member: string];
  ownerId: string;
}>;
export type ModuleDeclaration = NamedDeclaration & Readonly<{
  segments: readonly [module: string];
  ownerId: null;
}> & (Readonly<{ kind: "module" }> | Readonly<{ kind: "externalModule"; adapter: string }>);
export type Declaration = ModuleDeclaration | MemberDeclaration;
export type Import = Readonly<{ path: string; span: Span } | { module: string; span: Span }>;
export type Comment = Readonly<{ type: "HASH_COMMENT" | "BLOCK_COMMENT"; text: string; span: Span }>;
export type Document = Readonly<{
  path: string;
  syntax: RuleNode;
  imports: readonly Import[];
  comments: readonly Comment[];
  // Source order, with module wrappers followed by their owned declarations.
  declarations: readonly Declaration[];
}>;

// Source-level identities; kind, raw quoting, and file path are not part of them.
export function declarationId(segments: Declaration["segments"]): string {
  return JSON.stringify(segments);
}

export type LoadedDocument = Omit<Document, "imports"> & Readonly<{ imports: readonly (Import & { file: string })[] }>;
export type Symbol = Readonly<{ id: string; name: string; kind: DeclarationKind | "binding"; span: Span }>;
export type ResolvedReference = Readonly<{ segments: readonly string[]; targetId: string; span: Span }>;
/** An explicit, resolved attachment in the source; it records no evidence or satisfaction status. */
export type SatisfactionObligation = Readonly<{ subjectId: string; constraintId: string; span: Span }>;
export type ModuleExport = Readonly<{ moduleId: string; name: string; targetId: string }>;
export type ContractLink = Readonly<{ targetId: string; segments: MemberDeclaration["segments"]; span: Span }>;
export type ModuleContract = Readonly<{
  moduleId: string;
  requires: readonly ContractLink[];
  provides: readonly ContractLink[];
}>;
export type Specification = Readonly<{
  entry: string;
  entries: readonly string[];
  files: readonly LoadedDocument[];
  symbols: readonly Symbol[];
  references: readonly ResolvedReference[];
  contracts: readonly ModuleContract[];
  exports: readonly ModuleExport[];
  satisfactionObligations: readonly SatisfactionObligation[];
}>;

export class SpecificationError extends Error {
  readonly span: Span;
  constructor(message: string, span: Span, options?: ErrorOptions) {
    super(`${span.file}:${span.start.line}:${span.start.column}: ${message}`, options);
    this.name = "SpecificationError";
    this.span = span;
  }
}

export class SpecificationSyntaxError extends SpecificationError {
  constructor(message: string, span: Span) {
    super(message, span);
    this.name = "SpecificationSyntaxError";
  }
}

export function atStart(file: string): Span {
  const start = { offset: 0, line: 1, column: 1 };
  return { file, start, end: start };
}

export function rules(node: RuleNode, rule: string): RuleNode[] {
  return node.children.filter((child): child is RuleNode => child.kind === "rule" && child.rule === rule);
}

export function tokens(node: RuleNode): TokenNode[] {
  return node.children.filter((child): child is TokenNode => child.kind === "token");
}

export function has(node: RuleNode, type: string): boolean {
  return tokens(node).some((token) => token.type === type);
}

export function tokenValue(token: TokenNode): string {
  if (token.type !== "STRING") return token.text;
  if (typeof token.value === "string") return token.value;
  // The grammar recognizes a superset; JSON.parse checks escapes and raw
  // controls and preserves the exact UTF-16 code units, even lone surrogates.
  try {
    return JSON.parse(token.text) as string;
  } catch {
    throw new SpecificationSyntaxError("Syntax error: Invalid JSON string", token.span);
  }
}

export function nameOf(node: RuleNode): string {
  return tokenValue(tokens(node)[0]);
}
