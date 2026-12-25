import { createHash } from "node:crypto";
import { EnvironmentTapeError, scheduleDigest } from "../bindings/environment-tape.ts";
import { observeState } from "@archeonis/unvibe-sut-api";
import { samplingRuntime, samplingVerifier, type FastCheckRuntime } from "../bindings/fast-check-runtime.ts";
import { CollectionPoint, decodePoint, encodePoint, findDeclaration, formRefinement, listPoint, pointKey, RecordPoint, recordPoint, setPoint,
  unit, variantPoint, type AstRefinement, type Point, type ResolvedModel, VariantPoint } from "@archeonis/unvibe-language";
import { decode, encode } from "../bindings/host-points.ts";
import { sessionFault, SutSessionError, withExecutableSession } from "../bindings/sut-session.ts";
import type { SharedScope, TraceSample } from "./shared-scope.ts";
import type { SutConfiguration } from "./sut-configurations.ts";
import { OracleError } from "../specification/point-oracle.ts";
import { resolveLinkedPoint, type DeclarationValue } from "./linked-point.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";
import { snapshotEvidenceData, type EvidenceValue, type Verifier, type VerifierRequest, type VerifierResult } from "./verifier-kernel.ts";
import { behaviorCanEmit, behaviorCommands, behaviorSuccessors, passiveReachable, resolveBehavior } from "./concrete-behavior.ts";
import { readModelCase, type ModelPathCase } from "./model-case.ts";
import { coverageBudget, coveragePredicate, coverageRun, coverageSearch, currentCoverageReplay, traceEvent, traceObservation, scopedReplay, type CoverageCase, type CoverageReplay } from "./sampling-coverage.ts";
import { traceCoverageCandidates, type CoverageBranch } from "./trace-coverage-search.ts";
import { InvalidEvidence, ModelUnavailable } from "../model/simulation-projection.ts";

export type TraceSampling = Readonly<{ seed: number; path?: string }>;
/** Configured by a trusted embedding host. Project specifications cannot designate a coverage authority. */
export type TraceCoverageAuthority = Readonly<{
  id: string;
  digest: string;
  justifyDeterminism(binding: Readonly<{ claim: string; modelDigest:string; sourceDigests: Readonly<Record<string,string>>;
    carrier: string; scope: string; symbol: string; artifact: string; specificationDigest: string }>): string | undefined;
}>;
type TraceAuthorization = Readonly<{ authority: TraceCoverageAuthority; sourceDigests: Readonly<Record<string,string>>; specificationDigest: string }>;

function items(point: Point | undefined, field: string) {
  if (!(point instanceof CollectionPoint) || !["List","Set"].includes(point.sort) || !point.items.length) {
    throw new TypeError(`Concrete carrier needs nonempty ${field}`);
  }
  return point.items;
}
function method(receiver: unknown, name: PropertyKey) {
  if (receiver === null || typeof receiver !== "object") throw new OracleError("The SUT did not create an object");
  const entry = Reflect.get(receiver,name);
  if (typeof entry !== "function") throw new OracleError(`The SUT does not have method ${String(name)}`);
  return (...args: unknown[]) => Reflect.apply(entry,receiver,args) as unknown;
}
type Failure = Readonly<{ failure: "gluing" | "output" | "event"; index: number; expected: string; observed: string; actualOutput?: string }>;
type Target = Readonly<{state: Point; indices: readonly number[]}>;
type TraceResult = Readonly<{
  omitted?: boolean;
  environment?: string;
  prefix?: string;
  failure?: Failure;
  targeted?: "confirmed"|"ambiguous";
  observation?: Point;
}>;
class TraceMismatch extends Error {
  constructor(readonly evidence: Failure, readonly prefix?:string, readonly environment?:string) { super("Observed trace violates the refinement"); }
}
class InvalidTraceObservation extends Error {}
const different = (failure: Failure["failure"], index: number, expected: Point, observed: Point): Failure =>
  ({failure,index,expected:encodePoint(expected),observed:encodePoint(observed)});

/** Retain a shortest admitted prefix per abstract state and target each outgoing command once. */
function traceTargets(initial: readonly Point[], commands: readonly VariantPoint[], maximum: number,
  successors: (states: readonly Point[], command: VariantPoint) => readonly {next: Point}[]) {
  const queue = initial.map((state)=>({state,prefix:[] as readonly number[]}));
  const visited = new Set(initial.map(pointKey));
  const cases: Target[] = [];
  let probes = 0;
  for (const {state,prefix} of queue) {
    if (prefix.length === maximum) continue;
    for (const [index,command] of commands.entries()) {
      if (probes++ === 10_000) return {cases,limited:true};
      const next = successors([state],command);
      if (!next.length) continue;
      const indices = [...prefix,index];
      cases.push({state,indices});
      if (indices.length === maximum) continue;
      for (const outcome of next) {
        const key = pointKey(outcome.next);
        if (visited.has(key)) continue;
        visited.add(key);
        queue.push({state:outcome.next,prefix:indices});
      }
    }
  }
  return {cases,limited:false};
}

type DirectTraceBinding = Readonly<{
  sut?:SutConfiguration;
  sampling?:SharedScope;
  artifact: string;
  carrier: DeclarationValue;
  scope: DeclarationValue;
}>;

