import { bindingData, requiredVerifierKeys } from "./binding-data.ts";

export type ClaimReference = Readonly<{ entry: string; name: string }>;
export type SubjectReference =
  | Readonly<{ kind: "source"; path: string }>
  | Readonly<{ kind: "executable" | "declaration" | "pinned"; path: string; export: string }>;
export type VerifierSelection = Readonly<Record<string, object>>;
export type BindingOptions = Readonly<{
  verifiers?: VerifierSelection;
  require?: readonly string[];
  requireBasis?: Readonly<Record<string, import("./verifier-kernel.ts").EvidenceBasis>>;
}>;
export type RefinementBinding = Readonly<{
  kind: "implementation" | "specification";
  claim: ClaimReference;
  subject?: SubjectReference;
  options: BindingOptions;
}>;

export function specification(entry: string) {
  return Object.freeze({ claim: (name: string): ClaimReference => Object.freeze({entry,name}) });
}

export function source(path: string): SubjectReference;
export function source(path: string, selection: Omit<Extract<SubjectReference,{export:string}>,"path">): SubjectReference;
export function source(path: string, selection?: Omit<Extract<SubjectReference,{export:string}>,"path">): SubjectReference {
  if (selection === undefined) return Object.freeze({kind:"source",path});
  const fields = bindingData(selection,"subject selector");
  if ((fields.kind !== "executable" && fields.kind !== "declaration" && fields.kind !== "pinned") || typeof fields.export !== "string") {
    throw new TypeError("Invalid subject selector");
  }
  return Object.freeze({kind:fields.kind,export:fields.export,path});
}

function binding(kind: RefinementBinding["kind"], claim: ClaimReference, options: BindingOptions, subject?: SubjectReference): RefinementBinding {
  const fields = bindingData(options,"binding options");
  const verifiers = fields.verifiers === undefined ? undefined :
    Object.freeze(bindingData(fields.verifiers,"verifier map")) as VerifierSelection;
  const require = fields.require === undefined ? undefined : requiredVerifierKeys(fields.require);
  const requireBasis = fields.requireBasis === undefined ? undefined :
    Object.freeze(bindingData(fields.requireBasis,"required evidence basis")) as BindingOptions["requireBasis"];
  return Object.freeze({kind,claim,subject,options:Object.freeze({verifiers,require,requireBasis})});
}
export function refinement(claim: ClaimReference, subject: SubjectReference, options: BindingOptions = {}): RefinementBinding {
  return binding("implementation",claim,options,subject);
}
export function specificationObligation(claim: ClaimReference, options: BindingOptions = {}): RefinementBinding {
  return binding("specification",claim,options);
}
export function defineRefinements<const T extends Readonly<Record<string,RefinementBinding>>>(bindings:T): Readonly<T> {
  return Object.freeze(bindingData(bindings,"binding module")) as Readonly<T>;
}
