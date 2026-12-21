export type ClaimReference = Readonly<{ entry: string; name: string }>;
export type SubjectReference =
  | Readonly<{ kind: "source"; path: string }>
  | Readonly<{ kind: "executable" | "declaration" | "pinned"; path: string; export: string }>;
export type VerifierSelection = Readonly<Record<string, object>>;
export type BindingOptions = Readonly<{ verifiers?: VerifierSelection; require?: readonly string[] }>;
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
  return Object.freeze(selection ? {...selection,path} : {kind:"source",path});
}

function binding(kind: RefinementBinding["kind"], claim: ClaimReference, options: BindingOptions, subject?: SubjectReference): RefinementBinding {
  return Object.freeze({kind,claim,subject,options:Object.freeze({
    verifiers: options.verifiers && Object.freeze({...options.verifiers}),
    require: options.require && Object.freeze([...options.require]),
  })});
}
export function refinement(claim: ClaimReference, subject: SubjectReference, options: BindingOptions = {}): RefinementBinding {
  return binding("implementation",claim,options,subject);
}
export function specificationObligation(claim: ClaimReference, options: BindingOptions = {}): RefinementBinding {
  return binding("specification",claim,options);
}
export function defineRefinements<const T extends Readonly<Record<string,RefinementBinding>>>(bindings:T): Readonly<T> {
  return Object.freeze({...bindings});
}
