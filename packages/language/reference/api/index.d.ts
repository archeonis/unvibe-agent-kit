/** Proposed public API only. No runtime, parser or verifier is shipped here. */
export type Digest = string;
export type SymbolRef = Readonly<{ module: string; name: string }>;
export type DescriptorRef = Readonly<{
    model: Digest;
    symbol: SymbolRef;
    arguments: readonly Point[];
}>;
/** A canonical point, not an arbitrary JavaScript object or descriptor.
 * Constructors/admission enforce normalization and reject duplicate keys.
 */
export type Point =
    | Readonly<{ kind: "int"; value: bigint }>
    | Readonly<{ kind: "string"; value: string }>
    | Readonly<{ kind: "bool"; value: boolean }>
    | Readonly<{ kind: "unit" | "null" }>
    | Readonly<{ kind: "record"; fields: readonly (readonly [string, Point])[] }>
    | Readonly<{ kind: "list" | "set"; items: readonly Point[] }>
    | Readonly<{ kind: "map"; entries: readonly (readonly [Point, Point])[] }>
    | Readonly<{ kind: "variant"; tag: string; payload: Point }>
    | Readonly<{ kind: "quote"; descriptor: DescriptorRef }>;

export type Source = Readonly<{ id: string; text: string; digest: Digest }>;
export type SourceResolver = Readonly<{
    byPath: (from: string, path: string) => Promise<Source>;
    byModule: (module: string) => Promise<readonly Source[]>;
}>;
export type Diagnostic = Readonly<{
    code: string; message: string; source?: string;
    span?: readonly [number, number];
}>;
/** Resolved, source-located descriptor syntax. This is the data-level
 * frontend boundary; semantic evaluation remains explicit.
 */
export type SourceSpan = Readonly<{ source: string; start: number; end: number }>;
export type ExpressionNode = Readonly<{
    id: string;
    kind: "name" | "literal" | "application" | "operator" | "selection" |
          "product" | "record" | "sum" | "recursive" | "collection" |
          "collect" | "quantifier" | "match" | "let" | "conditional" | "binder";
    span: SourceSpan;
    children: readonly ExpressionNode[];
    symbol?: SymbolRef;
    lexicalId?: string;
    operator?: string;
    label?: string;
    literal?: Point;
}>;
export type Parameter = Readonly<{ name: string; lexicalId: string; domain: ExpressionNode; span: SourceSpan }>;
export type TypeDefinition = Readonly<{
    symbol: SymbolRef;
    parameters: readonly Parameter[];
    result?: Readonly<{ kind: "inclusion" | "point"; domain: ExpressionNode }>;
    body: ExpressionNode;
    span: SourceSpan;
    description?: string;
    obligations: readonly string[];
}>;
export type Module = Readonly<{
    name: string;
    source: string;
    requires: readonly SymbolRef[];
    provides: readonly SymbolRef[];
    definitions: readonly TypeDefinition[];
    description?: string;
}>;
/** Canonical digest includes resolved sources, semantic revision and normalized model. */
export type Model = Readonly<{
    semanticRevision: "8-candidate-0.3";
    digest: Digest;
    exports: readonly SymbolRef[];
    modules: readonly Module[];
    sources: readonly Source[];
}>;
export type LoadResult =
    | Readonly<{ status: "loaded"; model: Model; obligations: readonly Obligation[] }>
    | Readonly<{ status: "invalid" | "incomplete" | "execution-fault"; diagnostics: readonly Diagnostic[] }>;
export type Obligation = Readonly<{
    id: string;
    kind: "formation" | "inclusion" | "point" | "truth" | "admission" | "inhabitation";
    symbol: SymbolRef;
    dependencies: readonly string[];
}>;
export type ModelEndpoint = Readonly<{ kind: "model"; descriptor: DescriptorRef }>;
export type ArtifactRef = Readonly<{
    locator: string; revision: string; contentDigest: Digest;
}>;
export type AdapterRef = Readonly<{ id: string; digest: Digest; target: string }>;
export type ArtifactEndpoint = Readonly<{
    kind: "artifact"; artifact: ArtifactRef;
    /** Type of the independently acquired concrete representation; not an expected result. */
    descriptor: DescriptorRef;
    adapter: AdapterRef;
}>;
export type Endpoint = ModelEndpoint | ArtifactEndpoint;
export type ClaimArgument =
    | Readonly<{ kind: "quote"; endpoint: "abstract" | "concrete" }>
    | Readonly<{ kind: "descriptor-quote"; descriptor: DescriptorRef }>
    | Readonly<{ kind: "point"; value: Point }>
    | Readonly<{ kind: "model-point"; descriptor: DescriptorRef }>
    | Readonly<{ kind: "evidence-point"; slot: string }>;
