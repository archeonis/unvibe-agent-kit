import { observeState } from "@archeonis/unvibe-sut-api";
import { samplingRuntime, samplingVerifier } from "../bindings/fast-check-runtime.ts";
import { CollectionPoint, decodePoint, encodePoint, findDeclaration, formRefinement, pointKey, RecordPoint, setPoint,
  unit, variantPoint, type AstRefinement, type Point, type ResolvedModel, VariantPoint } from "@archeonis/unvibe-language";
import { decode, encode } from "../bindings/host-points.ts";
import { sessionFault, SutSessionError, withExecutableSession } from "../bindings/sut-session.ts";
import type { SutConfiguration } from "./sut-configurations.ts";
import { OracleError } from "../specification/point-oracle.ts";
import { resolveLinkedPoint, type DeclarationValue } from "./linked-point.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";
import { snapshotEvidenceData, type EvidenceValue, type Verifier, type VerifierRequest, type VerifierResult } from "./verifier-kernel.ts";
import { behaviorCanEmit, behaviorCommands, behaviorSuccessors, passiveReachable, resolveBehavior } from "./concrete-behavior.ts";
import { readModelCase, type ModelPathCase } from "./model-case.ts";
import { coverageBudget, coveragePredicate, coverageRun, coverageSearch, currentCoverageReplay, traceEvent, traceObservation, type CoverageReplay } from "./sampling-coverage.ts";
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
class TraceMismatch extends Error {
  constructor(readonly evidence: Failure) { super("Observed trace violates the refinement"); }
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
  const concretePoints = items(carrier.fields.concreteStates,"concreteStates");
  const carrierPoint = encodePoint(carrier), scopePoint = encodePoint(scope);
  const observations = ["commands","state"];
  if (scope.fields.evaluationCarrier !== undefined && refinement.mode !== "behavior") {
    throw new TypeError("An evaluation carrier requires a behavior model");
  }
  const evaluationScope = scope.fields.evaluationCarrier === undefined ? undefined
    : {carrier:setPoint(items(scope.fields.evaluationCarrier,"evaluationCarrier")),provenance:"linked trace scope"};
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
  const formed = formRefinement(model.specification,refinement,evaluationScope);
  if (formed.kind !== "formed") throw new TypeError(`Invalid refinement ${refinement.id}: ${formed.reason}`);
  if (formed.mode !== "traces" && formed.mode !== "behavior") throw new TypeError("Expected a trace or behavior refinement");
  const {gluing} = formed;
  const step = formed.mode === "traces" ? formed.step : undefined;
  const projection = formed.mode === "behavior" ? resolveBehavior(model,formed.claim,evaluationScope) : undefined;
  if (projection?.kind === "open") {
    const selection = {...selectRefinementVerifier({kind:"open",reason:projection.reason}),scope:scopePoint,observations};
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
  if (requireCoverage && !complete) {
    const reason = data.sut ? "Exhaustive verification requires a direct deterministic Step binding" : behavior
      ? "Exhaustive verification currently requires an explicit deterministic Step binding without passive events"
      : !canEnumerate ? "The selected trace scope exceeds the exhaustive trace budget"
        : "The coverage authority did not attest the complete pinned trace binding";
    const selection = {...selectRefinementVerifier({kind:"open",reason}),scope:scopePoint,observations};
    const verifier: Verifier = {
      descriptor:{id:"unvibe-concrete-exhaustive-open",version:"1",inputs:[],
        capabilities:[{target:"executable",bases:[selection.basis]}],
        settings:{reason,scope:scopePoint,authority:authority?.digest ?? null}},
      async verify(request) { return {verdict:"inconclusive",basis:"none",reason,...unavailableCoverage(request,reason)}; },
    };
    return [{selection,verifier}];
  }
  const traceSelection = {...selectRefinementVerifier({kind:"traces",completeOutcomes:complete}),scope:scopePoint,observations};
  const caseSelection = {...selectRefinementVerifier({kind:"examples"}),reason:"A rechecked model path supplies the input sequence",scope:scopePoint,observations};
  const propertySelection = {...selectRefinementVerifier({kind:"traces",targeted:true}),scope:scopePoint,observations};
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
      const measured = predicate && coverageName ? coverageRun(predicate,coverageName,request) : undefined;
      let guidance: {searched?:number;targeted?:number;searchLimited?:boolean;impossible?:boolean;open?:string;replayed?:boolean} = {};
      const report = (): Record<string,EvidenceValue> => measured ? {samplingCoverage:measured.report({...guidance,replayable:!complete})} : {};
      if (savedCoverage && !currentCoverageReplay(request,savedCoverage)) {
        return {verdict:"invalid",basis:"none",reason:"Saved coverage is stale or belongs to another check"};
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
        return await withExecutableSession(request,data.sut,async (factory,reset):Promise<VerifierResult> => {
          if (!factory) return {verdict:"inconclusive",basis:"none",reason:"Selected SUT is not callable"};
          const create = factory as () => unknown;
          let attempts = 0;
          function observation(value: unknown) {
            try { return decode(value,false); }
            catch (error) {
              if (error instanceof OracleError) throw new InvalidTraceObservation(error.message,{cause:error});
              throw error;
            }
          }
          async function check(trace: readonly VariantPoint[], target?: Target, path?: ReturnType<typeof readModelCase>) {
            request.signal?.throwIfAborted();
            const instance = reset ? await reset({kind:"trace",initialStates:initial.map(state=>encode(state,false))}) : await create();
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
            const start = await observe(initial,-1).catch((error:unknown)=>{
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
            if (!follows(states,0)) return {omitted:true};
            let targeted: "confirmed" | "ambiguous" | undefined;
            for (const [index, command] of trace.entries()) {
              if (target && index === trace.length-1) {
                const targetKey = pointKey(target.state);
                if (!states.some((state)=>pointKey(state) === targetKey)) return {omitted:true};
                targeted = states.length === 1 ? "confirmed" : "ambiguous";
              }
              const expected = successors(states,command);
              if (!expected.length) return {omitted:true};
              const payload = encode(command.payload,false);
              const output = observation(await method(instance,"step")({tag:command.tag,payload,
                ...(offered ? {label:encode(offered.labels.get(command.tag)!,false)} : {})}));
              const compatible = expected.filter((item)=>pointKey(output) === pointKey(item.output));
              if (!compatible.length) return {failure:different("output",index,expected[0].output,output)};
              if (measured) eventLog.push(traceEvent("command",outputLabel(command),command.payload,output));
              const next = await observe(compatible.map((item)=>item.next),index);
              if (next.failure) return {failure:{...next.failure,actualOutput:encodePoint(output)}};
              states = next.states;
              if (!follows(states,index+1) || path && encodePoint(output) !== path.events[index].output) return {omitted:true};
            }
            return {targeted,observation:measured && traceObservation(snapshots,eventLog)};
          }
          const cap = Number(maximum);
          if (savedCoverage && measured) {
            const admitted = new Map(commands.map(command=>[encodePoint(command),command]));
            if (savedCoverage.cases.some(({input})=>input.length > cap || input.some(wire=>!admitted.has(wire)))) {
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
            for (const row of savedCoverage.cases) {
              const trace = row.input.map(wire=>admitted.get(wire)!);
              const gate = row.target === undefined ? undefined : gates.get(row.target)!;
              const result = await check(trace,gate === undefined ? undefined : {state:gate,indices:[]});
              if (row.observation === null && result.omitted) {
                measured.omit(trace,gate);
                continue;
              }
              if (!result.observation || encodePoint(result.observation) !== row.observation) {
                guidance.open = "Saved coverage observation did not repeat";
                return {verdict:"inconclusive",basis:"empirical",reason:guidance.open,detail:report()};
              }
              measured.add(trace,result.observation,gate);
            }
            guidance.replayed = true;
            return {verdict:"inconclusive",basis:savedCoverage.cases.length ? "empirical" : "none",reason:"Rechecked the saved sample",detail:report()};
          }
          if (modelCase) {
            const {failure,omitted} = await check(derived,undefined,route);
            const detail = {strategy:"examples",scope:scopePoint,trace:derived.map(encodePoint),attempts};
            if (omitted) return {verdict:"inconclusive",basis:"empirical",reason:"The concrete execution could not follow the selected input sequence",detail};
            if (failure) {
              const repeated = await check(derived,undefined,route);
              if (JSON.stringify(repeated.failure) !== JSON.stringify(failure)) {
                return {verdict:"inconclusive",basis:"none",reason:"The selected model case failure did not repeat",detail};
              }
              return {verdict:"refuted",basis:"empirical",detail:{...detail,attempts,replayed:true,...failure}};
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
              detail:{strategy:selection.key,scope:scopePoint,traces:visited.size-extended.size,prefixes:visited.size,attempts,
                ...(assessed ? {conformance:"passed",samplingCoverage:assessed} : {})}};
          }
          const fc = await samplingRuntime(request.projectRoot, family, request.confirmInputs);
          const targets = strategy === "pbt"
            ? traceTargets(behavior ? passiveReachable(behavior,initial) : initial,commands,cap,(states,command)=>{
              const next = successors(states,command);
              return behavior ? passiveReachable(behavior,next.map(({next})=>next)).map((next)=>({next})) : next;
            }) : undefined;
          if (targets && !targets.cases.length && !predicate) {
            return {verdict:"inconclusive",basis:"none",reason:"No reachable state-command pair within the selected scope",
              detail:{strategy,targets:0,planningLimited:targets.limited}};
          }
          let planned: readonly (readonly number[])[] = [];
          if (predicate) {
            try {
              const search = traceCoverageCandidates({initial,commands,maximum:cap,budget:searchBudget,snapshots:hypotheticalSnapshots,
                successors,label:outputLabel});
              const plan = coverageSearch(predicate,[],search.candidates,searchBudget,!search.limited);
              planned = plan.targets;
              guidance = {searched:search.searched+plan.searched,targeted:planned.length,searchLimited:search.limited||plan.limited,impossible:plan.impossible};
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
          const confirmed = new Set<number>(), ambiguous = new Set<number>();
          const property = fc.asyncProperty(arbitrary,async (indices)=>{
            const trace = traceFor(indices);
            const target = targetFor(indices);
            const {failure,targeted,observation,omitted} = await check(trace,target);
            if (observation) measured?.add(trace,observation,target?.state);
            if (omitted) measured?.omit(trace,target?.state);
            if (failure) throw new TraceMismatch(failure);
            if (targeted === "confirmed") confirmed.add(indices[0]);
            if (targeted === "ambiguous") ambiguous.add(indices[0]);
          });
          const sample = await fc.check(property,{seed,path,numRuns:path === undefined ? planned.length+Number(runs) : 1,
            endOnFailure:path !== undefined,examples:[...planned.map(word=>[-1,...word]),...examples].map((indices):[number[]]=>[indices])});
          if (!sample.failed) {
            if (path !== undefined) return {verdict:"inconclusive",basis:"none",reason:"Replay did not reproduce a trace violation"};
            return {verdict:"inconclusive",basis:"empirical",reason:"No counterexample in the observed sample",detail:{strategy,seed,scope:scopePoint,attempts,...report(),
              ...(targets ? {targets:targets.cases.length,confirmed:confirmed.size,ambiguous:[...ambiguous].filter((id)=>!confirmed.has(id)).length,
                planningLimited:targets.limited} : {})}};
          }
          if (!(sample.errorInstance instanceof TraceMismatch)) throw sample.errorInstance;
          const [indices] = sample.counterexample ?? [];
          if (!indices || sample.counterexamplePath === null) return {verdict:"inconclusive",basis:"none",reason:"Sampling did not supply a reproducible trace"};
          const trace = traceFor(indices);
          const target = targetFor(indices);
          const {failure} = await check(trace,target);
          if (JSON.stringify(failure) !== JSON.stringify(sample.errorInstance.evidence)) {
            return {verdict:"inconclusive",basis:"none",reason:"The counterexample did not repeat on a fresh instance"};
          }
          if (measured) guidance.open = "The sample contains a conformance violation";
          return {verdict:"refuted",basis:"empirical",detail:{strategy,scope:scopePoint,seed,
            path:strategy === "pbt" ? `pbt:${sample.counterexamplePath}` : sample.counterexamplePath,replayed:true,
            trace:trace.map(encodePoint),...(target ? {target:{abstractState:encodePoint(target.state),index:trace.length-1}} : {}),...failure,...report()}};
        },inputs);
      } catch (error) {
        if (error instanceof SutSessionError) return sessionFault(error);
        if (error instanceof InvalidEvidence) return {verdict:"invalid",basis:"none",reason:error.message};
        if (error instanceof ModelUnavailable) return {verdict:"inconclusive",basis:"none",reason:error.message};
        if (error instanceof InvalidTraceObservation) {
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

