import { observeState } from "@archeonis/unvibe-sut-api";
import { samplingRuntime, samplingVerifier } from "../bindings/fast-check-runtime.ts";
import { CollectionPoint, compileDeclaration, encodePoint, findDeclaration, formRefinement, pointKey, RecordPoint, setPoint,
  unit, variantPoint, type AstRefinement, type Point, type ResolvedModel, VariantPoint } from "@archeonis/unvibe-language";
import { decode, encode } from "../bindings/host-points.ts";
import { withSelectedExecutable } from "../bindings/selected-executable.ts";
import { OracleError } from "../specification/point-oracle.ts";
import type { DeclarationValue, TraceManifest } from "./concrete-manifest.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";
import type { Verifier, VerifierRequest, VerifierResult } from "./verifier-kernel.ts";
import { behaviorCanEmit, behaviorCommands, behaviorSuccessors, passiveReachable, resolveBehavior } from "./concrete-behavior.ts";

export type TraceSampling = Readonly<{ seed: number; path?: string }>;
/** Configured by a trusted embedding host. Project manifests cannot designate a coverage authority. */
export type TraceCoverageAuthority = Readonly<{
  id: string;
  digest: string;
  justifyDeterminism(binding: Readonly<{ claim: string; modelDigest:string; sourceDigests: Readonly<Record<string,string>>;
    carrier: string; scope: string; symbol: string; artifact: string; manifestDigest: string }>): string | undefined;
}>;
type TraceAuthorization = Readonly<{ authority: TraceCoverageAuthority; sourceDigests: Readonly<Record<string,string>>; manifestDigest: string }>;

export function resolveConcreteValue(model: ResolvedModel, file: string, value: object) {
  if (!("declaration" in value)) return decode(value,true);
  if (typeof value.declaration !== "string") throw new TypeError("Expected a qualified declaration reference");
  const target = findDeclaration(model.specification,value.declaration,file);
  const compiled = compileDeclaration(model.specification,target.id);
  if (compiled.kind !== "formed" || compiled.parameters.length || compiled.annotationKind !== "point") {
    throw new TypeError(`Expected a parameterless point declaration for ${value.declaration}`);
  }
  const point = compiled.verifyAnnotation([]);
  if (point.kind !== "contract" || !point.satisfied || point.observation === undefined) {
    throw new TypeError(`Cannot resolve admitted point ${value.declaration}`);
  }
  return point.observation;
}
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
  artifact: string;
  carrier: DeclarationValue;
  scope: DeclarationValue;
}>;

