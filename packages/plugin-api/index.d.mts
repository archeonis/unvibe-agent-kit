export type ObservationBasis = "static" | "empirical" | "qualitative";
export type ObservationManifest = Readonly<{
  apiVersion: 2;
  entry: string;
  observations: readonly Readonly<{ id: string; type: string; argumentType?: string; subjectByteLimit?: number; basis?: ObservationBasis }>[];
  modules?: Readonly<Record<string, string>>;
  inputs?: readonly string[];
  tools?: readonly string[];
}>;
export type SourceLocation = Readonly<{ file: string; line: number; column: number }>;
export type ObservationRow = Readonly<{ point: string; location?: SourceLocation }>;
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
  /** A canonical Unvibe point envelope when this observation needs arguments. */
  argument?: string;
}>;
/** In-process observation used by compatibility bindings with existing canonical point instances. */
export type PointSource<Request, Value> = Readonly<{ observe(request: Request): Value | Promise<Value> }>;
declare const pointHandle: unique symbol;

/** Primitive points cross directly. All other points are opaque host handles. */
export type ObservationPoint = bigint | string | boolean | null | Readonly<{ [pointHandle]: true }>;

/** Services are supplied by the verification host for the selected model. Handles belong to that host. */
export interface ObservationHost {
  readonly decodePoint: (wire: string) => ObservationPoint;
  readonly encodePoint: (point: ObservationPoint) => string;
  readonly recordPoint: (fields: Readonly<Record<string, ObservationPoint>>) => ObservationPoint;
  readonly listPoint: (items: Iterable<ObservationPoint>) => ObservationPoint;
  readonly setPoint: (items: Iterable<ObservationPoint>) => ObservationPoint;
  readonly readRecord: (point: ObservationPoint) => Readonly<Record<string, ObservationPoint>> | undefined;
  readonly readList: (point: ObservationPoint) => readonly ObservationPoint[] | undefined;
}

export interface ObservationSession {
  observe(request: ObservationRequest): ObservationBatch | Promise<ObservationBatch>;
  close(): void | Promise<void>;
}
export type ObservationPlugin = Readonly<{
  observe?(request: ObservationRequest, host: ObservationHost): ObservationBatch | Promise<ObservationBatch>;
  open?(request: ObservationRequest, host: ObservationHost): ObservationSession | Promise<ObservationSession>;
}>;
export const observationApiVersion: 2;
export function validateObservationBatch(value: unknown): ObservationBatch;
export function collectObservation(plugin: ObservationPlugin, request: ObservationRequest, host: ObservationHost): Promise<ObservationBatch>;
export function observePoint<Request, Value>(source: PointSource<Request, Value>, request: Request): Promise<Value>;
