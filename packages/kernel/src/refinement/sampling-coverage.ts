import { compileDeclaration, encodePoint, findDeclaration, listPoint, pointKey, recordPoint, setPoint,
  type EvaluationScope, type Point, type ResolvedModel } from "@archeonis/unvibe-language";
import type { DeclarationValue } from "./linked-point.ts";
import type { EvidenceValue, VerifierRequest } from "./verifier-kernel.ts";

export type CoverageCase = Readonly<{input: readonly string[]; observation: string | null; target?: string; initial?:string; failure?:string; prefix?:string; environment?:string}>;
export type CoverageReplay = Readonly<{
  version: 1 | 2 | 3;
  scope?:string;
  proofs?:readonly string[];
  check: string;
  model: string;
  sources: Readonly<Record<string, string>>;
  cases: readonly CoverageCase[];
}>;
export type CoveragePredicate = ReturnType<typeof coveragePredicate>;

const defaultSearch = 2_048;
const maxObservations = 10_000;

export function coverageBudget(value: Point | undefined) {
  if (value === undefined) return defaultSearch;
  if (typeof value !== "bigint" || value < 1n || value > 100_000n) throw new TypeError("Invalid coverageSearch budget");
  return Number(value);
}

export function coveragePredicate(model: ResolvedModel, entry: string, value: DeclarationValue, scope?: EvaluationScope) {
  const predicate = compileDeclaration(model.specification,findDeclaration(model.specification,value.declaration,entry).id,undefined,scope);
  if (predicate.kind !== "formed" || !predicate.truthDomain || predicate.parameters.length !== 1 || predicate.parameters[0].sort !== "Set") {
    throw new TypeError("Coverage must be a unary truth predicate over a set of observations");
  }
  return (points: Iterable<Point>) => {
    const result = predicate.truth([setPoint(points)]);
    return result.kind === "truth" ? {value:result.value} : {reason:result.reason};
  };
}

export const callObservation = (args: readonly Point[], result: Point) =>
  recordPoint({arguments:args.length === 1 ? args[0] : listPoint(args),result});

export const traceEvent = (kind: "command"|"passive", label: Point, input: Point, output: Point) =>
  recordPoint({kind,label,input,output});

export const traceObservation = (states: readonly Point[], events: readonly Point[]) =>
  recordPoint({states:listPoint(states),events:listPoint(events)});

function proofIdentities(request: VerifierRequest) {
  return request.scopeProofs?.map(proof=>JSON.stringify(proof)).sort();
}
function identity(request: VerifierRequest, scope?:string) {
  return {version:scope ? request.sut?.environment ? 3 as const : 2 as const : 1 as const, ...(scope ? {scope,...(request.scopeProofs?.length ? {proofs:proofIdentities(request)!} : {})} : {}),check:request.verifierId, model:request.claim.model.digest, sources:request.sourceDigests ?? {}};
}

export function currentCoverageReplay(request: VerifierRequest, replay: CoverageReplay, scope?:string) {
  const {version,check,model,sources} = identity(request,scope);
  return !!request.sourceDigests && replay.version === version && replay.scope === scope && JSON.stringify(replay.proofs ?? []) === JSON.stringify(proofIdentities(request) ?? []) && check === replay.check && model === replay.model &&
    Object.keys(sources).length === Object.keys(replay.sources).length &&
    Object.entries(sources).every(([file,digest])=>Object.hasOwn(replay.sources,file) && digest === replay.sources[file]);
}

export function scopedReplay(request:VerifierRequest,scope:string,cases:readonly CoverageCase[]) {
  return {...identity(request,scope),cases} satisfies EvidenceValue;
}

export function coverageRun(predicate: CoveragePredicate, declaration: string, request: VerifierRequest, scope?:string) {
  const observed = new Map<string,Point>();
  const cases: CoverageCase[] = [];
  let omitted = 0, limited = false, size = 0;
  function record(input:readonly Point[], observation:string|null, target?:Point, initial?:string, prefix?:string, environment?:string) {
    if (limited) return;
    const encoded = input.map(encodePoint);
    const encodedTarget = target === undefined ? undefined : encodePoint(target);
    size += (environment?.length ?? 0) + (prefix?.length ?? 0) + (initial?.length ?? 0) + (encodedTarget?.length ?? 0) + (observation?.length ?? 0) + encoded.reduce((sum,value)=>sum+value.length,0);
    if (cases.length >= maxObservations || size > 1_000_000) {
      limited = true;
      return;
    }
    cases.push({input:encoded,observation,...(initial === undefined ? {} : {initial}),...(prefix === undefined ? {} : {prefix}),...(environment === undefined ? {} : {environment}),...(encodedTarget === undefined ? {} : {target:encodedTarget})});
  }
  return {
    add(input: readonly Point[], point: Point, target?:Point, initial?:string, environment?:string) {
      record(input,encodePoint(point),target,initial,undefined,environment);
      if (!limited) observed.set(pointKey(point),point);
    },
    omit(input:readonly Point[], target?:Point, initial?:string, prefix?:string, environment?:string) { omitted++; record(input,null,target,initial,prefix,environment); },
    report({impossible = false, searched = 0, targeted = 0, searchLimited = false, open, replayed = false, replayable = true}:
      {impossible?:boolean;searched?:number;targeted?:number;searchLimited?:boolean;open?:string;replayed?:boolean;replayable?:boolean} = {}) {
      const result = predicate(observed.values());
      const reason = open ?? (limited ? "Observation evidence exceeded its budget" : result.reason);
      const status = reason ? "open" : result.value ? "satisfied" : impossible ? "impossible" : "open";
      return {declaration,status,observed:observed.size,omitted,searched,targeted,searchLimited,
        ...(reason ? {reason} : {}),...(replayed ? {replayed} : {}),
        ...(replayable && !limited && !open ? {evidence:{...identity(request,scope),cases}} : {})} satisfies EvidenceValue;
    },
  };
}

export type Candidate<T> = Readonly<{input:T; observation:Point}>;

/** Speculation only. A negative judgment on the union cannot exclude a satisfying subset. */
export function coverageSearch<T>(predicate:CoveragePredicate, observed:readonly Point[], candidates:readonly Candidate<T>[],
  budget:number, completeUniverse=false) {
  let searched = 0, unavailable = false;
  const unique = [...new Map(candidates.map(candidate=>[pointKey(candidate.observation),candidate])).values()];
  function accepts(points:readonly Point[]) {
    searched++;
    const judgment = predicate(points);
    unavailable ||= judgment.reason !== undefined;
    return judgment.value === true;
  }
  const done = (targets:readonly T[], impossible=false, limited=false) => ({targets,impossible,searched,limited});
  if (accepts(observed)) return done([]);
  const pending: number[][] = [[]];
  for (const prefix of pending) {
    for (let index = (prefix.at(-1) ?? -1)+1; index < unique.length; index++) {
      if (searched >= budget) return done([],false,true);
      const selected = [...prefix,index];
      if (accepts([...observed,...selected.map(member=>unique[member].observation)])) {
        return done(selected.map(member=>unique[member].input));
      }
      if (index+1 < unique.length) pending.push(selected);
    }
  }
  return done([],completeUniverse && !observed.length && !unavailable);
}
