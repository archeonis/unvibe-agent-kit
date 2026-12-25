import { compileDeclaration, encodePoint, findDeclaration,
  type AstRefinement, type RefinementReference, type EvaluationScope, type Point, type ResolvedModel, CollectionPoint, RecordPoint, recordPoint } from "@archeonis/unvibe-language";
import type { ModelCheckQuery, ModelCheckScope } from "@archeonis/unvibe-plugin-api";
import { argumentsFor } from "../specification/case-domain.ts";
import { contracted, InvalidEvidence, ModelUnavailable } from "../model/simulation-projection.ts";
import { readModelEvidence } from "./model-evidence.ts";
import { encode } from "../bindings/host-points.ts";
import { resolveLinkedPoint } from "./linked-point.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";
import { pluginModelVerifier } from "./plugin-model-verifier.ts";
import type { PluginRegistry } from "./plugin-registry.ts";
import type { Verifier } from "./verifier-kernel.ts";
import { resolveBehavior } from "./concrete-behavior.ts";
import { sharedScope } from "./shared-scope.ts";
import type { ModelCaseSource } from "./model-case.ts";

const version = "1";

type ScopedRefinement = Extract<AstRefinement,{scope:unknown}>;

async function modelOptions(root:string, model:ResolvedModel, refinement:ScopedRefinement, replayPath?:string) {
  const entry = refinement.span.file;
  const {scope} = refinement;
  const settings = resolveLinkedPoint(model,entry,{declaration:scope.settings.segments.join(".")});
  if (!(settings instanceof RecordPoint)) throw new TypeError("Expected a model scope record");
  const {kind,maxSteps,workLimit,requireProgress,stuttering,fairness,...unknown} = encode(settings,true) as Record<string,unknown>;
  if (Object.keys(unknown).length) throw new TypeError(`Unknown model scope field: ${Object.keys(unknown)[0]}`);
  const integer = (value:unknown,min:number,max:number): value is number =>
    typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
  if (kind !== "finite" && kind !== "depth" && kind !== "unbounded") {
    throw new TypeError("Expected finite, depth or unbounded model scope");
  }
  if (kind === "depth" ? !integer(maxSteps,0,2000) : maxSteps !== undefined) {
    throw new TypeError("A depth scope requires maxSteps between 0 and 2000. A finite scope has no maxSteps. An unbounded scope has no maxSteps.");
  }
  if (workLimit !== undefined && !integer(workLimit,1,1_000_000)) throw new TypeError("Invalid model scope workLimit");
  if (requireProgress !== undefined && typeof requireProgress !== "boolean") throw new TypeError("Invalid model scope requireProgress");
  if (stuttering !== undefined && stuttering !== "terminal" && stuttering !== "all") throw new TypeError("Invalid model scope stuttering");
  if (fairness !== undefined && !Array.isArray(fairness)) throw new TypeError("Expected a list of fairness actions");
  const actions = (fairness as unknown[] | undefined)?.map((action) => {
    if (!action || typeof action !== "object" || Object.keys(action).length !== 2 ||
        !("kind" in action) || action.kind !== "weak" && action.kind !== "strong" ||
        !("action" in action) || typeof action.action !== "string" ||
        !/^[A-Za-z_][A-Za-z0-9_]*\.[A-Za-z_][A-Za-z0-9_]*$/u.test(action.action)) {
      throw new TypeError("Expected weak or strong fairness with a qualified action");
    }
    return {kind:action.kind,action:action.action} as const;
  });
  function named(reference: RefinementReference) {
    const declaration = reference.segments.join(".");
    return {declaration,provenance:`Linked .uv declaration ${declaration}`};
  }
  const data = {
    scope:{kind,maxSteps:typeof maxSteps === "number" ? maxSteps : undefined,workLimit,
      evaluationCarrier:scope.carrier && named(scope.carrier)},
    invariant:scope.invariant?.segments.join("."),
    witness:scope.witness?.segments.join("."),
    argumentCases:scope.cases && named(scope.cases),
    requireProgress,
    stuttering,
    fairness:actions,
  } as const;
  if (replayPath === undefined) return {data,source:entry,replay:undefined,tracked:{}};
  if (scope.witness) throw new TypeError("Model evidence replay cannot be combined with a witness declaration");
  const replay = await readModelEvidence(root,root,replayPath);
  return {data,source:entry,replay:replay.evidence,tracked:{
    bindingInputs:[[replay.file,replay.digest] as const],
    bindingLookups:[[replay.requested,replay.file] as const],
  }};
}