export function concreteTraceVerifier(model: ResolvedModel, refinement: AstRefinement, data: DirectTraceBinding,
  sampling: TraceSampling = {seed:41}, authorization?: TraceAuthorization, requireCoverage = false, modelCase?:ModelPathCase, savedCoverage?:CoverageReplay) {
  if (modelCase && (modelCase.model !== model.digest || refinement.mode !== "behavior" ||
      !modelCase.symbolic && findDeclaration(model.specification,refinement.claim.segments,refinement.span.file).id !== modelCase.behavior)) {
    throw new InvalidEvidence("The saved path must refer to the current specification and a compatible concrete behavior");
  }
  const carrier = resolveLinkedPoint(model,refinement.span.file,data.carrier);
  const scope = resolveLinkedPoint(model,refinement.span.file,data.scope);
  if (!(carrier instanceof RecordPoint) || !(scope instanceof RecordPoint) || scope.fields.kind !== "traces" ||
      typeof scope.fields.maxSteps !== "bigint" || scope.fields.maxSteps < 0n) throw new TypeError("Invalid trace carrier or scope");
  const maximum = scope.fields.maxSteps;
  const shared = data.sampling;
  if (shared && (!data.sut || shared.maxSteps === undefined || BigInt(shared.maxSteps) !== maximum)) {
    throw new TypeError("Shared trace sampling requires a managed SUT and the same depth in both scopes");
  }
  const concretePoints = items(carrier.fields.concreteStates,"concreteStates");
  const carrierPoint = encodePoint(carrier), scopePoint = encodePoint(scope);
  const observations = ["commands","state"];
  if (scope.fields.evaluationCarrier !== undefined && refinement.mode !== "behavior") {
    throw new TypeError("An evaluation carrier requires a behavior model");
  }
  const evaluationScope = shared?.evaluation ?? (scope.fields.evaluationCarrier === undefined ? undefined
    : {carrier:setPoint(items(scope.fields.evaluationCarrier,"evaluationCarrier")),provenance:"linked trace scope"});
  const coverage = "concrete" in refinement && refinement.concrete.kind === "concrete-artifact" && refinement.concrete.coverage;
  const coverageName = coverage ? coverage.segments.join(".") : undefined;
  const predicate = coverageName && coveragePredicate(model,refinement.span.file,{declaration:coverageName},evaluationScope);
  function unavailableCoverage(request:VerifierRequest,reason:string) {
    return predicate && coverageName
      ? {detail:{samplingCoverage:coverageRun(predicate,coverageName,request).report({open:reason,replayable:false})}}
      : {};
  }
  const searchBudget = coverageBudget(scope.fields.coverageSearch);
  const runs = scope.fields.runs ?? 100n;
  if (typeof runs !== "bigint" || runs < 1n || runs > 10_000n) throw new TypeError("Invalid trace sampling runs");
  if (shared && scope.fields.evaluationCarrier !== undefined &&
      JSON.stringify([...items(scope.fields.evaluationCarrier,"evaluationCarrier").map(encodePoint)].sort()) !== JSON.stringify([...shared.carrier].sort())) {
    throw new TypeError("Trace evaluation carrier differs from the shared sampling scope");
  }
  const formed = formRefinement(model.specification,refinement,evaluationScope);
  if (formed.kind !== "formed") throw new TypeError(`Invalid refinement ${refinement.id}: ${formed.reason}`);
  if (formed.mode !== "traces" && formed.mode !== "behavior") throw new TypeError("Expected a trace or behavior refinement");
  const {gluing} = formed;
  const step = formed.mode === "traces" ? formed.step : undefined;
  const projection = formed.mode === "behavior" ? resolveBehavior(model,formed.claim,evaluationScope) : undefined;
  if (projection?.kind === "open") {
    const selection = {...selectRefinementVerifier({kind:"open",reason:projection.reason}),scope:scopePoint,observations,...(shared ? {sampling:shared.identity,...(refinement.mode === "behavior" ? {target:findDeclaration(model.specification,refinement.claim.segments,refinement.span.file).id} : {})} : {})};
    const verifier: Verifier = {
      descriptor:{id:"unvibe-concrete-open",version:"1",inputs:[],
        capabilities:[{target:"executable",bases:[selection.basis]}],
        settings:{reason:selection.reason,carrier:carrierPoint,scope:scopePoint,observations}},
      async verify(request) { return {verdict:"inconclusive",basis:"none",reason:selection.reason,...unavailableCoverage(request,selection.reason)}; },
    };
    return [{selection,verifier}];
  }
  const behavior = projection?.kind === "model" ? projection : undefined;
  const passive = behavior && behaviorCanEmit(behavior);
  const pollMethod = passive ? "poll" : undefined;
  if (pollMethod) observations.push("passive-events");
  if (behavior && Object.keys(carrier.fields).some((field)=>field !== "concreteStates")) {
    throw new TypeError("Behavior defines its abstract states and commands in the model");
  }
  const abstractStates = new Set((behavior?.nodes ?? items(carrier.fields.abstractStates,"abstractStates")).map(pointKey));
  const concreteStates = new Set(concretePoints.map(pointKey));
  const offered = behavior && behaviorCommands(behavior);
  const commands = offered ? offered.commands : items(carrier.fields.commands,"commands").map((command)=>{
    if (!(command instanceof VariantPoint)) throw new TypeError("Carrier commands must be variant points");
    return command;
  });
  const distinct = new Set(commands.map(pointKey));
  if (distinct.size !== commands.length) throw new TypeError("Duplicate carrier command");
  const point = (descriptor: typeof gluing, args: readonly Point[]): Point => {
    const result = descriptor.verifyAnnotation(args);
    if (result.kind !== "contract" || !result.satisfied || result.observation === undefined) {
      throw new OracleError("An abstract operation could not supply an admitted point");
    }
    return result.observation;
  };
  const initial = formed.mode === "traces" ? [point(formed.initial,[])] : [...behavior!.initial].map((index)=>behavior!.nodes[index]);
  if (initial.some((state)=>!abstractStates.has(pointKey(state)))) throw new TypeError("Carrier omits an abstract initial state");
  const scopedStates = shared && new Set(shared.carrier.map(wire=>pointKey(decodePoint(wire,{models:[model]}))));
  if (scopedStates && (abstractStates.size !== scopedStates.size || [...abstractStates].some(key=>!scopedStates.has(key)))) {
    throw new TypeError("Trace state carrier differs from the shared sampling scope");
  }
  const starts = new Map<string,TraceSample>();
  if (shared) {
    for (const row of shared.traces ?? initial.map(state=>({state,setup:unit,commands:undefined}))) {
      if (!initial.some(state=>pointKey(state) === pointKey(row.state)) ||
          row.commands?.some(command=>!distinct.has(pointKey(command)))) {
        throw new TypeError("A shared trace row has an inadmissible start or command");
      }
      starts.set(encodePoint(recordPoint({state:row.state,setup:row.setup,...(row.commands ? {commands:listPoint(row.commands)} : {})})),row);
    }
  }
  function glued(expected: Point, observed: Point, index: number) {
    const admitted = gluing.admits([expected,observed]);
    if (admitted.kind !== "admission") throw new OracleError(admitted.reason);
    if (!admitted.admitted) return "invalid" as const;
    if (!concreteStates.has(pointKey(observed))) throw new OracleError("Observed state is outside the selected concrete carrier");
    const result = gluing.truth([expected,observed]);
    if (result.kind !== "truth") throw new OracleError("The gluing relation is unavailable for observed state");
    if (!result.value) return different("gluing",index,expected,observed);
  }
  function successors(states: readonly Point[], command: VariantPoint) {
    if (!step) return behaviorSuccessors(behavior!,states,{label:offered!.labels.get(command.tag)!,input:command.payload},true);
    return states.flatMap((state)=>{
      const admission = step.admits([state,command]);
      if (admission.kind !== "admission") throw new OracleError(admission.reason);
      if (!admission.admitted) return [];
      const result = point(step,[state,command]);
      const entries = result instanceof CollectionPoint && result.sort === "Set" ? result.items : [result];
      if (complete && !entries.length) throw new OracleError("The selected scope includes a trace without a required abstract outcome");
      return entries.map((entry)=>{
        if (!(entry instanceof RecordPoint) || entry.fields.next === undefined || entry.fields.output === undefined) {
          throw new OracleError("The abstract step must return next and output points");
        }
        if (!abstractStates.has(pointKey(entry.fields.next))) throw new OracleError("Abstract trace leaves the selected carrier");
        return { next:entry.fields.next, output:entry.fields.output };
      });
    });
  }
  function admitted(trace:readonly VariantPoint[], row:TraceSample|undefined) {
    if (!row) return true;
    if (row.commands && (row.commands.length !== trace.length ||
        row.commands.some((command,index)=>pointKey(command) !== pointKey(trace[index])))) return false;
    let states: readonly Point[] = [row.state];
    for (const command of trace) {
      const before = behavior ? passiveReachable(behavior,states) : states;
      states = successors(before,command).map(({next})=>next);
      if (!states.length) return false;
    }
    return true;
  }
  const authoredWord = (row:TraceSample) => row.commands?.map(command=>commands.find(candidate=>pointKey(candidate)===pointKey(command))!);
  const outputLabel = (command: VariantPoint) => offered?.labels.get(command.tag) ?? command.tag;
  function* hypotheticalSnapshots(branch:CoverageBranch,spend:()=>boolean) {
    const queue = [branch];
    for (const candidate of queue) {
      if (!spend()) return;
      for (const observed of concretePoints) {
        if (!spend()) return;
        if (!glued(candidate.state,observed,-1)) yield {...candidate,observed};
      }
      if (!behavior || !pollMethod || candidate.polls === 100) continue;
      const node = behavior.keys.get(pointKey(candidate.state))!;
      for (const edge of behavior.outgoing[node]) {
        if (edge.input || !edge.visible) continue;
        for (const next of behavior.closure([edge.target])) {
          if (!spend()) return;
          const {label,input,output} = edge.visible;
          queue.push({state:behavior.nodes[next],events:[...candidate.events,traceEvent("passive",label,input,output)],polls:candidate.polls+1});
        }
      }
    }
  }
  const authority = authorization?.authority;
  if (authority && (!authority.id.trim() || !authority.digest.trim())) throw new TypeError("Expected a pinned coverage authority");
  const justification = authorization && authority?.justifyDeterminism({claim:refinement.id,carrier:carrierPoint,scope:scopePoint,
    modelDigest:model.digest,sourceDigests:Object.freeze(authorization.sourceDigests),symbol:"default",artifact:data.artifact,
    specificationDigest:authorization.specificationDigest});
  let prefixes = 1n, width = 1n;
  for (let depth = 1n; depth <= maximum && depth <= 128n && prefixes <= 10_000n; depth++) {
    width *= BigInt(commands.length);
    prefixes += width;
  }
  const canEnumerate = maximum <= 128n && prefixes <= 10_000n;
  const complete = !data.sut && !behavior && canEnumerate && !!justification?.trim() && sampling.path === undefined;
  for (const row of starts.values()) {
    const word = authoredWord(row);
    if (word && !admitted(word,row)) throw new TypeError("An authored trace is not reachable from its selected initial state");
  }
  if (requireCoverage && !complete) {
    const reason = data.sut ? "Exhaustive verification requires a direct deterministic Step binding" : behavior
      ? "Exhaustive verification currently requires an explicit deterministic Step binding without passive events"
      : !canEnumerate ? "The selected trace scope exceeds the exhaustive trace budget"
        : "The coverage authority did not attest the complete pinned trace binding";
    const selection = {...selectRefinementVerifier({kind:"open",reason}),scope:scopePoint,observations,...(shared ? {sampling:shared.identity,...(refinement.mode === "behavior" ? {target:findDeclaration(model.specification,refinement.claim.segments,refinement.span.file).id} : {})} : {})};
    const verifier: Verifier = {
      descriptor:{id:"unvibe-concrete-exhaustive-open",version:"1",inputs:[],
        capabilities:[{target:"executable",bases:[selection.basis]}],
        settings:{reason,scope:scopePoint,authority:authority?.digest ?? null}},
      async verify(request) { return {verdict:"inconclusive",basis:"none",reason,...unavailableCoverage(request,reason)}; },
    };
    return [{selection,verifier}];
  }
  const traceSelection = {...selectRefinementVerifier({kind:"traces",completeOutcomes:complete}),scope:scopePoint,observations,...(shared ? {sampling:shared.identity,...(refinement.mode === "behavior" ? {target:findDeclaration(model.specification,refinement.claim.segments,refinement.span.file).id} : {})} : {})};
  const caseSelection = {...selectRefinementVerifier({kind:"examples"}),reason:"A rechecked model path supplies the input sequence",scope:scopePoint,observations,...(shared ? {sampling:shared.identity,...(refinement.mode === "behavior" ? {target:findDeclaration(model.specification,refinement.claim.segments,refinement.span.file).id} : {})} : {})};
  const propertySelection = {...selectRefinementVerifier({kind:"traces",targeted:true}),scope:scopePoint,observations,...(shared ? {sampling:shared.identity,...(refinement.mode === "behavior" ? {target:findDeclaration(model.specification,refinement.claim.segments,refinement.span.file).id} : {})} : {})};
  const {seed} = sampling;
  const inputs = [...new Set([...(data.sut?.inputs ?? []),...(modelCase?.verifier.descriptor.inputs ?? [])])];
  function verifier(selection: typeof traceSelection, replay?: string): Verifier {
    const strategy = selection.key;
    const path = strategy === "pbt" ? replay?.slice("pbt:".length) : replay;
    const descriptor: Verifier["descriptor"] = {id:`unvibe-concrete-${strategy}`,version:"4",inputs,
      capabilities:[{target:"executable",bases:[selection.basis]}],
      settings:{strategy,reason:selection.reason,carrier:carrierPoint,scope:scopePoint,seed,path:replay ?? null,
        coverage:coverageName ?? null,sut:data.sut ?? null,...(savedCoverage ? {savedCoverage:savedCoverage.cases.length} : {}),
        ...(modelCase ? {source:snapshotEvidenceData(modelCase.verifier.descriptor),evidence:snapshotEvidenceData(modelCase.proof)} : {}),
        ...(complete && authority ? {authority:{id:authority.id,digest:authority.digest,justification:justification!}} : {})}};
    const family = strategy === "pbt" ? "pbt" : "mbt";
    return complete || modelCase ? { descriptor, verify } : samplingVerifier({ descriptor, verify }, family);

    async function verify(request: VerifierRequest): Promise<VerifierResult> {
      if (path?.startsWith("custom:")) return {verdict:"inconclusive",basis:"none",reason:"The replay path belongs to a property generator"};
      if (maximum > 128n) {
        const reason = "The trace scope exceeds the MBT step budget";
        return {verdict:"inconclusive",basis:"none",reason,...unavailableCoverage(request,reason)};
      }
      if (complete && (!request.sourceDigests || Object.keys(request.sourceDigests).length !== Object.keys(authorization!.sourceDigests).length ||
          Object.entries(authorization!.sourceDigests).some(([file,digest])=>request.sourceDigests?.[file] !== digest))) {
        request.reportInputDrift?.();
        return {verdict:"inconclusive",basis:"none",reason:"The trace coverage authority considered different source bytes"};
      }
      const scopeIdentity = shared?.identity.digest;
      const replayScope = scopeIdentity && data.sut?.environment
        ? createHash("sha256").update(JSON.stringify([3,scopeIdentity,data.sut.configuration,scheduleDigest(data.sut.environment)])).digest("hex")
        : scopeIdentity;
      const measured = predicate && coverageName ? coverageRun(predicate,coverageName,request,replayScope)
        : shared ? coverageRun(()=>({value:true}),shared.identity.declaration,request,replayScope!) : undefined;
      let guidance: {searched?:number;targeted?:number;searchLimited?:boolean;impossible?:boolean;open?:string;replayed?:boolean} = {};
      const report = (): Record<string,EvidenceValue> => {
        if (!measured) return {};
        const result = measured.report({...guidance,replayable:!complete});
        return {...(predicate ? {samplingCoverage:result} : {}),...(shared && result.evidence ? {samplingReplay:result.evidence,...(guidance.replayed ? {replayed:true} : {})} : {})};
      };
      if (savedCoverage && !currentCoverageReplay(request,savedCoverage,replayScope)) {
        return {verdict:"invalid",basis:"none",reason:"Saved coverage is stale or belongs to another check"};
      }
      if (shared && !starts.size) return {verdict:"inconclusive",basis:"none",reason:"The declared finite initial sample set is empty"};
      if (shared && savedCoverage && savedCoverage.cases.some(row=>{
        const start = row.initial && starts.get(row.initial);
        const word = row.input.map(wire=>commands.find(command=>encodePoint(command) === wire));
        return !start || word.length > Number(maximum) || word.some(command=>command === undefined) ||
          !admitted(word as VariantPoint[],start);
      })) {
        return {verdict:"invalid",basis:"none",reason:"Saved initial sample is outside the shared scope"};
      }
      try {
        const derived: VariantPoint[] = [];
        let route: ReturnType<typeof readModelCase>;
        if (modelCase) {
          const checked = await modelCase.verifier.verify(request);
          if (checked.verdict !== "passed" && checked.verdict !== "refuted") {
            return {verdict:checked.verdict,basis:"none",reason:checked.reason ?? "The saved model path did not validate"};
          }
          if (!behavior || !offered) return {verdict:"inconclusive",basis:"none",reason:"The concrete binding has no executable behavior"};
          route = readModelCase(behavior,modelCase);
          if (!route) return {verdict:"inconclusive",basis:"none",reason:"The case needs a nonempty finite path of controllable input events"};
          for (const event of route.events) {
            const command = commands.find(command=>encodePoint(offered.labels.get(command.tag)!) === event.label && encodePoint(command.payload) === event.input);
            if (!command) return {verdict:"invalid",basis:"none",reason:"The saved path contains an input outside the concrete binding"};
            derived.push(command);
          }
          if (derived.length > maximum) return {verdict:"inconclusive",basis:"none",reason:"The model path exceeds the concrete trace scope"};
        }
        type CheckTrace = (trace:readonly VariantPoint[], target?:Target, path?:ReturnType<typeof readModelCase>, row?:TraceSample)=>Promise<TraceResult>;
        function withTraceSession(use:(check:CheckTrace,attempts:()=>number)=>Promise<VerifierResult>) {
          return withExecutableSession(request,data.sut,async (factory,reset,read,seal):Promise<VerifierResult> => {
            if (!factory) return {verdict:"inconclusive",basis:"none",reason:"Selected SUT is not callable"};
            const create = factory as () => unknown;
            let attempts = 0;
            function observation(value: unknown) {
              try { return read ? read(value) : decode(value,false); }
              catch (error) {
                if (error instanceof OracleError || error instanceof TypeError) throw new InvalidTraceObservation(error.message,{cause:error});
                throw error;
              }
            }
            async function check(trace: readonly VariantPoint[], target?: Target, path?: ReturnType<typeof readModelCase>, row?:TraceSample):Promise<TraceResult> {
              request.signal?.throwIfAborted();
              const selectedInitial = row ? [row.state] : initial;
              const instance = reset ? await reset({kind:"trace",initialStates:selectedInitial.map(state=>encode(state,false)),
                ...(row ? {setup:encode(row.setup,false)} : {})}) : await create();
              attempts++;
              let snapshot: ReturnType<typeof method>;
              let poll: ReturnType<typeof method> | undefined;
              try {
                snapshot = method(instance,observeState);
                if (behavior && pollMethod) {
                  try { poll = method(instance,pollMethod); }
                  catch (error) { throw new OracleError("The concrete binding cannot observe passive visible events",{cause:error}); }
                }
              } catch (error) {
                if (reset) throw new SutSessionError("The initialized SUT cannot supply its observations",{cause:error});
                throw error;
              }
              let events = 0;
              const snapshots: Point[] = [], eventLog: Point[] = [];
              const prefix = () => row ? encodePoint(traceObservation(snapshots,eventLog)) : undefined;
              const omitted = () => ({omitted:true,prefix:prefix()});
              async function observe(states: readonly Point[], index: number) {
                while (poll && behavior) {
                  const raw = await poll();
                  if (raw === undefined) break;
                  if (++events > 100) throw new OracleError("The passive event budget was exhausted");
                  const event = observation(raw);
                  if (!(event instanceof RecordPoint)) throw new InvalidTraceObservation("Expected a passive event record");
                  const {label,input,output} = event.fields;
                  if (label === undefined || input === undefined || output === undefined) {
                    throw new InvalidTraceObservation("A passive event requires label, input and output");
                  }
                  const permitted = behaviorSuccessors(behavior,states,{label,input},false);
                  states = permitted.filter((edge)=>pointKey(output) === pointKey(edge.output)).map(({next})=>next);
                  if (!states.length) return {states,failure:{failure:"event" as const,index,
                    expected:permitted.length ? encodePoint(permitted[0].output) : "No matching passive event",observed:encodePoint(event)}};
                  if (measured) eventLog.push(traceEvent("passive",label,input,output));
                }
                const observed = observation(await snapshot());
                const results = states.map((state)=>({state,failed:glued(state,observed,index)}));
                const compatible = [...new Map(results.filter(({failed})=>!failed).map(({state})=>[pointKey(state),state])).values()];
                if (compatible.length) {
                  if (measured) snapshots.push(observed);
                  return {states:compatible};
                }
                const failure = results.find(({failed})=>failed !== "invalid")?.failed;
                if (!failure || failure === "invalid") throw new InvalidTraceObservation("Observed state does not belong to any compatible gluing domain");
                return {states:compatible,failure};
              }
              if (row) {
                try {
                  const observed = observation(await snapshot());
                  if (glued(row.state,observed,-1)) throw new Error("Initial observation does not match the selected state");
                } catch (error) {
                  throw new SutSessionError("Initialized SUT state does not match the selected sample",{cause:error});
                }
              }
              const start = await observe(selectedInitial,-1).catch((error:unknown)=>{
                if (reset) throw new SutSessionError("Could not observe the initialized SUT state",{cause:error});
                throw error;
              });
              if (start.failure) {
                if (reset) throw new SutSessionError("Initialized SUT state does not match the refinement");
                return {failure:start.failure};
              }
              let states = start.states;
              const follows = (states: readonly Point[], offset:number) =>
                !path || events === 0 && states.length === 1 && encodePoint(states[0]) === path.states[offset];
              if (!follows(states,0)) return omitted();
              let targeted: "confirmed" | "ambiguous" | undefined;
              for (const [index, command] of trace.entries()) {
                if (target && index === trace.length-1) {
                  const targetKey = pointKey(target.state);
                  if (!states.some((state)=>pointKey(state) === targetKey)) return omitted();
                  targeted = states.length === 1 ? "confirmed" : "ambiguous";
                }
                const expected = successors(states,command);
                if (!expected.length) return omitted();
                const payload = encode(command.payload,false);
                const output = observation(await method(instance,"step")({tag:command.tag,payload,
                  ...(offered ? {label:encode(offered.labels.get(command.tag)!,false)} : {})}));
                const compatible = expected.filter((item)=>pointKey(output) === pointKey(item.output));
                if (!compatible.length) return {failure:different("output",index,expected[0].output,output),prefix:prefix()};
                if (measured) eventLog.push(traceEvent("command",outputLabel(command),command.payload,output));
                const next = await observe(compatible.map((item)=>item.next),index);
                if (next.failure) return {failure:{...next.failure,actualOutput:encodePoint(output)},prefix:prefix()};
                states = next.states;
                if (!follows(states,index+1) || path && encodePoint(output) !== path.events[index].output) return omitted();
              }
              return {targeted,observation:measured && traceObservation(snapshots,eventLog)};
            }
            const checkWithEnvironment: CheckTrace = async (...args) => {
              const result = await check(...args);
              request.signal?.throwIfAborted();
              return {...result,environment:seal!()};
            };
            return use(seal ? checkWithEnvironment : check,()=>attempts);
          },inputs);
        }
        let pending: {trace:readonly VariantPoint[];target?:Target;starting?:string;row?:TraceSample;failure:Failure;prefix?:string;environment?:string;path:string} | undefined;
        function confirmedFailure(trace:readonly VariantPoint[], target:Target|undefined, starting:string|undefined,
            failure:Failure,prefix:string|undefined,counterexamplePath:string,environment?:string):VerifierResult {
          if (measured) guidance.open = "The sample contains a conformance violation";
          return {verdict:"refuted",basis:"empirical",detail:{strategy,scope:scopePoint,seed,
            path:strategy === "pbt" ? `pbt:${counterexamplePath}` : counterexamplePath,replayed:true,
            trace:trace.map(encodePoint),...(target ? {target:{abstractState:encodePoint(target.state),index:trace.length-1}} : {}),
            ...failure,...report(),...replayFailure(trace,failure,starting,target,prefix,environment)}};
        }
        function replayFailure(trace:readonly VariantPoint[], failure:Failure, starting?:string, target?:Target, prefix?:string, environment?:string): Record<string,EvidenceValue> {
          if (!shared || !starting) return {};
          const item:CoverageCase = {input:trace.map(encodePoint),initial:starting,observation:null,failure:JSON.stringify(failure),
            ...(target ? {target:encodePoint(target.state)} : {}),...(prefix !== undefined ? {prefix} : {}),...(environment === undefined ? {} : {environment})};
          return {samplingReplay:scopedReplay(request,replayScope!,[item])};
        }
        const result = await withTraceSession(async (check,attempts):Promise<VerifierResult> => {
          const cap = Number(maximum);
          if (savedCoverage && measured) {
            const allowedCommands = new Map(commands.map(command=>[encodePoint(command),command]));
            if (savedCoverage.cases.some(({input})=>input.length > cap || input.some(wire=>!allowedCommands.has(wire)))) {
              return {verdict:"invalid",basis:"none",reason:"Saved coverage contains commands outside the trace carrier or scope"};
            }
            const gates = new Map<string,Point>();
            for (const {target,input} of savedCoverage.cases) {
              if (target === undefined) continue;
              if (strategy !== "pbt" || !input.length) {
                return {verdict:"invalid",basis:"none",reason:"Saved coverage requires a command for each trace target"};
              }
              if (gates.has(target)) continue;
              let state:Point;
              try { state = decodePoint(target,{models:[model]}); }
              catch { return {verdict:"invalid",basis:"none",reason:"Invalid saved coverage target"}; }
              if (!abstractStates.has(pointKey(state)) || encodePoint(state) !== target) {
                return {verdict:"invalid",basis:"none",reason:"Saved coverage contains a target outside the trace carrier"};
              }
              gates.set(target,state);
            }
            let repeatedFailure: Failure | undefined;
            for (const row of savedCoverage.cases) {
              const trace = row.input.map(wire=>allowedCommands.get(wire)!);
              const gate = row.target === undefined ? undefined : gates.get(row.target)!;
              const result = await check(trace,gate === undefined ? undefined : {state:gate,indices:[]},
                undefined,row.initial === undefined ? undefined : starts.get(row.initial));
              if (result.environment !== row.environment) {
                return {verdict:"invalid",basis:"none",reason:"The saved environment transcript did not repeat"};
              }
              if (row.failure !== undefined && result.failure && JSON.stringify(result.failure) === row.failure && result.prefix === row.prefix) {
                repeatedFailure = result.failure;
                continue;
              }
              if (row.observation === null && row.failure === undefined && result.omitted && result.prefix === row.prefix) {
                measured.omit(trace,gate,row.initial,result.prefix,result.environment);
                continue;
              }
              if (!result.observation || encodePoint(result.observation) !== row.observation) {
                guidance.open = "Saved coverage observation did not repeat";
                return {verdict:"inconclusive",basis:"empirical",reason:guidance.open,detail:report()};
              }
              measured.add(trace,result.observation,gate,row.initial,result.environment);
            }
            if (repeatedFailure) return {verdict:"refuted",basis:"empirical",detail:{replayed:true,...repeatedFailure}};
            guidance.replayed = true;
            return {verdict:"inconclusive",basis:savedCoverage.cases.length ? "empirical" : "none",reason:"Rechecked the saved sample",detail:report()};
          }
          if (modelCase) {
            const {failure,omitted,prefix,environment} = await check(derived,undefined,route);
            const detail = {strategy:"examples",scope:scopePoint,trace:derived.map(encodePoint),attempts:attempts(),
              ...(environment === undefined ? {} : {environment})};
            if (omitted) return {verdict:"inconclusive",basis:"empirical",reason:"The concrete execution could not follow the selected input sequence",detail};
            if (failure) {
              const repeated = await check(derived,undefined,route);
              if (JSON.stringify(repeated.failure) !== JSON.stringify(failure) || repeated.prefix !== prefix || repeated.environment !== environment) {
                return {verdict:"inconclusive",basis:"none",reason:"The selected model case failure did not repeat",detail};
              }
              return {verdict:"refuted",basis:"empirical",detail:{...detail,attempts:attempts(),replayed:true,...failure}};
            }
            return {verdict:"passed",basis:"empirical",detail};
          }
          if (complete) {
            const visited = new Set<string>(), extended = new Set<string>();
            const pending: number[][] = [[]];
            for (const word of pending) {
              const trace = word.map((index)=>commands[index]);
              const {failure,omitted,observation} = await check(trace);
              if (observation) measured?.add(trace,observation);
              if (omitted) measured?.omit(trace);
              if (failure) {
                guidance.open = "The sample contains a conformance violation";
                return {verdict:"refuted",basis:"exhaustive",detail:{strategy:selection.key,scope:scopePoint,trace:trace.map(encodePoint),...failure,...report()}};
              }
              if (omitted) continue;
              visited.add(word.join(","));
              if (word.length) extended.add(word.slice(0,-1).join(","));
              if (word.length < cap) commands.forEach((_,index)=>pending.push([...word,index]));
            }
            const assessed = measured?.report({...guidance,replayable:false});
            return {verdict:!assessed || assessed.status === "satisfied" ? "passed" : "inconclusive",basis:"exhaustive",
              detail:{strategy:selection.key,scope:scopePoint,traces:visited.size-extended.size,prefixes:visited.size,attempts:attempts(),
                ...(assessed ? {conformance:"passed",samplingCoverage:assessed} : {})}};
          }
          const fc: FastCheckRuntime = await samplingRuntime(request.projectRoot, family, request.confirmInputs);
          const targets = strategy === "pbt" && !shared
            ? traceTargets(behavior ? passiveReachable(behavior,initial) : initial,commands,cap,(states,command)=>{
              const next = successors(states,command);
              return behavior ? passiveReachable(behavior,next.map(({next})=>next)).map((next)=>({next})) : next;
            }) : undefined;
          if (targets && !targets.cases.length && !predicate) {
            return {verdict:"inconclusive",basis:"none",reason:"No reachable state-command pair within the selected scope",
              detail:{strategy,targets:0,planningLimited:targets.limited}};
          }
          let planned: readonly (readonly number[])[] = [];
          const keys = [...starts.keys()];
          if (predicate) {
            try {
              const search = (states:readonly Point[],budget:number) => traceCoverageCandidates({
                initial:states,commands,maximum:cap,budget,snapshots:hypotheticalSnapshots,successors,label:outputLabel,
              });
              if (shared) {
                const count = Math.min(searchBudget,keys.length);
                const budget = Math.floor(searchBudget/count);
                const candidates = keys.slice(0,count).map((key,index)=>{
                  const row = starts.get(key)!;
                  const found = search([row.state],budget);
                  return {...found,candidates:found.candidates.filter(candidate=>
                    admitted(candidate.input.map(command=>commands[command]),row)).map(candidate=>({
                    input:[index,...candidate.input],observation:candidate.observation,
                  }))};
                });
                const plan = coverageSearch(predicate,[],candidates.flatMap(item=>item.candidates),searchBudget,false);
                planned = plan.targets;
                guidance = {searched:plan.searched+candidates.reduce((n,item)=>n+item.searched,0),targeted:planned.length,
                  searchLimited:plan.limited || count < keys.length || candidates.some(item=>item.limited)};
              } else {
                const found = search(initial,searchBudget);
                const plan = coverageSearch(predicate,[],found.candidates,searchBudget,!found.limited);
                planned = plan.targets;
                guidance = {searched:found.searched+plan.searched,targeted:planned.length,
                  searchLimited:found.limited || plan.limited,impossible:plan.impossible};
              }
            } catch (error) {
              if (!(error instanceof OracleError)) throw error;
              guidance.searchLimited = true;
            }
          }
          const arbitrary = targets?.cases.length ? fc.integer({min:0,max:targets.cases.length-1}).map((index)=>[index])
            : !commands.length ? fc.constant([] as number[])
            : fc.array(fc.integer({min:0,max:commands.length-1}),{maxLength:cap});
          const examples = targets
            ? targets.cases.slice(0,targets.cases.length <= 100 ? 100 : 32).map((_,index)=>[index])
            : [[], ...(cap > 0 ? commands.map((_,index)=>[index]) : []), ...(cap > 1 && commands.length > 1 ? [[0,1]] : [])];
          const targetFor = (indices: readonly number[]) => indices[0] === -1 ? undefined : targets?.cases[indices[0]];
          const traceFor = (indices: readonly number[]) =>
            (indices[0] === -1 ? indices.slice(1) : targetFor(indices)?.indices ?? indices).map(index=>commands[index]);
          const observedExamples = [...planned.map(word=>[-1,...word]),...examples];
          const selectionArbitrary = shared
            ? fc.tuple(fc.integer({min:0,max:keys.length-1}), arbitrary).map(([row,indices])=>[row,...indices])
            : arbitrary;
          const scheduledExamples = shared
            ? [...planned,...keys.map((_,index)=>[index,...(examples[index % examples.length] ?? [])])]
            : observedExamples;
          function selected(indices:readonly number[]) {
            const initial = shared ? keys[indices[0]] : undefined;
            const row = initial === undefined ? undefined : starts.get(initial);
            const word = shared ? indices.slice(1) : indices;
            const trace = row && authoredWord(row) || traceFor(word);
            return {trace,target:targetFor(word),initial,row};
          }
          const confirmed = new Set<number>(), ambiguous = new Set<number>();
          const property = fc.asyncProperty(selectionArbitrary,async (indices)=>{
            const {trace,target,initial,row} = selected(indices);
            fc.pre(admitted(trace,row));
            const {failure,targeted,observation,omitted,prefix,environment} = await check(trace,target,undefined,row);
            if (observation) measured?.add(trace,observation,target?.state,initial,environment);
            if (omitted) measured?.omit(trace,target?.state,initial,prefix,environment);
            if (failure) throw new TraceMismatch(failure,prefix,environment);
            if (targeted === "confirmed") confirmed.add(indices[0]);
            if (targeted === "ambiguous") ambiguous.add(indices[0]);
          });
          const sample = await fc.check(property,{seed,path,numRuns:path === undefined ? (shared ? scheduledExamples.length : planned.length)+Number(runs) : 1,
            endOnFailure:path !== undefined,examples:scheduledExamples.map((indices):[number[]]=>[[...indices]])});
          if (!sample.failed) {
            if (path !== undefined) return {verdict:"inconclusive",basis:"none",reason:"Replay did not reproduce a trace violation"};
            return {verdict:"inconclusive",basis:"empirical",reason:"No counterexample in the observed sample",detail:{strategy,seed,scope:scopePoint,attempts:attempts(),...report(),
              ...(targets ? {targets:targets.cases.length,confirmed:confirmed.size,ambiguous:[...ambiguous].filter((id)=>!confirmed.has(id)).length,
                planningLimited:targets.limited} : {})}};
          }
          if (shared && !sample.errorInstance) {
            guidance.open = "Sampling budget did not supply enough admitted trace candidates";
            return {verdict:"inconclusive",basis:"none",reason:guidance.open,detail:report()};
          }
          if (!(sample.errorInstance instanceof TraceMismatch)) throw sample.errorInstance;
          const [indices] = sample.counterexample ?? [];
          if (!indices || sample.counterexamplePath === null) return {verdict:"inconclusive",basis:"none",reason:"Sampling did not supply a reproducible trace"};
          const {trace,target,initial:starting,row} = selected(indices);
          if (shared) {
            pending = {trace,target,starting,row,failure:sample.errorInstance.evidence,prefix:sample.errorInstance.prefix,environment:sample.errorInstance.environment,
              path:sample.counterexamplePath};
            return {verdict:"inconclusive",basis:"none",reason:"The counterexample requires fresh-state confirmation"};
          }
          const {failure,prefix,environment} = await check(trace,target,undefined,row);
          if (!failure || JSON.stringify(failure) !== JSON.stringify(sample.errorInstance.evidence) || prefix !== sample.errorInstance.prefix || environment !== sample.errorInstance.environment) {
            return {verdict:"inconclusive",basis:"none",reason:"The counterexample did not repeat on a fresh instance"};
          }
          return confirmedFailure(trace,target,starting,failure,prefix,sample.counterexamplePath,environment);
        });
        if (!pending) return result;
        const {trace,target,starting,row,failure:expected,prefix:expectedPrefix,environment:expectedEnvironment,path:confirmationPath} = pending;
        return await withTraceSession(async check=>{
          const {failure,prefix,environment} = await check(trace,target,undefined,row);
          if (!failure || JSON.stringify(failure) !== JSON.stringify(expected) || prefix !== expectedPrefix || environment !== expectedEnvironment) {
            return {verdict:"inconclusive",basis:"none",reason:"The counterexample did not repeat in a fresh SUT session"};
          }
          return confirmedFailure(trace,target,starting,failure,prefix,confirmationPath,environment);
        });
      } catch (error) {
        if (error instanceof SutSessionError) return sessionFault(error);
        if (error instanceof InvalidEvidence) return {verdict:"invalid",basis:"none",reason:error.message};
        if (error instanceof ModelUnavailable) return {verdict:"inconclusive",basis:"none",reason:error.message};
        if (error instanceof InvalidTraceObservation || error instanceof EnvironmentTapeError) {
          return {verdict:"invalid",basis:"none",reason:error.message,...unavailableCoverage(request,error.message)};
        }
        if (error instanceof OracleError) {
          guidance.open = error.message;
          return {verdict:"inconclusive",basis:"none",reason:error.message,...(measured ? {detail:report()} : {})};
        }
        throw error;
      }
    }
  }
  if (modelCase) return [{selection:caseSelection,verifier:verifier(caseSelection)}];
  const path = sampling.path;
  const selected = path?.startsWith("pbt:") ? [propertySelection] : complete || path !== undefined ? [traceSelection] : [traceSelection,propertySelection];
  return selected.map((selection)=>({selection,verifier:verifier(selection,path)})).filter(({selection})=>
    !savedCoverage || savedCoverage.check.endsWith(','+JSON.stringify(selection.key)+']'));
}

