import { types } from "node:util";
import { bindingData, requiredVerifierKeys } from "./binding-data.ts";
import type { PlannedObligation, PlannedVerifier } from "./binding-plan.ts";

export const evidenceBases = ["selected-specification", "empirical", "exhaustive", "static", "qualitative"] as const;
export type EvidenceBasis = typeof evidenceBases[number];
export type VerifierTarget = "specification" | NonNullable<PlannedObligation["subject"]>["kind"];
export type EvidenceValue = null | boolean | number | string | readonly EvidenceValue[] | { readonly [key: string]: EvidenceValue };
export type VerifierResult = Readonly<{
  verdict: "passed" | "refuted" | "inconclusive" | "invalid" | "execution-fault";
  basis: EvidenceBasis | "none";
  reason?: string;
  detail?: EvidenceValue;
}>;
export type VerifierDescriptor = Readonly<{
  id: string;
  version: string;
  capabilities: readonly Readonly<{target: VerifierTarget; bases: readonly EvidenceBasis[]; claims?: readonly string[]}>[];
  /** Tracked project-relative paths or patterns. */
  inputs: readonly string[];
  settings?: EvidenceValue;
}>;
export type VerifierRequest = Readonly<Omit<PlannedObligation,"verifiers"> & { verifierId: string; projectRoot: string;
  scopeProofs?: readonly EvidenceValue[];
  sourceDigests?: Readonly<Record<string, string>>;
  signal?: AbortSignal;
  reportInputDrift?: () => never;
  /** Confirm that the input consumed by this run matches the prepared state observation. */
  confirmInputs?: (observation: EvidenceValue) => void }>;
export interface Verifier {
  readonly descriptor: VerifierDescriptor;
  /** Observe tool-specific resolution inputs without executing the check. */
  snapshotInputs?(request: VerifierRequest): EvidenceValue | Promise<EvidenceValue>;
  verify(request: VerifierRequest): VerifierResult | Promise<VerifierResult>;
}

const targets = new Set(["specification","source","executable","declaration","pinned"]);
const bases = new Set<string>(evidenceBases);
const verdicts = new Set(["passed","refuted","inconclusive","invalid","execution-fault"]);
const label = (value:unknown): value is string => typeof value === "string" && !!value.trim() && value === value.trim();
const trackedPath = (path: string) => label(path) && !/[\\\\:\x00-\x1f]/u.test(path) &&
  path.split("/").every((segment)=>segment && segment !== "." && segment !== "..");
const failure = (verdict: "invalid"|"inconclusive"|"execution-fault",reason:string): VerifierResult => Object.freeze({verdict,basis:"none",reason});

function entries(value:unknown): unknown[] {
  if (!Array.isArray(value) || types.isProxy(value)) throw new TypeError("Expected an array");
  const length = value.length;
  if (length > 100_000 || length !== Object.keys(value).length) throw new TypeError("Expected a dense data array");
  return Array.from({length},(_,i)=>{
    const descriptor = Reflect.getOwnPropertyDescriptor(value,String(i));
    if (!descriptor || !("value" in descriptor)) throw new TypeError("Expected a data array element");
    return descriptor.value;
  });
}

export function snapshotEvidenceData(root:unknown): EvidenceValue {
  let visited = 0;
  function copy(value:unknown,depth:number): EvidenceValue {
    if (++visited > 100_000 || depth > 64) throw new TypeError("Evidence data exceeds limits");
    if (value === null || typeof value === "string" || typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) return value;
    if (Array.isArray(value)) return Object.freeze(entries(value).map((item)=>copy(item,depth+1)));
    const fields = bindingData(value,"evidence");
    return Object.freeze(Object.fromEntries(Object.keys(fields).sort().map((key)=>[key,copy(fields[key],depth+1)])));
  }
  return copy(root,0);
}

