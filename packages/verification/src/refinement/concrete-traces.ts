import { CollectionPoint, compileDeclaration, encodePoint, findDeclaration, formRefinement, pointKey, RecordPoint,
  unit, variantPoint, type AstRefinement, type Point, type ResolvedModel, type VariantPoint } from "@archeonis/unvibe-language";
import { decode, encode } from "../bindings/host-points.ts";
import { withSelectedExecutable } from "../bindings/selected-executable.ts";
import { OracleError } from "../specification/point-oracle.ts";
import type { TraceManifest } from "./concrete-manifest.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";
import type { Verifier, VerifierResult } from "./verifier-kernel.ts";

export type TraceSampling = Readonly<{ seed: number; path?: string }>;
/** Configured by a trusted embedding host. Project manifests cannot designate a coverage authority. */
export type TraceCoverageAuthority = Readonly<{
  id: string;
  digest: string;
  justifyDeterminism(binding: Readonly<{ claim: string; sourceDigests: Readonly<Record<string,string>>;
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
function method(receiver: unknown, name: string) {
  if (receiver === null || typeof receiver !== "object") throw new OracleError("The SUT did not create an object");
  const entry = Reflect.get(receiver,name);
  if (typeof entry !== "function") throw new OracleError(`The SUT does not have method ${name}`);
  return (...args: unknown[]) => Reflect.apply(entry,receiver,args) as unknown;
}
type Failure = Readonly<{ failure: "gluing" | "output"; index: number; expected: string; observed: string; actualOutput?: string }>;
class TraceMismatch extends Error {
  constructor(readonly evidence: Failure) { super("Observed trace violates the refinement"); }
}
class InvalidTraceObservation extends Error {}
const different = (failure: Failure["failure"], index: number, expected: Point, observed: Point): Failure =>
  ({failure,index,expected:encodePoint(expected),observed:encodePoint(observed)});

export function concreteTraceVerifier(model: ResolvedModel, refinement: AstRefinement, data: TraceManifest,
  sampling: TraceSampling = {seed:41}, authorization?: TraceAuthorization) {
  const formed = formRefinement(model.specification,refinement);
  if (formed.kind !== "formed") throw new TypeError(`Invalid refinement ${refinement.id}: ${formed.reason}`);
  if (formed.mode !== "traces") throw new TypeError("Expected a trace refinement");
  const { initial: abstractInitial, step, gluing } = formed;
  const carrier = resolveConcreteValue(model,refinement.span.file,data.carrier);
  const scope = resolveConcreteValue(model,refinement.span.file,data.scope);
  if (!(carrier instanceof RecordPoint) || !(scope instanceof RecordPoint) || scope.fields.kind !== "traces" ||
      typeof scope.fields.maxSteps !== "bigint" || scope.fields.maxSteps < 0n) throw new TypeError("Invalid trace carrier or scope");
  const maximum = scope.fields.maxSteps;
  const abstractStates = new Set(items(carrier.fields.abstractStates,"abstractStates").map(pointKey));
  const concreteStates = new Set(items(carrier.fields.concreteStates,"concreteStates").map(pointKey));
  const commands = items(carrier.fields.commands,"commands").map((command)=>{
    if (!(command instanceof RecordPoint) || typeof command.fields.tag !== "string" ||
        !Object.hasOwn(data.sut.commands,command.fields.tag)) throw new TypeError("A carrier command needs a SUT command binding");
    const payload = Object.hasOwn(command.fields,"payload") ? command.fields.payload : unit;
    if (data.sut.commands[command.fields.tag].args === "none" && payload !== unit) {
      throw new TypeError("A payload-carrying command cannot use an argumentless binding");
    }
    return variantPoint(command.fields.tag,payload);
  });
  const distinct = new Set(commands.map(pointKey));
  if (distinct.size !== commands.length) throw new TypeError("Duplicate carrier command");
  const point = (descriptor: typeof abstractInitial, args: readonly Point[]): Point => {
    const result = descriptor.verifyAnnotation(args);
    if (result.kind !== "contract" || !result.satisfied || result.observation === undefined) {
      throw new OracleError("An abstract operation could not supply an admitted point");
    }
    return result.observation;
  };
  const initial = point(abstractInitial,[]);
  if (!abstractStates.has(pointKey(initial))) throw new TypeError("Carrier omits the abstract initial state");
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
    return states.flatMap((state)=>{
      const admission = step.admits([state,command]);
      if (admission.kind !== "admission") throw new OracleError(admission.reason);
      if (!admission.admitted) return [];
      const result = point(step,[state,command]);
      const entries = result instanceof CollectionPoint && result.sort === "Set" ? result.items : [result];
      return entries.map((entry)=>{
        if (!(entry instanceof RecordPoint) || entry.fields.next === undefined || entry.fields.output === undefined) {
          throw new OracleError("The abstract step must return next and output points");
        }
        if (!abstractStates.has(pointKey(entry.fields.next))) throw new OracleError("Abstract trace leaves the selected carrier");
        return { next:entry.fields.next, output:entry.fields.output };
      });
    });
  }
  const carrierPoint = encodePoint(carrier), scopePoint = encodePoint(scope);
  const authority = authorization?.authority;
  if (authority && (!authority.id.trim() || !authority.digest.trim())) throw new TypeError("Expected a pinned coverage authority");
  const justification = authorization && authority?.justifyDeterminism({claim:refinement.id,carrier:carrierPoint,scope:scopePoint,
    sourceDigests:Object.freeze(authorization.sourceDigests),symbol:data.sut.symbol,artifact:data.sut.artifact,
    manifestDigest:authorization.manifestDigest});
  const canEnumerate = maximum <= 128n && BigInt(commands.length) ** maximum <= 10_000n;
  const complete = canEnumerate && !!justification?.trim() && sampling.path === undefined;
  const selection = selectRefinementVerifier({kind:"traces",completeOutcomes:complete});
  const {seed,path} = sampling;
  const verifier: Verifier = { descriptor:{id:`unvibe-concrete-${selection.key}`,version:"2",inputs:data.sut.inputs ?? [],
      capabilities:[{target:"executable",bases:[selection.basis]}],
      settings:{strategy:selection.key,reason:selection.reason,carrier:carrierPoint,scope:scopePoint,seed,path:path ?? null,
        ...(complete && authority ? {authority:{id:authority.id,digest:authority.digest,justification:justification!}} : {})}},
    async verify(request): Promise<VerifierResult> {
      if (path?.startsWith("custom:")) return {verdict:"inconclusive",basis:"none",reason:"The replay path belongs to a property generator"};
      if (maximum > 128n) return {verdict:"inconclusive",basis:"none",reason:"The trace scope exceeds the MBT step budget"};
      if (complete && Object.entries(authorization!.sourceDigests).some(([file,digest])=>request.sourceDigests?.[file] !== digest)) {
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
          async function check(trace: readonly VariantPoint[]) {
            const instance = await create();
            attempts++;
            const snapshot = method(instance,data.sut.readState.method);
            const first = glued(initial,observation(await snapshot()),-1);
            if (first === "invalid") throw new InvalidTraceObservation("Observed initial state does not belong to the gluing domain");
            if (first) return {failure:first};
            let states = [initial];
            for (const [index, command] of trace.entries()) {
              const expected = successors(states,command);
              if (!expected.length) return {omitted:true};
              const binding = data.sut.commands[command.tag];
              const invoke = method(instance,binding.method);
              const output = observation(await (binding.args === "none" ? invoke() : invoke(encode(command.payload,false))));
              const compatible = expected.filter((item)=>pointKey(output) === pointKey(item.output));
              if (!compatible.length) return {failure:different("output",index,expected[0].output,output)};
              const observed = observation(await snapshot());
              const results = compatible.map(({next})=>({next,failed:glued(next,observed,index)}));
              states = [...new Map(results.filter(({failed})=>!failed).map(({next})=>[pointKey(next),next])).values()];
              if (!states.length) {
                const failed = results.find(({failed})=>failed !== "invalid")?.failed;
                if (!failed || failed === "invalid") throw new InvalidTraceObservation("Observed state does not belong to any compatible gluing domain");
                return {failure:{...failed,actualOutput:encodePoint(output)}};
              }
            }
            return {};
          }
          const cap = Number(maximum);
          if (complete) {
            const prefixes = new Set<string>();
            let traces = 0;
            const range = commands.map((_,index)=>index);
            function* words(prefix: number[]): Generator<number[]> {
              if (prefix.length === cap) yield prefix;
              else for (const index of range) yield* words([...prefix,index]);
            }
            for (const word of words([])) {
              const trace = word.map((index)=>commands[index]);
              const {failure,omitted} = await check(trace);
              if (failure) return {verdict:"refuted",basis:"exhaustive",detail:{strategy:selection.key,scope:scopePoint,trace:trace.map(encodePoint),...failure}};
              if (omitted) return {verdict:"inconclusive",basis:"none",reason:"The selected scope includes a trace without a required abstract outcome"};
              traces++;
              for (let length=0; length<=word.length; length++) prefixes.add(word.slice(0,length).join(","));
            }
            return {verdict:"passed",basis:"exhaustive",detail:{strategy:selection.key,scope:scopePoint,traces,prefixes:prefixes.size,attempts}};
          }
          const {fastCheck:fc} = await import("../bindings/fast-check-runtime.ts");
          const arbitrary = fc.array(fc.integer({min:0,max:commands.length-1}),{maxLength:cap});
          const examples = [[], ...(cap > 0 ? commands.map((_,index)=>[index]) : []), ...(cap > 1 && commands.length > 1 ? [[0,1]] : [])];
          const traceFor = (indices: readonly number[]) => indices.map((index)=>commands[index]);
          const property = fc.asyncProperty(arbitrary,async (indices)=>{
            const {failure} = await check(traceFor(indices));
            if (failure) throw new TraceMismatch(failure);
          });
          const sample = await fc.check(property,{seed,path,numRuns:path === undefined ? 100 : 1,
            endOnFailure:path !== undefined,examples:examples.map((indices):[number[]]=>[indices])});
          if (!sample.failed) {
            if (path !== undefined) return {verdict:"inconclusive",basis:"none",reason:"Replay did not reproduce a trace violation"};
            return {verdict:"inconclusive",basis:"empirical",reason:"No counterexample in the observed sample",detail:{strategy:"mbt",seed,scope:scopePoint,attempts}};
          }
          if (!(sample.errorInstance instanceof TraceMismatch)) throw sample.errorInstance;
          const [indices] = sample.counterexample ?? [];
          if (!indices || sample.counterexamplePath === null) return {verdict:"inconclusive",basis:"none",reason:"MBT did not supply a reproducible trace"};
          const trace = traceFor(indices);
          const {failure} = await check(trace);
          if (JSON.stringify(failure) !== JSON.stringify(sample.errorInstance.evidence)) {
            return {verdict:"inconclusive",basis:"none",reason:"The counterexample did not repeat on a fresh instance"};
          }
          return {verdict:"refuted",basis:"empirical",detail:{strategy:"mbt",scope:scopePoint,seed,path:sample.counterexamplePath,replayed:true,
            trace:trace.map(encodePoint),...failure}};
        },data.sut.inputs ?? []);
      } catch (error) {
        if (error instanceof InvalidTraceObservation) return {verdict:"invalid",basis:"none",reason:error.message};
        if (error instanceof OracleError) return {verdict:"inconclusive",basis:"none",reason:error.message};
        throw error;
      }
    },
  };
  return {selection,verifier};
}

