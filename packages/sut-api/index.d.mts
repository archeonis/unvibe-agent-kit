/** State observation hook implemented on each concrete system instance. */
export declare const observeState: unique symbol;

export interface StateObservable<State> {
  /** Return the current concrete state without performing a transition. */
  [observeState](): State | Promise<State>;
}
