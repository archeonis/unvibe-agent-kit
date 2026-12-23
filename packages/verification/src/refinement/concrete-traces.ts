import { CollectionPoint, compileDeclaration, encodePoint, findDeclaration, formRefinement, pointKey, RecordPoint,
  unit, variantPoint, type AstRefinement, type Point, type ResolvedModel, type VariantPoint } from "@archeonis/unvibe-language";
import { decode, encode } from "../bindings/host-points.ts";
import { withSelectedExecutable } from "../bindings/selected-executable.ts";
import { OracleError } from "../specification/point-oracle.ts";
import type { ConcreteManifest } from "./concrete-manifest.ts";
import type { Verifier, VerifierResult } from "./verifier-kernel.ts";

function resolveValue(model: ResolvedModel, file: string, value: ConcreteManifest["carrier"] | ConcreteManifest["scope"]) {
  if (!("declaration" in value)) return decode(value,true);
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
type Failure = Readonly<{ failure: "gluing" | "output" | "concrete-carrier"; index: number; expected: string; observed: string }>;
class TraceMismatch extends Error {}
const different = (failure: Failure["failure"], index: number, expected: Point, observed: Point): Failure =>
  ({failure,index,expected:encodePoint(expected),observed:encodePoint(observed)});

export function concreteTraceVerifier(model: ResolvedModel, refinement: AstRefinement, data: ConcreteManifest): Verifier {
  const formed = formRefinement(model.specification,refinement);
  if (formed.kind !== "formed") throw new TypeError(`Invalid refinement ${refinement.id}: ${formed.reason}`);
  const { initial: abstractInitial, step, gluing } = formed;
  const carrier = resolveValue(model,refinement.span.file,data.carrier);
  const scope = resolveValue(model,refinement.span.file,data.scope);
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
    if (admitted.kind !== "admission" || !admitted.admitted) throw new OracleError("Observed state does not belong to the gluing domain");
    if (!concreteStates.has(pointKey(observed))) return different("concrete-carrier",index,expected,observed);
    const result = gluing.truth([expected,observed]);
    if (result.kind !== "truth") throw new OracleError("The gluing relation is unavailable for observed state");
    if (!result.value) return different("gluing",index,expected,observed);
  }
  function expectedTrace(trace: readonly VariantPoint[]) {
    let state = initial;
    return trace.map((command)=>{
      const result = point(step,[state,command]);
      if (!(result instanceof RecordPoint) || result.fields.next === undefined || result.fields.output === undefined) {
        throw new OracleError("The abstract step must return next and output points");
      }
      state = result.fields.next;
      if (!abstractStates.has(pointKey(state))) throw new OracleError("Abstract trace leaves the selected carrier");
      return { next:state, output:result.fields.output };
    });
  }
  const seed = 41;
  return { descriptor:{id:"unvibe-concrete-mbt",version:"1",inputs:[],capabilities:[{target:"executable",bases:["empirical"]}],
      settings:{strategy:"mbt",reason:"The concrete binding supplies traces without complete outcome coverage",
        carrier:encodePoint(carrier),scope:encodePoint(scope),seed}},
    async verify(request): Promise<VerifierResult> {
      if (maximum > 128n) return {verdict:"inconclusive",basis:"none",reason:"The trace scope exceeds the MBT step budget"};
      const {fastCheck:fc} = await import("../bindings/fast-check-runtime.ts");
      try {
        return await withSelectedExecutable(request,async (factory):Promise<VerifierResult> => {
          if (!factory) return {verdict:"inconclusive",basis:"none",reason:"Selected SUT is not callable"};
          const create = factory as () => unknown;
          let attempts = 0;
          async function check(trace: readonly VariantPoint[]) {
            const expected = expectedTrace(trace);
            const instance = await create();
            attempts++;
            const snapshot = method(instance,data.sut.readState.method);
            const first = glued(initial,decode(await snapshot(),false),-1);
            if (first) return first;
            for (const [index, command] of trace.entries()) {
              const binding = data.sut.commands[command.tag];
              const invoke = method(instance,binding.method);
              const output = decode(await (binding.args === "none" ? invoke() : invoke(encode(command.payload,false))),false);
              if (pointKey(output) !== pointKey(expected[index].output)) return different("output",index,expected[index].output,output);
              const failed = glued(expected[index].next,decode(await snapshot(),false),index);
              if (failed) return failed;
            }
          }
          const cap = Number(maximum);
          const arbitrary = fc.array(fc.integer({min:0,max:commands.length-1}),{maxLength:cap});
          const examples = [[], ...(cap > 0 ? commands.map((_,index)=>[index]) : []), ...(cap > 1 && commands.length > 1 ? [[0,1]] : [])];
          const traceFor = (indices: readonly number[]) => indices.map((index)=>commands[index]);
          const property = fc.asyncProperty(arbitrary,async (indices)=>{
            if (await check(traceFor(indices))) throw new TraceMismatch("Observed trace violates the refinement");
          });
          const sample = await fc.check(property,{seed,numRuns:100,examples:examples.map((indices):[number[]]=>[indices])});
          if (!sample.failed) {
            return {verdict:"inconclusive",basis:"empirical",reason:"No counterexample in the observed sample",detail:{strategy:"mbt",seed,attempts}};
          }
          if (!(sample.errorInstance instanceof TraceMismatch)) throw sample.errorInstance;
          const [indices] = sample.counterexample ?? [];
          if (!indices || sample.counterexamplePath === null) return {verdict:"inconclusive",basis:"none",reason:"MBT did not supply a reproducible trace"};
          const trace = traceFor(indices);
          const failure = await check(trace);
          if (!failure) return {verdict:"inconclusive",basis:"none",reason:"The counterexample did not repeat on a fresh instance"};
          return {verdict:"refuted",basis:"empirical",detail:{strategy:"mbt",seed,path:sample.counterexamplePath,replayed:true,
            trace:trace.map(encodePoint),...failure}};
        },[]);
      } catch (error) {
        if (error instanceof OracleError) return {verdict:"inconclusive",basis:"none",reason:error.message};
        throw error;
      }
    },
  };
}

