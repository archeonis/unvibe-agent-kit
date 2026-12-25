import { observeValue } from "./refinement/plugin-runtime.ts";
import { createHash } from "node:crypto";
import type { Point } from "@archeonis/unvibe-language";
import type { EvidenceValue, VerifierRequest, VerifierTarget } from "./refinement/verifier-kernel.ts";

/**
 * An adapter-neutral observer. It runs or inspects the selected subject for one argument tuple and returns the
 * observed point. The expected point and the judgment always come from the selected `.uv` contract, never from the observer.
 * Named examples, enumerated case domains and sampled properties share this one interface.
 */
export type PointObserver = Readonly<{
  id: string;
  version: string;
  target: Exclude<VerifierTarget, "specification">;
  inputs?: readonly string[];
  settings?: EvidenceValue;
  observe(request: VerifierRequest, args: readonly Point[]): Point | Promise<Point>;
}>;

export function validateObserver(observer: PointObserver): void {
  if (!observer.id?.trim() || !observer.version?.trim() || !["executable","source","declaration","pinned"].includes(observer.target) ||
      typeof observer.observe !== "function") throw new TypeError("Invalid observer identity, subject target or observe function");
}

/**
 * Manual version of the shared case-selection, ordering, replay and comparison helpers. Evidence identity covers a verifier's descriptor and
 * its `verify` text, not the helper modules it calls, so bump this when their behavior changes.
 */
export const pipelineVersion = "3";

/** Settings recorded for an observer. The digest covers the text of its `observe` function; code it calls must be declared as tracked inputs. */
export function observerIdentity(observer: PointObserver): EvidenceValue {
  return { id: observer.id, version: observer.version, settings: observer.settings ?? null,
    observeSha256: createHash("sha256").update(String(observer.observe)).digest("hex") };
}

/** Adapt the existing in-process point observer to the shared observation API. */
export function readPointObservation(observer: PointObserver, request: VerifierRequest, args: readonly Point[]): Promise<Point> {
  return observeValue({ observe: ({ request, args }) => observer.observe(request, args) }, { request, args });
}