export function concreteTraceVerifier(model: ResolvedModel, refinement: AstRefinement, data: TraceManifest | DirectTraceBinding,
  sampling: TraceSampling = {seed:41}, authorization?: TraceAuthorization, requireCoverage = false) {
  const legacy = "sut" in data ? data.sut : undefined;
  const carrier = resolveConcreteValue(model,refinement.span.file,data.carrier);
  const scope = resolveConcreteValue(model,refinement.span.file,data.scope);
  if (!(carrier instanceof RecordPoint) || !(scope instanceof RecordPoint) || scope.fields.kind !== "traces" ||
      typeof scope.fields.maxSteps !== "bigint" || scope.fields.maxSteps < 0n) throw new TypeError("Invalid trace carrier or scope");
  const maximum = scope.fields.maxSteps;
  const carrierPoint = encodePoint(carrier), scopePoint = encodePoint(scope);
  const observations = legacy?.poll ? ["commands","state","passive-events"] : ["commands","state"];
  if (scope.fields.evaluationCarrier !== undefined && refinement.mode !== "behavior") {
    throw new TypeError("An evaluation carrier requires a behavior model");
  }
  const evaluationScope = scope.fields.evaluationCarrier === undefined ? undefined
    : {carrier:setPoint(items(scope.fields.evaluationCarrier,"evaluationCarrier")),provenance:"concrete trace manifest"};
  const formed = formRefinement(model.specification,refinement,evaluationScope);
  if (formed.kind !== "formed") throw new TypeError(`Invalid refinement ${refinement.id}: ${formed.reason}`);
  if (formed.mode !== "traces" && formed.mode !== "behavior") throw new TypeError("Expected a trace or behavior refinement");
  const {gluing} = formed;
  const step = formed.mode === "traces" ? formed.step : undefined;
  const projection = formed.mode === "behavior" ? resolveBehavior(model,formed.claim,evaluationScope) : undefined;
  if (projection?.kind === "open") {
    const selection = {...selectRefinementVerifier({kind:"open",reason:projection.reason}),scope:scopePoint,observations};
    const verifier: Verifier = {
      descriptor:{id:"unvibe-concrete-open",version:"1",inputs:legacy?.inputs ?? [],
        capabilities:[{target:"executable",bases:[selection.basis]}],
        settings:{reason:selection.reason,carrier:carrierPoint,scope:scopePoint,observations}},
      async verify() { return {verdict:"inconclusive",basis:"none",reason:selection.reason}; },
    };
    return [{selection,verifier}];
  }
  const behavior = projection?.kind === "model" ? projection : undefined;
  const passive = behavior && behaviorCanEmit(behavior);
  const pollMethod = legacy ? legacy.poll?.method : passive ? "poll" : undefined;
  if (!legacy && pollMethod) observations.push("passive-events");
  if (behavior && Object.keys(carrier.fields).some((field)=>field !== "concreteStates")) {
    throw new TypeError("Behavior defines its abstract states and commands in the model");
  }
  const abstractStates = new Set((behavior?.nodes ?? items(carrier.fields.abstractStates,"abstractStates")).map(pointKey));
  const concreteStates = new Set(items(carrier.fields.concreteStates,"concreteStates").map(pointKey));
  const bindings = new Map<string,string>();
  for (const [name,binding] of Object.entries(legacy?.commands ?? {})) {
    if (!binding.label) continue;
    if (!behavior) throw new TypeError("A command label declaration requires a behavior model");
    const key = pointKey(resolveConcreteValue(model,refinement.span.file,binding.label));
    if (bindings.has(key)) throw new TypeError("Duplicate concrete binding for a behavior input label");
    bindings.set(key,name);
  }
  const offered = behavior && behaviorCommands(behavior,bindings);
  const commands = offered ? offered.commands : items(carrier.fields.commands,"commands").map((command)=>{
    if (!legacy && command instanceof VariantPoint) return command;
    if (!legacy || !(command instanceof RecordPoint) || typeof command.fields.tag !== "string" ||
        !Object.hasOwn(legacy.commands,command.fields.tag)) throw new TypeError("A carrier command needs a SUT command binding");
    const payload = Object.hasOwn(command.fields,"payload") ? command.fields.payload : unit;
    if (legacy.commands[command.fields.tag].args === "none" && payload !== unit) {
      throw new TypeError("A payload-carrying command cannot use an argumentless binding");
    }
    return variantPoint(command.fields.tag,payload);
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
  const authority = authorization?.authority;
  if (authority && (!authority.id.trim() || !authority.digest.trim())) throw new TypeError("Expected a pinned coverage authority");
  const justification = authorization && authority?.justifyDeterminism({claim:refinement.id,carrier:carrierPoint,scope:scopePoint,
    modelDigest:model.digest,sourceDigests:Object.freeze(authorization.sourceDigests),symbol:"sut" in data ? data.sut.symbol : "default",artifact:"sut" in data ? data.sut.artifact : data.artifact,
    manifestDigest:authorization.manifestDigest});
  let prefixes = 1n, width = 1n;
  for (let depth = 1n; depth <= maximum && depth <= 128n && prefixes <= 10_000n; depth++) {
    width *= BigInt(commands.length);
    prefixes += width;
  }
  const canEnumerate = maximum <= 128n && prefixes <= 10_000n;
  const complete = !behavior && !legacy?.poll && canEnumerate && !!justification?.trim() && sampling.path === undefined;
  if (requireCoverage && !complete) {
    const reason = behavior || legacy?.poll
      ? "Exhaustive verification currently requires an explicit deterministic Step binding without passive events"
      : !canEnumerate ? "The selected trace scope exceeds the exhaustive trace budget"
        : "The coverage authority did not attest the complete pinned trace binding";
    const selection = {...selectRefinementVerifier({kind:"open",reason}),scope:scopePoint,observations};
    const verifier: Verifier = {
      descriptor:{id:"unvibe-concrete-exhaustive-open",version:"1",inputs:legacy?.inputs ?? [],
        capabilities:[{target:"executable",bases:[selection.basis]}],
        settings:{reason,scope:scopePoint,authority:authority?.digest ?? null}},
      async verify() { return {verdict:"inconclusive",basis:"none",reason}; },
    };
    return [{selection,verifier}];
  }
  const traceSelection = {...selectRefinementVerifier({kind:"traces",completeOutcomes:complete}),scope:scopePoint,observations};
  const propertySelection = {...selectRefinementVerifier({kind:"traces",targeted:true}),scope:scopePoint,observations};
  const {seed} = sampling;
  function verifier(selection: typeof traceSelection, replay?: string): Verifier {
    const strategy = selection.key;
    const path = strategy === "pbt" ? replay?.slice("pbt:".length) : replay;
    const descriptor: Verifier["descriptor"] = {id:`unvibe-concrete-${strategy}`,version:"4",inputs:legacy?.inputs ?? [],
      capabilities:[{target:"executable",bases:[selection.basis]}],
      settings:{strategy,reason:selection.reason,carrier:carrierPoint,scope:scopePoint,seed,path:replay ?? null,
        ...(complete && authority ? {authority:{id:authority.id,digest:authority.digest,justification:justification!}} : {})}};
    const family = strategy === "pbt" ? "pbt" : "mbt";
    return complete ? { descriptor, verify } : samplingVerifier({ descriptor, verify }, family);

    async function verify(request: VerifierRequest): Promise<VerifierResult> {
      if (path?.startsWith("custom:")) return {verdict:"inconclusive",basis:"none",reason:"The replay path belongs to a property generator"};
      if (passive && !pollMethod) {
        return {verdict:"inconclusive",basis:"none",reason:"The concrete binding cannot observe passive visible events"};
      }
      if (legacy && commands.some((command)=>!Object.hasOwn(legacy.commands,command.tag) ||
          legacy.commands[command.tag].args === "none" && command.payload !== unit)) {
        return {verdict:"inconclusive",basis:"none",reason:"The concrete binding cannot invoke every modeled input"};
      }
      if (maximum > 128n) return {verdict:"inconclusive",basis:"none",reason:"The trace scope exceeds the MBT step budget"};
      if (complete && (!request.sourceDigests || Object.keys(request.sourceDigests).length !== Object.keys(authorization!.sourceDigests).length ||
          Object.entries(authorization!.sourceDigests).some(([file,digest])=>request.sourceDigests?.[file] !== digest))) {
        request.reportInputDrift?.();
        return {verdict:"inconclusive",basis:"none",reason:"The trace coverage authority considered different source bytes"};
      }
      try {
        return await withSelectedExecutable(request,async (factory):Promise<VerifierResult> => {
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
          async function check(trace: readonly VariantPoint[], target?: Target) {
            const instance = await create();
            attempts++;
            const snapshot = method(instance,legacy?.readState.method ?? observeState);
            let poll: ReturnType<typeof method> | undefined;
            if (behavior && pollMethod) {
              try { poll = method(instance,pollMethod); }
              catch (error) { throw new OracleError("The concrete binding cannot observe passive visible events",{cause:error}); }
            }
            let events = 0;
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
              }
              const observed = observation(await snapshot());
              const results = states.map((state)=>({state,failed:glued(state,observed,index)}));
              const compatible = [...new Map(results.filter(({failed})=>!failed).map(({state})=>[pointKey(state),state])).values()];
              if (compatible.length) return {states:compatible};
              const failure = results.find(({failed})=>failed !== "invalid")?.failed;
              if (!failure || failure === "invalid") throw new InvalidTraceObservation("Observed state does not belong to any compatible gluing domain");
              return {states:compatible,failure};
            }
            const start = await observe(initial,-1);
            if (start.failure) return {failure:start.failure};
            let states = start.states;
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
              const binding = legacy?.commands[command.tag];
              const output = observation(await (binding
                ? method(instance,binding.method)(...(binding.args === "none" ? [] : [payload]))
                : method(instance,"step")({tag:command.tag,payload,
                  ...(offered ? {label:encode(offered.labels.get(command.tag)!,false)} : {})})));
              const compatible = expected.filter((item)=>pointKey(output) === pointKey(item.output));
              if (!compatible.length) return {failure:different("output",index,expected[0].output,output)};
              const next = await observe(compatible.map((item)=>item.next),index);
              if (next.failure) return {failure:{...next.failure,actualOutput:encodePoint(output)}};
              states = next.states;
            }
            return {targeted};
          }
          const cap = Number(maximum);
          if (complete) {
            const visited = new Set<string>(), extended = new Set<string>();
            const pending: number[][] = [[]];
            for (const word of pending) {
              const trace = word.map((index)=>commands[index]);
              const {failure,omitted} = await check(trace);
              if (failure) return {verdict:"refuted",basis:"exhaustive",detail:{strategy:selection.key,scope:scopePoint,trace:trace.map(encodePoint),...failure}};
              if (omitted) continue;
              visited.add(word.join(","));
              if (word.length) extended.add(word.slice(0,-1).join(","));
              if (word.length < cap) commands.forEach((_,index)=>pending.push([...word,index]));
            }
            return {verdict:"passed",basis:"exhaustive",
              detail:{strategy:selection.key,scope:scopePoint,traces:visited.size-extended.size,prefixes:visited.size,attempts}};
          }
          const fc = await samplingRuntime(request.projectRoot, family, request.confirmInputs);
          const targets = strategy === "pbt"
            ? traceTargets(behavior ? passiveReachable(behavior,initial) : initial,commands,cap,(states,command)=>{
              const next = successors(states,command);
              return behavior ? passiveReachable(behavior,next.map(({next})=>next)).map((next)=>({next})) : next;
            }) : undefined;
          if (targets && !targets.cases.length) {
            return {verdict:"inconclusive",basis:"none",reason:"No reachable state-command pair within the selected scope",
              detail:{strategy,targets:0,planningLimited:targets.limited}};
          }
          const arbitrary = targets ? fc.integer({min:0,max:targets.cases.length-1}).map((index)=>[index])
            : !commands.length ? fc.constant([] as number[])
            : fc.array(fc.integer({min:0,max:commands.length-1}),{maxLength:cap});
          const examples = targets
            ? targets.cases.slice(0,targets.cases.length <= 100 ? 100 : 32).map((_,index)=>[index])
            : [[], ...(cap > 0 ? commands.map((_,index)=>[index]) : []), ...(cap > 1 && commands.length > 1 ? [[0,1]] : [])];
          const traceFor = (indices: readonly number[]) => (targets?.cases[indices[0]]?.indices ?? indices).map((index)=>commands[index]);
          const confirmed = new Set<number>(), ambiguous = new Set<number>();
          const property = fc.asyncProperty(arbitrary,async (indices)=>{
            const {failure,targeted} = await check(traceFor(indices),targets?.cases[indices[0]]);
            if (failure) throw new TraceMismatch(failure);
            if (targeted === "confirmed") confirmed.add(indices[0]);
            if (targeted === "ambiguous") ambiguous.add(indices[0]);
          });
          const sample = await fc.check(property,{seed,path,numRuns:path === undefined ? 100 : 1,
            endOnFailure:path !== undefined,examples:examples.map((indices):[number[]]=>[indices])});
          if (!sample.failed) {
            if (path !== undefined) return {verdict:"inconclusive",basis:"none",reason:"Replay did not reproduce a trace violation"};
            return {verdict:"inconclusive",basis:"empirical",reason:"No counterexample in the observed sample",detail:{strategy,seed,scope:scopePoint,attempts,
              ...(targets ? {targets:targets.cases.length,confirmed:confirmed.size,ambiguous:[...ambiguous].filter((id)=>!confirmed.has(id)).length,
                planningLimited:targets.limited} : {})}};
          }
          if (!(sample.errorInstance instanceof TraceMismatch)) throw sample.errorInstance;
          const [indices] = sample.counterexample ?? [];
          if (!indices || sample.counterexamplePath === null) return {verdict:"inconclusive",basis:"none",reason:"Sampling did not supply a reproducible trace"};
          const trace = traceFor(indices);
          const target = targets?.cases[indices[0]];
          const {failure} = await check(trace,target);
          if (JSON.stringify(failure) !== JSON.stringify(sample.errorInstance.evidence)) {
            return {verdict:"inconclusive",basis:"none",reason:"The counterexample did not repeat on a fresh instance"};
          }
          return {verdict:"refuted",basis:"empirical",detail:{strategy,scope:scopePoint,seed,
            path:target ? `pbt:${sample.counterexamplePath}` : sample.counterexamplePath,replayed:true,
            trace:trace.map(encodePoint),...(target ? {target:{abstractState:encodePoint(target.state),index:trace.length-1}} : {}),...failure}};
        },legacy?.inputs ?? []);
      } catch (error) {
        if (error instanceof InvalidTraceObservation) return {verdict:"invalid",basis:"none",reason:error.message};
        if (error instanceof OracleError) return {verdict:"inconclusive",basis:"none",reason:error.message};
        throw error;
      }
    }
  }
  const path = sampling.path;
  const selected = path?.startsWith("pbt:") ? [propertySelection] : complete || path !== undefined ? [traceSelection] : [traceSelection,propertySelection];
  return selected.map((selection)=>({selection,verifier:verifier(selection,path)}));
}

