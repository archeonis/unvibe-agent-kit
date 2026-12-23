export type ObservationBasis = "static" | "empirical" | "qualitative";
export type ObservationManifest = Readonly<{
  apiVersion: 1;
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
  | Readonly<{ status: "incomplete" | "invalid"; reason: string }>;
export type ObservationRequest = Readonly<{
  capability: string;
  root: string;
  files: readonly string[];
  /** Digests of prepared files for a byte-limited observation, or oversized markers if the selection exceeds its limit. */
  sourceDigests?: Readonly<Record<string, string>>;
  /** Identity shared by requests in one verification run. */
  run?: object;
  /** A canonical Unvibe point envelope when this observation needs arguments. */
  argument?: string;
}>;
/** In-process observation used by compatibility bindings with existing canonical point instances. */
export type PointSource<Request, Value> = Readonly<{ observe(request: Request): Value | Promise<Value> }>;
export interface ObservationSession {
  observe(request: ObservationRequest): ObservationBatch | Promise<ObservationBatch>;
  close(): void | Promise<void>;
}
export type ObservationPlugin = Readonly<{
  observe?(request: ObservationRequest): ObservationBatch | Promise<ObservationBatch>;
  open?(request: ObservationRequest): ObservationSession | Promise<ObservationSession>;
}>;
export const observationApiVersion: 1;
export function validateObservationBatch(value: unknown): ObservationBatch;
export function collectObservation(plugin: ObservationPlugin, request: ObservationRequest): Promise<ObservationBatch>;
export function observePoint<Request, Value>(source: PointSource<Request, Value>, request: Request): Promise<Value>;