/** Must resolve to a well-formed truth-domain result. Evidence points fill only
 * explicitly declared slot names. Claim is an ordinary DSL family invocation.
 */
export type ClaimTemplate = Readonly<{
    model: Digest; family: SymbolRef; arguments: readonly ClaimArgument[];
}>;
export type RefinementDeclaration = Readonly<{
    id: string; abstract: ModelEndpoint; concrete: Endpoint; claim: ClaimTemplate;
    /** Domain-specific points (H, G, simulation models, etc.) occur as typed
     * claim arguments or admitted evidence slots, never an opaque truth callback. */
    evidenceSlots: readonly Readonly<{ name: string; type: DescriptorRef; origin: "observation" | "witness" }>[];
}>;
/** Registered claim. Registration is not verification. */
export type Refinement = Readonly<{ digest: Digest; declaration: RefinementDeclaration }>;
export type Scope = Readonly<{
    digest: Digest;
    /** Host resolves explicit canonical point carriers and quote catalogs from this ref. */
    profile: string;
}>;
export type Plan =
    | Readonly<{ kind: "complete-finite"; scope: Scope; inputs: readonly Point[] }>
    | Readonly<{ kind: "sample"; scope: Scope; inputs: readonly Point[]; seed?: string }>
    | Readonly<{ kind: "proof"; scope?: Scope; certificate?: string }>
    | Readonly<{ kind: "judgment"; scope?: Scope; rubric: string }>;
export type Evidence = Readonly<{
    refinementDigest: Digest; verifierId: string; verifierDigest: Digest;
    policyDigest: Digest; evidenceDigest: Digest; semanticRevision: "8-candidate-0.3";
    artifactDigest?: Digest; adapterDigest?: Digest; scopeDigest?: Digest;
    assumptions: readonly string[]; dependencies: readonly Digest[];
}>;
export type Coverage = Readonly<{
    attempted: readonly Point[]; completed: readonly Point[];
    missing: readonly Point[];
    basis: "sample" | "exhaustive-input-and-outcome" | "complete-extraction" | "proof" | "judgment";
    completenessEvidence?: Digest;
}>;
/** A target exception is an outcome if the model admits it. Infrastructure
 * failure/timeout is distinct and never merely an empty observed set. */
export type Observation =
    | Readonly<{ kind: "returned" | "target-threw"; input: Point; concrete: Point; receipt: Digest }>
    | Readonly<{ kind: "incomplete" | "execution-fault"; input: Point; diagnostics: readonly Diagnostic[] }>;
export type AcquisitionRequest = Readonly<{
    artifact: ArtifactRef; target: string; inputs: readonly Point[];
    slots: readonly string[]; plan: Plan;
    /** No abstract expected output or verifier truth result is sent to the adapter. */
}>;
export type AcquisitionResult = Readonly<{
    observations: readonly Observation[];
    slots: readonly Readonly<{ name: string; value: Point; receipt: Digest }>[];
    coverage: Coverage;
    observedArtifactDigest: Digest;
}>;
export type ObservationAdapter = Readonly<{
    id: string; digest: Digest;
    acquire: (request: AcquisitionRequest) => Promise<AcquisitionResult>;
}>;
export type VerificationPolicy = Readonly<{
    digest: Digest;
    verifierId: string; verifierDigest: Digest;
    acceptedArtifactAdapters: readonly AdapterRef[];
    requiredCoverage: "complete" | "sample" | "judgment";
    allowScopedProof: boolean;
}>;
export type VerificationResult =
    | Readonly<{ status: "verified"; strength: "scoped" | "unbounded"; evidence: Evidence; coverage: Coverage }>
    | Readonly<{ status: "refuted"; counterexample: Point; evidence: Evidence; coverage: Coverage }>
    | Readonly<{ status: "not-falsified"; evidence: Evidence; coverage: Coverage }>
    | Readonly<{ status: "assessed"; judgment: "accepted" | "rejected" | "undetermined"; report: string; evidence: Evidence; coverage: Coverage }>
    | Readonly<{ status: "invalid" | "incomplete" | "execution-fault"; diagnostics: readonly Diagnostic[]; evidence?: Evidence; coverage?: Coverage }>;
export type Unvibe = Readonly<{
    load: (request: Readonly<{ roots: readonly Source[]; resolver: SourceResolver }>) => Promise<LoadResult>;
    refinement: (declaration: RefinementDeclaration) => Refinement;
    verify: (refinement: Refinement, request: Readonly<{ plan: Plan; policy: VerificationPolicy }>) => Promise<VerificationResult>;
}>;
/** Runtime factory is a contract for the future package, not implemented. */
export declare function createUnvibe(config: Readonly<{
    adapters: readonly ObservationAdapter[];
    /** Trusted registry, scopes, proof backends and policies are provisioned by the caller's trusted environment. */
    trustRegistry: string;
}>): Unvibe;