export async function planFiniteModel(root:string, model:ResolvedModel, refinement:Extract<AstRefinement,{scope:unknown}>, plugins: PluginRegistry, replayPath?:string) {
  const entry = refinement.span.file;
  const {data,source,replay,tracked} = await modelOptions(root,model,refinement,replayPath);
  const isSafety = refinement.mode === "safety";
  const isSimulation = refinement.mode === "simulation";
  const isLiveness = refinement.mode === "leadsTo";
  const isInhabitation = refinement.mode === "inhabitation";
  const isTruth = refinement.mode === "truth";
  const isConstructive = refinement.mode === "constructive";
  const isInclusion = refinement.mode === "inclusion";
  const scalar = isTruth || isInhabitation || isConstructive || isInclusion;
  const symbolic = refinement.scope.symbolic;
  const inducted = isSafety && symbolic && !symbolic.terminal;
  if (symbolic && data.scope.kind !== "unbounded" && !data.scope.evaluationCarrier) {
    throw new TypeError(`${source}: A finite symbolic model requires an explicit state carrier`);
  }
  if (data.scope.kind === "unbounded") {
    if (data.scope.evaluationCarrier || data.argumentCases || refinement.scope.sampling) {
      throw new TypeError(`${source}: An unbounded scope cannot select a finite carrier, argument cases, or sampling scope`);
    }
    if (!scalar && !inducted) throw new TypeError(`${source}: An unbounded scope requires a supported scalar or symbolic safety claim`);
  }
  if (isSafety !== (data.invariant !== undefined) ||
      !isSimulation && data.requireProgress !== undefined || isSimulation && data.scope.kind !== "finite" ||
      !isLiveness && (data.fairness !== undefined || data.stuttering !== undefined) ||
      (!isSafety && !isSimulation || refinement.scope.symbolic) && data.witness !== undefined ||
      scalar && data.scope.kind === "depth" ||
      !isConstructive && data.argumentCases !== undefined) {
    throw new TypeError(`${source}: model settings do not match the refinement mode`);
  }

  const spec = model.specification;
  const lookup = (name:string | readonly [string,string])=>findDeclaration(spec,name,entry).id;
  const target = lookup(refinement.claim.segments);
  const invariant = data.invariant === undefined ? undefined : lookup(data.invariant);
  const witness = data.witness === undefined ? undefined : lookup(data.witness);
  const carrier = data.scope.evaluationCarrier === undefined ? undefined : lookup(data.scope.evaluationCarrier.declaration);
  function form(id:string, scope?:EvaluationScope) {
    const declaration = compileDeclaration(spec,id,undefined,scope);
    if (declaration.kind !== "formed") throw new InvalidEvidence(`${declaration.span.file}:${declaration.span.start.line}: ${declaration.reason}`);
    return declaration;
  }
  const sampling = refinement.scope.sampling && sharedScope(model,entry,refinement.scope.sampling.segments.join("."));
  if (sampling?.maxSteps !== undefined && data.scope.kind === "depth" && data.scope.maxSteps !== sampling.maxSteps) {
    throw new TypeError("Model depth differs from the shared sampling scope");
  }
  if (sampling && isConstructive && data.argumentCases) {
    throw new TypeError("Constructive checks with shared operation cases derive their cases from the sampling scope");
  }
  const caseDeclaration = data.argumentCases && lookup(data.argumentCases.declaration);
  for (const id of [scalar || symbolic ? undefined : target,witness,carrier,caseDeclaration]) if (id !== undefined) {
    const declaration = form(id);
    if (declaration.annotationKind !== "point" || declaration.parameters.length) {
      throw new TypeError(`${source}: ${id} must be a parameterless point contract`);
    }
  }
  if (invariant !== undefined) {
    const declaration = form(invariant);
    if (declaration.parameters.length !== 1 || !declaration.truthDomain) {
      throw new TypeError(`${source}: invariant must take one state and return truth`);
    }
    const modelShape = symbolic ? undefined : form(target).resultShape;
    const stateShape = modelShape?.fields?.find(({name})=>name === "nodes" || name === "states")?.shape.element;
    const parameter = declaration.parameters[0];
    if (stateShape && ![stateShape.sort,parameter.sort].includes("Dynamic") && stateShape.sort !== parameter.sort) {
      throw new TypeError(`${source}: invariant state sort does not match the model`);
    }
  }

  const scopeSummary = {kind:data.scope.kind,maxSteps:data.scope.maxSteps ?? null,
    evaluationCarrier:data.scope.evaluationCarrier ?? sampling?.identity ?? null,requireProgress:data.requireProgress ?? false};
  const scopeIdentity = JSON.stringify(scopeSummary);
  const selection = {...selectRefinementVerifier({kind:isTruth ? "semantic" : refinement.mode}),scope:scopeIdentity,...(sampling ? {sampling:sampling.identity,target} : {})};
  const correlation = refinement.scope.key?.segments;
  const property = refinement.mode === "leadsTo"
    ? { kind: "leads-to" as const, trigger: lookup(refinement.trigger.segments), response: lookup(refinement.response.segments) }
    : refinement.mode === "reachability" ? {kind:"reachability" as const,target:lookup(refinement.target.segments)}
    : refinement.mode === "precedence" || refinement.mode === "neverAfter"
      ? {kind:refinement.mode === "precedence" ? "precedence" as const : "never-after" as const,
          first:lookup(refinement.first.segments),second:lookup(refinement.second.segments),key:lookup(correlation!)}
    : refinement.mode === "atMostOnce"
      ? {kind:"at-most-once" as const,first:lookup(refinement.first.segments),key:lookup(correlation!)}
    : refinement.mode === "deadlock" ? { kind: "deadlock-free" as const }
      : { kind: "invariant" as const, predicate: invariant! };
  const fairness = data.fairness?.map(({kind,action}) => {
    const id = lookup(action);
    const predicate = form(id);
    if (predicate.parameters.length !== 2 || !predicate.truthDomain) {
      throw new TypeError(`${source}: fairness action must take two states and return truth`);
    }
    return { kind, action:id };
  });
  const required = isTruth ? "truth" : isSimulation ? "simulation" : isInhabitation ? "inhabitation" : isConstructive ? "constructive" : isInclusion ? "inclusion" : property.kind;
  const capability = await plugins.modelCheck(required, data.scope.kind);
  const proofOptions = {claimId:refinement.id,replay};
  const query = (): ModelCheckQuery => {
    const authored = carrier === undefined ? undefined : modelScope(contracted(form(carrier)),data.scope.evaluationCarrier!.provenance);
    const authoredCarrier = authored && authored.carrier.items.map(encodePoint);
    const evaluation = sampling?.evaluation ?? authored;
    if (sampling && authoredCarrier && JSON.stringify([...authoredCarrier].sort()) !== JSON.stringify([...sampling.carrier].sort())) {
      throw new InvalidEvidence("Model carrier differs from the shared sampling scope");
    }
    const budget = data.scope.workLimit === undefined ? {} : {workLimit:data.scope.workLimit};
    const scope: ModelCheckScope = data.scope.kind === "unbounded" ? {kind:"unbounded",...budget} : {
      ...(data.scope.kind === "depth" ? {kind:"depth",maxSteps:data.scope.maxSteps!} : {kind:"finite"}),
      ...budget,
      ...(sampling ? {carrier:{values:sampling.carrier,provenance:sampling.identity.declaration}}
        : evaluation ? {carrier:{values:authoredCarrier!,provenance:evaluation.provenance}} : {}),
    };
    if (sampling && !symbolic && !scalar && !isSimulation) {
      const projected = resolveBehavior(model,form(target,evaluation),evaluation);
      if (projected.kind !== "model") throw new ModelUnavailable(projected.reason);
      const states = projected.nodes.map(encodePoint).sort();
      const initial = new Set([...projected.initial].map(index=>encodePoint(projected.nodes[index])));
      if (JSON.stringify(states) !== JSON.stringify([...sampling.carrier].sort()) ||
          sampling.traces?.some(row=>!initial.has(encodePoint(row.state)))) {
        throw new InvalidEvidence("Behavior states or initial rows differ from the shared sampling scope");
      }
    }
    let claim: ModelCheckQuery["claim"];
    if (isConstructive) {
      const cases = caseDeclaration === undefined ? undefined
        : modelScope(contracted(form(caseDeclaration,evaluation)),data.argumentCases!.provenance);
      const contract = form(target,evaluation);
      const {parameters} = contract;
      const sharedInputs = sampling && (sampling.operations?.map(({input})=>input) ?? sampling.evaluation.carrier.items);
      const sharedCases = sharedInputs?.map(input=>{
        const args = argumentsFor(input,parameters.length);
        if (!args) throw new InvalidEvidence("Shared operation row does not match the model signature");
        const admission = contract.admits(args);
        if (admission.kind !== "admission") throw new ModelUnavailable(admission.reason);
        if (!admission.admitted) throw new InvalidEvidence("The sampling scope contains an operation row outside the abstract contract");
        return encodePoint(recordPoint(Object.fromEntries(parameters.map(({name},index)=>[name,args[index]]))));
      });
      claim = {kind:"constructive",declaration:target,...(sharedCases ? {cases:{values:[...new Set(sharedCases)],provenance:sampling!.identity.declaration}}
        : cases ? {cases:{values:cases.carrier.items.map(encodePoint),provenance:cases.provenance}} : {})};
    } else claim = isTruth ? {kind:"truth",declaration:target} : isInhabitation ? {kind:"inhabitation",declaration:target}
      : isInclusion ? {kind:"inclusion",declaration:target} : isSimulation
      ? { kind: "simulation", declaration: target }
      : { kind: "behavior", system: symbolic ? {kind:"symbolic",state:target,initial:lookup(symbolic.initial.segments),
          next:lookup(symbolic.next.segments),...(symbolic.terminal ? {terminal:lookup(symbolic.terminal.segments)} : {})}
          : { kind: "behavior", declaration: target }, property,...(fairness ? {fairness} : {}),...(data.stuttering ? {stuttering:data.stuttering} : {}) };
    return { scope, claim, ...(witness === undefined ? {} : {witness:encodePoint(contracted(form(witness,evaluation)))}) };
  };
  if (capability && !isSimulation) {
    const planned = pluginModelVerifier(model,capability,selection,query,proofOptions);
    let example:ModelCaseSource | undefined;
    if (replay?.version === 3) {
      const source = {model:model.digest,verifier:planned.verifier};
      if (isInhabitation && replay.proof.kind === "assignment") {
        example = {...source,kind:"assignment",domain:target,proof:replay.proof};
      } else if (replay.proof.kind === "trace" && !scalar) {
        example = {...source,kind:"trace",behavior:target,symbolic:Boolean(symbolic),proof:replay.proof};
      }
    }
    return {tracked,...planned,example};
  }
  let missing: import("@archeonis/unvibe-plugin-api").ModelCheckClaim = required;
  if (capability) {
    const properties = data.requireProgress ? ["no-silent-divergence","deadlock-free"] as const : ["no-silent-divergence"] as const;
    const prerequisites = [];
    for (const kind of properties) {
      const progressCapability = await plugins.modelCheck(kind,"finite");
      if (!progressCapability) { missing = kind; break; }
      prerequisites.push({
        capability:progressCapability,
        query: ():ModelCheckQuery => ({
          scope:query().scope,
          claim:{kind:"behavior",system:{kind:"simulation-concrete",declaration:target},property:{kind}},
        }),
      });
    }
    if (prerequisites.length === properties.length) {
      return {tracked,...pluginModelVerifier(model,capability,selection,query,{...proofOptions,prerequisites})};
    }
  }
  const reason = `No model checker supports ${missing} in a ${data.scope.kind} scope`;
  const verifier: Verifier = {
    descriptor:{id:"unvibe-model-check-unavailable",version,inputs:[],
      capabilities:[{target:"specification",bases:["selected-specification"]}],settings:{required,scope:scopeSummary}},
    async verify() { return {verdict:"inconclusive",basis:"none",reason}; },
  };
  return { selection:{...selection,reason}, verifier, tracked };
}

function modelScope(value:Point,provenance:string): EvaluationScope & { provenance: string } {
  if (!(value instanceof CollectionPoint) || value.sort !== "Set") throw new InvalidEvidence("Evaluation carrier must be a set point");
  return {carrier:value as CollectionPoint<"Set">,provenance,completeness:"complete"};
}
