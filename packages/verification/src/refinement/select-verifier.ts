import type { EvidenceBasis } from "./verifier-kernel.ts";

export type RefinementMethod =
  | { kind: "traces"; completeOutcomes?: boolean; targeted?: boolean }
  | { kind: "operation" }
  | { kind: "predicate"; observationBasis?: "static" | "empirical" | "qualitative" };

export type RefinementSelection = Readonly<{
  key: "mbt" | "exhaustive" | "pbt" | "static" | "observed" | "qualitative" | "open";
  basis: EvidenceBasis;
  reason: string;
}>;

export function selectRefinementVerifier(method: RefinementMethod): RefinementSelection {
  if (method.kind === "traces" && method.targeted) {
    return {key:"pbt",basis:"empirical",reason:"The Step relation supplies reachable state-command pairs within the trace scope"};
  }
  if (method.kind === "traces") return method.completeOutcomes
    ? { key:"exhaustive",basis:"exhaustive",reason:"The host established complete outcomes for the bound trace scope" }
    : { key:"mbt",basis:"empirical",reason:"The concrete binding supplies traces without complete outcome coverage" };
  if (method.kind === "operation") {
    return { key:"pbt",basis:"empirical",reason:"The binding exposes a callable operation and an admitted input domain" };
  }
  switch (method.observationBasis) {
    case "static": return { key:"static",basis:"static",reason:"A compatible static observer supplies the predicate's input" };
    case "empirical": return { key:"observed",basis:"empirical",reason:"An execution observer supplies the predicate's input" };
    case "qualitative": return { key:"qualitative",basis:"qualitative",reason:"A qualitative observer supplies the predicate's input" };
    default: return { key:"open",basis:"empirical",reason:"No compatible observation source can supply the predicate's input" };
  }
}
