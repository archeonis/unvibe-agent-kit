export type ObservationBasis = "static" | "empirical" | "qualitative";
export type ObservationManifest = Readonly<{
  apiVersion: 3;
  entry: string;
  observations: readonly Readonly<{ id: string; type: string; argumentType?: string; subjectByteLimit?: number; basis?: ObservationBasis }>[];
  modules?: Readonly<Record<string, string>>;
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

export interface ObservationSession {
  observe(request: ObservationRequest): ObservationBatch | Promise<ObservationBatch>;
  close(): void | Promise<void>;
}
export type ObservationPlugin = Readonly<{
  observe?(request: ObservationRequest, host: ObservationHost): ObservationBatch | Promise<ObservationBatch>;
  open?(request: ObservationRequest, host: ObservationHost): ObservationSession | Promise<ObservationSession>;
}>;
export const observationApiVersion: 3;
export function validateObservationBatch(value: unknown): ObservationBatch;
export function collectObservation(plugin: ObservationPlugin, request: ObservationRequest, host: ObservationHost): Promise<ObservationBatch>;
export function observeValue<Request, Value>(source: ObservationSource<Request, Value>, request: Request): Promise<Value>;

export type * from "./model-check.mjs";
export const modelCheckApiVersion: 1;
