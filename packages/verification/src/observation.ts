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
