export const apiVersion = 1;
export const pointEncoding = "unvibe-point-v1";

export type ModelRef = Readonly<{
    snapshot: string;
    entrypoints: readonly string[];
    languageVersion: string;
    semanticsVersion: string;
}>;

export type SymbolRef = Readonly<{snapshot: string; symbol: string}>;
export type SourceRef = Readonly<{snapshot: string; file: string; start: number; end: number}>;
export type LinkedSymbol = Readonly<{id: string; name: string; source: SourceRef}>;
export type LinkedReference = Readonly<{source: SourceRef; target: SymbolRef}>;
export type LinkedModel = Readonly<{
    model: ModelRef;
    sources: readonly Readonly<{id: string; digest: string}>[];
    modules: readonly LinkedSymbol[];
    declarations: readonly LinkedSymbol[];
    binders: readonly LinkedSymbol[];
    references: readonly LinkedReference[];
    lexicalReferences: readonly LinkedReference[];
    imports: readonly Readonly<{source: SourceRef; target: string}>[];
}>;

export type VerificationScope =
    | Readonly<{kind: "derived"; domain: SymbolRef}>
    | Readonly<{kind: "restricted"; parent: SymbolRef; restriction: SymbolRef}>;

export type SubjectRef =
    | Readonly<{kind: "model"; snapshot: string}>
    | Readonly<{kind: "artifact"; revision: string; projection: string}>
    | Readonly<{kind: "sut"; profile: string; setupVersion: string; observationVersion: string}>;

export type ObservationValue = Readonly<{type: SymbolRef; encoding: typeof pointEncoding; value: string}>;
export type ObservationBatch = Readonly<{
    subject: SubjectRef;
    projection: string;
    coverage: "complete" | "partial";
    values: readonly ObservationValue[];
}>;

export type EvidenceClass = "observations" | "witness" | "proof" | "solver-result" | "assessment";

export type VerificationObligation = Readonly<{
    id: string;
    family: string;
    origin: SymbolRef;
    clause: string;
    judgment: string;
    operands: readonly SymbolRef[];
    assumptions: readonly SymbolRef[];
    dependencies: readonly string[];
    subgoals: readonly string[];
    scope: VerificationScope;
    subject: SubjectRef;
    requiredEvidence: EvidenceClass;
}>;

export type RequestKind = "evaluation" | "proof" | "search" | "observation" | "sampling" | "generation" | "mutation" | "simulation";
export type Capability = Readonly<{
    apiVersion: typeof apiVersion;
    id: string;
    kind: RequestKind;
    families: readonly string[];
    fragment: string;
    scopes: readonly VerificationScope["kind"][];
    evidence: readonly EvidenceClass[];
}>;

export type CheckRequest = Readonly<{
    apiVersion: typeof apiVersion;
    model: ModelRef;
    obligation: VerificationObligation;
    inputs: readonly ObservationValue[];
    route: string;
}>;

export type CheckContext = Readonly<{
    attempt: string;
    limits: Readonly<{wallTimeMs: number; maxWork?: number; maxSamples?: number}>;
    signal: AbortSignal;
}>;

export type VersionedIdentity = Readonly<{id: string; version: string}>;
export type EvidenceIdentity = Readonly<{
    obligation: string;
    model: ModelRef;
    subject: SubjectRef;
    scope: VerificationScope;
    assumptionsDigest: string;
    translator: VersionedIdentity;
    provider: VersionedIdentity;
    tool: VersionedIdentity;
    replay: Readonly<{recipe: string; digest: string}>;
}>;
export type EvidencePayload = Readonly<{identity: EvidenceIdentity; format: string; payload: string}>;
export type Diagnostic = Readonly<{code: string; message: string; source?: SourceRef}>;
export type PluginCandidate =
    | Readonly<{kind: "observations"; batch: ObservationBatch}>
    | Readonly<{kind: Exclude<EvidenceClass,"observations">; evidence: EvidencePayload}>
    | Readonly<{kind: "declined" | "incomplete" | "failed"; diagnostic: Diagnostic}>;

export type PluginHost = Readonly<{
    resolveModel(reference: ModelRef): LinkedModel | Promise<LinkedModel>;
}>;
export type Plugin = Readonly<{
    check(request: CheckRequest, context: CheckContext, host: PluginHost): PluginCandidate | Promise<PluginCandidate>;
}>;

export type ContractError =
    | "incompatible-version" | "invalid-tag" | "invalid-payload" | "stale-snapshot"
    | "unknown-symbol" | "incompatible-evidence" | "mismatched-evidence";

export type ContractResult<T> =
    | Readonly<{ok: true; value: T}>
    | Readonly<{ok: false; code: ContractError; field: string}>;

export type VerificationDisposition =
    | Readonly<{verdict:"accepted"; basis:EvidenceClass}>
    | Readonly<{verdict:"open" | "rejected"; diagnostic:string}>;

export type VerificationReport = Readonly<{
    obligation: string;
    model: ModelRef;
    subject: SubjectRef;
    scope: VerificationScope;
}> & VerificationDisposition;
