import type { EvidenceBasis } from "./verifier-kernel.ts";

export type RefinementMethod =
  | { kind: "traces"; completeOutcomes?: boolean; targeted?: boolean }
  | { kind: "operation" }
  | { kind: ModelCheck }
  | { kind: "semantic" | "examples" }
  | { kind: "open"; reason: string }
  | { kind: "predicate"; observationBasis?: "static" | "empirical" | "qualitative" };

const modelChecks = ["safety","simulation","deadlock","leadsTo","inhabitation","constructive","inclusion","reachability","precedence","neverAfter","atMostOnce"] as const;
type ModelCheck = typeof modelChecks[number];

export type RefinementSelection = Readonly<{
  key: ModelCheck | "mbt" | "exhaustive" | "pbt" | "examples" | "semantic" | "static" | "observed" | "qualitative" | "open";
  basis: EvidenceBasis;
  reason: string;
  scope?: string;
  target?: string;
  sampling?: Readonly<{declaration:string;digest:string}>;
  observations?: readonly string[];
  coverage?: string;
}>;

export function selectRefinementVerifier(method: RefinementMethod): RefinementSelection {
  const modelCheck = modelChecks.find(kind=>kind === method.kind);
  if (modelCheck) return {key:modelCheck,basis:"selected-specification",reason:"The verifier checks evidence against the selected finite model"};
  if (method.kind === "open") return {key:"open",basis:"empirical",reason:method.reason};
  if (method.kind === "semantic") return {key:"semantic",basis:"selected-specification",reason:"The claim can be decided on the selected specification"};
  if (method.kind === "examples") return {key:"examples",basis:"empirical",reason:"The point contract supplies expected results for selected examples"};
  if (method.kind === "traces" && method.targeted) {
    return {key:"pbt",basis:"empirical",reason:"The behavior supplies reachable state-command pairs within the trace scope"};
  }
  if (method.kind === "traces") return method.completeOutcomes
    ? { key:"exhaustive",basis:"exhaustive",reason:"The host established complete outcomes for the bound trace scope" }
    : { key:"mbt",basis:"empirical",reason:"The concrete binding supplies traces without complete outcome coverage" };
  if (method.kind === "operation") {
    return { key:"pbt",basis:"empirical",reason:"The binding exposes a callable operation and an admitted input domain" };
  }
  switch (method.kind === "predicate" && method.observationBasis) {
    case "static": return { key:"static",basis:"static",reason:"A compatible static observer supplies the predicate's input" };
    case "empirical": return { key:"observed",basis:"empirical",reason:"An execution observer supplies the predicate's input" };
    case "qualitative": return { key:"qualitative",basis:"qualitative",reason:"A qualitative observer supplies the predicate's input" };
    default: return { key:"open",basis:"empirical",reason:"No compatible observation source can supply the predicate's input" };
  }
}
