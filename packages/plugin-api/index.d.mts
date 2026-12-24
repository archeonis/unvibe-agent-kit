export type ObservationBasis = "static" | "empirical" | "qualitative";
import type { ModelCheckHost, ModelCheckRequest, ModelCheckResult } from "./model-check.mjs";

export type ObservationCapability = Readonly<{
  kind: "observation";
  id: string;
  type: string;
  argumentType?: string;
  subjectByteLimit?: number;
  basis?: ObservationBasis;
}>;
export const modelCheckClaims: readonly ["truth", "inhabitation", "invariant", "deadlock-free", "leads-to", "simulation", "no-silent-divergence", "no-preterminal-cycles", "constructive", "reachability", "precedence", "never-after", "at-most-once"];
export type ModelCheckClaim = typeof modelCheckClaims[number];
export type ModelCheckCapability = Readonly<{
  kind: "model-check";
  id: string;
  claims: readonly ModelCheckClaim[];
  scopes: readonly ("finite" | "depth")[];
  /** A claim may support a narrower subset than the capability as a whole. */
  claimScopes?: Readonly<Partial<Record<ModelCheckClaim, readonly ("finite" | "depth")[]>>>;
}>;

export const fastCheckSamplingProtocol: "fast-check";
export type SamplingFamily = "pbt" | "mbt";
export type SamplingCapability = Readonly<{
  kind: "sampling";
  id: string;
  protocol: typeof fastCheckSamplingProtocol;
  families: readonly SamplingFamily[];
}>;
export const samplingFunctions: readonly ["array", "asyncProperty", "bigInt", "boolean", "check", "constant",
  "constantFrom", "integer", "nat", "oneof", "pre", "sample", "string", "tuple", "uniqueArray"];
/** Fast-check's native combinators are opaque to the manifest. The library version binds their protocol. */
export type SamplingRuntime = Readonly<{ __version: string } &
  Record<typeof samplingFunctions[number], (...args: never[]) => unknown>>;

export type PluginManifest = Readonly<{
  apiVersion: 4;
  entry: string;
  capabilities: readonly (ObservationCapability | ModelCheckCapability | SamplingCapability)[];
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
export interface ObservationHost {
  readonly decodeValue: (wire: EncodedObservationValue) => ObservationValue;
  readonly encodeValue: (value: ObservationValue) => EncodedObservationValue;
  readonly recordValue: (fields: Readonly<Record<string, ObservationValue>>) => ObservationValue;
  readonly listValue: (items: Iterable<ObservationValue>) => ObservationValue;
  readonly setValue: (items: Iterable<ObservationValue>) => ObservationValue;
  readonly readRecord: (value: ObservationValue) => Readonly<Record<string, ObservationValue>> | undefined;
  readonly readList: (value: ObservationValue) => readonly ObservationValue[] | undefined;
}

export type PluginInvocation =
  | Readonly<{ kind: "observation"; request: ObservationRequest; host: ObservationHost }>
  | Readonly<{ kind: "sampling"; capability: string; family: SamplingFamily }>
  | Readonly<{ kind: "model-check"; capability: string; request: ModelCheckRequest; host: ModelCheckHost; signal?: AbortSignal }>;

export type PluginResponse =
  | Readonly<{ kind: "observation"; batch: ObservationBatch }>
  | Readonly<{ kind: "model-check"; result: ModelCheckResult }>
  | Readonly<{ kind: "sampling"; protocol: typeof fastCheckSamplingProtocol; runtime: SamplingRuntime }>;

export interface VerificationPlugin {
  readonly engine?: Readonly<{ name: string; version: string }>;
  run(invocation: PluginInvocation): PluginResponse | Promise<PluginResponse>;
}

export const pluginApiVersion: 4;
export function validateObservationBatch(value: unknown): ObservationBatch;
export function collectObservation(plugin: VerificationPlugin, request: ObservationRequest, host: ObservationHost): Promise<ObservationBatch>;
export function observeValue<Request, Value>(source: ObservationSource<Request, Value>, request: Request): Promise<Value>;

export type * from "./model-check.mjs";
