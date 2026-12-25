export type ObservationBasis = "static" | "empirical" | "qualitative";
import type { ModelCheckHost, ModelCheckRequest, ModelCheckResult, ModelCheckScopeKind } from "./model-check.mjs";

export type ObservationCapability = Readonly<{
  kind: "observation";
  id: string;
  type: string;
  argumentType?: string;
  subjectByteLimit?: number;
  basis?: ObservationBasis;
}>;
export type ModelCheckClaim = "truth" | "inhabitation" | "invariant" | "deadlock-free" | "leads-to" | "simulation" | "no-silent-divergence" | "no-preterminal-cycles" | "constructive" | "reachability" | "precedence" | "never-after" | "at-most-once" | "inclusion";
export type ModelCheckCapability = Readonly<{
  kind: "model-check";
  id: string;
  claims: readonly ModelCheckClaim[];
  scopes: readonly ModelCheckScopeKind[];
  /** A claim may support a narrower subset than the capability as a whole. */
  claimScopes?: Readonly<Partial<Record<ModelCheckClaim, readonly ModelCheckScopeKind[]>>>;
}>;

export type SamplingFamily = "pbt" | "mbt";
export type SamplingCapability = Readonly<{
  kind: "sampling";
  id: string;
  protocol: "fast-check";
  families: readonly SamplingFamily[];
}>;
type SamplingFunction = "array" | "asyncProperty" | "bigInt" | "boolean" | "check" | "constant" | "constantFrom" | "integer" | "nat" | "oneof" | "pre" | "sample" | "string" | "tuple" | "uniqueArray";
/** Fast-check's native combinators are opaque to the manifest. The library version binds their protocol. */
export type SamplingRuntime = Readonly<{ __version: string } &
  Record<SamplingFunction, (...args: never[]) => unknown>>;

export type PluginManifest = Readonly<{
  apiVersion: 4 | 5 | 6;
  entry: string;
  capabilities: readonly (ObservationCapability | ModelCheckCapability | SamplingCapability | GenerationCapability)[];
  inputs?: readonly string[];
  tools?: readonly string[];
}>;
export type SourceLocation = Readonly<{ file: string; line: number; column: number }>;
export type ObservationRow = Readonly<{ value: EncodedObservationValue; location?: SourceLocation }>;
export type ObservationBatch =
  | Readonly<{ status: "complete"; rows: readonly ObservationRow[] }>
  | Readonly<{ status: "incomplete" | "invalid" | "input-drift"; reason: string }>;
export type ObservationRequest = Readonly<{
  capability: string;
  root: string;
  files: readonly string[];
  /** Digests of prepared project files. A byte-limited selection can contain oversized markers. */
  sourceDigests?: Readonly<Record<string, string>>;
  /** Identity shared by requests in one verification run. */
  run?: object;
  /** A canonical encoded observation value when this observation needs arguments. */
  argument?: EncodedObservationValue;
}>;
/** In-process observation used by compatibility bindings with existing canonical point instances. */
export type ObservationSource<Request, Value> = Readonly<{ observe(request: Request): Value | Promise<Value> }>;
declare const valueHandle: unique symbol;

/** A canonical Unvibe value envelope suitable for transport between processes. */
export type EncodedObservationValue = string;

/** Primitive values cross directly. Structured values are opaque host handles. */
export type ObservationValue = bigint | string | boolean | null | Readonly<{ [valueHandle]: true }>;

/** Services are supplied by the verification host for the selected model. Handles belong to that host. */
export type ObservationHost = Readonly<{
  readonly decodeValue: (wire: EncodedObservationValue) => ObservationValue;
  readonly encodeValue: (value: ObservationValue) => EncodedObservationValue;
  readonly recordValue: (fields: Readonly<Record<string, ObservationValue>>) => ObservationValue;
  readonly listValue: (items: Iterable<ObservationValue>) => ObservationValue;
  readonly setValue: (items: Iterable<ObservationValue>) => ObservationValue;
  readonly readRecord: (value: ObservationValue) => Readonly<Record<string, ObservationValue>> | undefined;
  readonly readList: (value: ObservationValue) => readonly ObservationValue[] | undefined;
}>;

export type PluginInvocation =
  | Readonly<{ kind: "observation"; request: ObservationRequest; host: ObservationHost }>
  | Readonly<{ kind: "sampling"; capability: string; family: SamplingFamily }>
  | Readonly<{ kind: "model-check"; capability: string; request: ModelCheckRequest; host: ModelCheckHost; signal?: AbortSignal }>;

export type PluginResponse =
  | Readonly<{ kind: "observation"; batch: ObservationBatch }>
  | Readonly<{ kind: "model-check"; result: ModelCheckResult }>
  | Readonly<{ kind: "sampling"; protocol: "fast-check"; runtime: SamplingRuntime }>;

/** Legacy v4 invocation contract. */
export type VerificationPlugin = Readonly<{
  readonly engine?: Readonly<{ name: string; version: string }>;
  inputFingerprint?(): string | null | Promise<string | null>;
  run(invocation: PluginInvocation): PluginResponse | Promise<PluginResponse>;
}>;

export type * from "./model-check.mjs";

export type { Specification, AstModule, Span } from "@archeonis/unvibe-language";
import type { Specification, AstModule, Span } from "@archeonis/unvibe-language";

export type GenerationCapability = Readonly<{ kind: "generation"; id: string }>;
export type Artifact = Readonly<{
  path: string;
  content: string | Uint8Array;
  mode: "overwrite" | "create-once";
}>;
export type GenerationDiagnostic = Readonly<{ severity: "warning" | "error"; message: string; span?: Span }>;
export type GenerationResult = Readonly<{ artifacts: readonly Artifact[]; diagnostics?: readonly GenerationDiagnostic[] }>;
export type GenerationContext = Readonly<{
  specification: Specification;
  modules: readonly AstModule[];
  options: Readonly<Record<string, unknown>>;
  host: Readonly<{ sutContract(refinementId: string): Promise<Readonly<{ kind: "operation" | "behavior" | "traces"; content: string }>> }>;
}>;
type Awaitable<T> = T | Promise<T>;
export type ObservationProvider = Readonly<{
  observe(request: ObservationRequest, host: ObservationHost): Awaitable<ObservationBatch>;
}>;
export type ModelChecker = Readonly<{
  engine: Readonly<{ name: string; version: string }>;
  inputFingerprint?(): Awaitable<string | null>;
  check(request: ModelCheckRequest, host: ModelCheckHost, signal?: AbortSignal): Awaitable<ModelCheckResult>;
}>;
export type Sampler = Readonly<{ sample(family: SamplingFamily): Awaitable<SamplingRuntime> }>;
export type Generator = Readonly<{ generate(context: GenerationContext): Awaitable<GenerationResult> }>;
export type UnvibePlugin = Readonly<{
  observations?: Readonly<Record<string, ObservationProvider>>;
  modelChecks?: Readonly<Record<string, ModelChecker>>;
  samplers?: Readonly<Record<string, Sampler>>;
  generators?: Readonly<Record<string, Generator>>;
}>;
export type PluginFactory<Settings = unknown> = (settings: Settings) => Awaitable<UnvibePlugin>;