function verifierMember(plugin: object, key: "descriptor" | "verify" | "snapshotInputs", optional = false): unknown {
  let owner: object | null = plugin;
  for (let depth = 0; owner && owner !== Object.prototype && depth < 64; depth++) {
    if (typeof owner !== "object" || types.isProxy(owner)) break;
    const member = Object.getOwnPropertyDescriptor(owner,key);
    if (member) {
      if ("value" in member) return member.value;
      throw new TypeError(`Expected verifier ${key} data property`);
    }
    owner = Object.getPrototypeOf(owner);
  }
  if (!optional) throw new TypeError(`Expected verifier ${key} data property`);
}

function readVerifier(plugin: object) {
  const verify = verifierMember(plugin,"verify");
  if (typeof verify !== "function") throw new TypeError("Expected verifier verify method");
  const descriptor = normalizeDescriptor(verifierMember(plugin,"descriptor"));
  const snapshot = verifierMember(plugin,"snapshotInputs",true);
  if (snapshot !== undefined && typeof snapshot !== "function") throw new TypeError("Expected verifier snapshotInputs method");
  return {verify:verify as Verifier["verify"],descriptor,snapshot:snapshot as Verifier["snapshotInputs"]};
}

export function describeVerifier(plugin: object): VerifierDescriptor {
  return readVerifier(plugin).descriptor;
}

/** Identify the declared adapter and the code of its selected method. Captures belong in settings or tracked inputs. */
export function identifyVerifier(plugin: object): string {
  const {descriptor,verify,snapshot} = readVerifier(plugin);
  // JSON encodes -0 and 0 alike, but a verifier can distinguish them. Keep
  // the traversal positions outside the descriptor to avoid marker collisions.
  const negativeZeros: number[] = [];
  let position = 0;
  const data = JSON.stringify([descriptor,Function.prototype.toString.call(verify),...(snapshot ? [Function.prototype.toString.call(snapshot)] : [])],(_key,value:unknown)=>{
    if (Object.is(value,-0)) negativeZeros.push(position);
    position++;
    return value;
  });
  return JSON.stringify([data,negativeZeros]);
}

function normalizeDescriptor(raw: unknown): VerifierDescriptor {
  const {id,version,capabilities,inputs,settings} = bindingData(raw,"verifier descriptor");
  if (!label(id) || !label(version)) throw new TypeError("Expected stable verifier identity and version");
  const seen = new Set<string>();
  const advertised = entries(capabilities).map((raw)=>{
    const {target,bases: offered,claims} = bindingData(raw,"verifier capability");
    const keys = requiredVerifierKeys(offered);
    if (typeof target !== "string" || !targets.has(target) || seen.has(target) || !keys.length || new Set(keys).size !== keys.length ||
        keys.some((key)=>!bases.has(key) || (target === "specification" ? key !== "selected-specification" && key !== "qualitative" : key === "selected-specification"))) {
      throw new TypeError("Invalid verifier capability");
    }
    const selected = claims === undefined ? undefined : requiredVerifierKeys(claims);
    if (selected && (!selected.length || selected.some((id)=>!label(id)) || new Set(selected).size !== selected.length)) throw new TypeError("Invalid supported claims");
    seen.add(target);
    return Object.freeze({target:target as VerifierTarget,bases:Object.freeze([...keys].sort()) as readonly EvidenceBasis[],
      ...(selected ? {claims:Object.freeze([...selected].sort())} : {})});
  });
  const files = requiredVerifierKeys(inputs);
  if (!advertised.length || files.some((path)=>!trackedPath(path)) || new Set(files).size !== files.length) throw new TypeError("Invalid verifier descriptor");
  return Object.freeze({id,version,capabilities:Object.freeze(advertised.sort((a,b)=>a.target < b.target ? -1 : 1)),inputs:Object.freeze([...files].sort()),
    ...(settings === undefined ? {} : {settings:snapshotEvidenceData(settings)})});
}

function verifierRequest({id,file,key,kind,claim,subject,bindingLookups,sut}:PlannedObligation, check:PlannedVerifier, projectRoot:string,
    confirmInputs?:VerifierRequest["confirmInputs"], sourceDigests?: VerifierRequest["sourceDigests"], reportInputDrift?: VerifierRequest["reportInputDrift"], signal?:AbortSignal): VerifierRequest {
  return Object.freeze({id,file,key,kind,claim,subject,bindingLookups,sut,signal,scopeProofs:check.scopeProofs,verifierId:check.id,projectRoot,...(confirmInputs ? {confirmInputs} : {}),...(sourceDigests ? {sourceDigests} : {}),...(reportInputDrift ? {reportInputDrift} : {})});
}

