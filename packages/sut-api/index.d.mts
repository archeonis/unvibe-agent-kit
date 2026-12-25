import type { ObservationHost } from "@archeonis/unvibe-plugin-api";

/** State observation hook implemented on each concrete system instance. */
export declare const observeState: unique symbol;

export interface StateObservable<State> {
  /** Return the current concrete state without performing a transition. */
  [observeState](): State | Promise<State>;
}

/** Optional session opener on the artifact's default executable export. */
export declare const openSutSession: unique symbol;

export interface SutSessionRequest {
  readonly configuration: string;
  readonly projectRoot: string;
  readonly signal?: AbortSignal;
  readonly host: ObservationHost;
}

export type SutInitial<State, Arguments extends readonly unknown[] = readonly unknown[], Setup = unknown> =
  | { readonly kind: "operation"; readonly arguments: Arguments; readonly setup?: Setup }
  | { readonly kind: "trace"; readonly initialStates: readonly State[]; readonly setup?: Setup };

export interface SutSession<Initial, Instance> {
  /** With host mode, observations are values constructed by the supplied host. */
  readonly observations?: "host";
  /** Restore the environment and expose the callable operation or observable machine. */
  reset(initial: Initial): Instance | Promise<Instance>;
  close(): void | Promise<void>;
}

export interface SessionCapable<Initial, Instance> {
  /** Open an isolated environment. Clean up any partial initialization before rejecting. */
  [openSutSession](request: SutSessionRequest): SutSession<Initial, Instance> | Promise<SutSession<Initial, Instance>>;
}
