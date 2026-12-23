export type SourceLocation = Readonly<{ file: string; line: number; column: number }>;
export type ObservationRow = Readonly<{ point: string; location?: SourceLocation }>;
export type ObservationBatch =
  | Readonly<{ status: "complete"; rows: readonly ObservationRow[] }>
  | Readonly<{ status: "incomplete"; reason: string }>;
export type ObservationRequest = Readonly<{
  capability: string;
  root: string;
  files: readonly string[];
  /** Identity shared by requests in one verification run. */
  run?: object;
  /** A canonical Unvibe point envelope when this observation needs arguments. */
  argument?: string;
}>;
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