function capabilityFor(obligation:PlannedObligation, descriptor:VerifierDescriptor) {
  if (obligation.subject?.unavailable) return undefined;
  const target = obligation.kind === "specification" ? "specification" : obligation.subject?.kind;
  return descriptor.capabilities.find((item)=>item.target === target && (!item.claims || item.claims.includes(obligation.claim.declarationId)));
}

export function hasVerifierSnapshot(obligation:PlannedObligation,check:PlannedVerifier):boolean {
  const {snapshot,descriptor}=readVerifier(check.verifier);
  return !!snapshot && !!capabilityFor(obligation,descriptor);
}

export async function snapshotVerifierInputs(obligation:PlannedObligation, check:PlannedVerifier, projectRoot:string): Promise<EvidenceValue> {
  const {snapshot,descriptor} = readVerifier(check.verifier);
  return snapshot && capabilityFor(obligation,descriptor) ? snapshotEvidenceData(await Reflect.apply(snapshot,check.verifier,[verifierRequest(obligation,check,projectRoot)])) : null;
}

export async function runVerifier(obligation: PlannedObligation, check: PlannedVerifier,
    {projectRoot = process.cwd(),confirmInputs,sourceDigests,reportInputDrift,signal}: Readonly<{signal?:AbortSignal;projectRoot?: string;confirmInputs?:VerifierRequest["confirmInputs"]; sourceDigests?: VerifierRequest["sourceDigests"];reportInputDrift?: VerifierRequest["reportInputDrift"]}> = {}): Promise<VerifierResult> {
  let descriptor: VerifierDescriptor, invoke: Verifier["verify"];
  try {
    ({descriptor,verify:invoke} = readVerifier(check.verifier));
  } catch { return failure("invalid","Malformed verifier descriptor"); }
  if (obligation.subject?.unavailable) return failure("inconclusive","Selected subject is unavailable");
  const capability = capabilityFor(obligation,descriptor);
  if (!capability) return failure("inconclusive","Verifier does not support this obligation target");
  const request = verifierRequest(obligation,check,projectRoot,confirmInputs,sourceDigests,reportInputDrift,signal);
  let response: unknown;
  try { response = await Reflect.apply(invoke,check.verifier,[request]); }
  catch { return failure("execution-fault","Verifier execution failed"); }
  try {
    const {verdict,basis,reason,detail} = bindingData(response,"verifier result");
    if (typeof verdict !== "string" || !verdicts.has(verdict) || (reason !== undefined && typeof reason !== "string") ||
        (basis !== "none" && !capability.bases.includes(basis as EvidenceBasis)) ||
        ((verdict === "passed" || verdict === "refuted") && basis === "none")) throw new TypeError("Invalid evidence");
    return Object.freeze({verdict:verdict as VerifierResult["verdict"],basis:basis as VerifierResult["basis"],
      ...(reason === undefined ? {} : {reason}),...(detail === undefined ? {} : {detail:snapshotEvidenceData(detail)})});
  } catch { return failure("invalid","Verifier result does not match the advertised evidence contract"); }
}

/** Assess only current, admitted evidence; freshness is the caller's responsibility. */
export function assessObligation(obligation: PlannedObligation, current: ReadonlyMap<string,VerifierResult>): "open" | "accepted" | "refuted" {
  if (obligation.verifiers.some(({id})=>current.get(id)?.verdict === "refuted")) return "refuted";
  const required = obligation.verifiers.filter(({required})=>required);
  if (!required.length) return "open";
  const passes = ({id,requireBasis}: PlannedVerifier) => {
    const result = current.get(id);
    return result?.verdict === "passed" && result.basis !== "none" && (requireBasis === undefined || result.basis === requireBasis);
  };
  return required.every(passes) ? "accepted" : "open";
}
