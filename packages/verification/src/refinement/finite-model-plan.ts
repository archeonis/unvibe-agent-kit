import { compileDeclaration, encodePoint, findDeclaration,
  type AstRefinement, type RefinementReference, type EvaluationScope, type Point, type ResolvedModel, CollectionPoint, RecordPoint } from "@archeonis/unvibe-language";
import type { ModelCheckQuery, ModelCheckScope } from "@archeonis/unvibe-plugin-api";
import { contracted, InvalidEvidence } from "../model/simulation-projection.ts";
import { readModelEvidence, readModelManifest, validatedModelOptions } from "./finite-model-manifest.ts";
import { encode } from "../bindings/host-points.ts";
import { resolveConcreteValue } from "./concrete-traces.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";
import { pluginModelVerifier } from "./plugin-model-verifier.ts";
import type { PluginRegistry } from "./plugin-registry.ts";
import type { Verifier } from "./verifier-kernel.ts";

const version = "1";

type ScopedRefinement = Extract<AstRefinement,{scope:unknown}>;

async function modelOptions(root:string, model:ResolvedModel, refinement:ScopedRefinement, replayPath?:string) {
  const entry = refinement.span.file;
  const {scope} = refinement;
  if (scope.kind === "model-manifest") {
    if (replayPath !== undefined) throw new TypeError("Use direct model scope with explicit evidence replay");
    const {data,manifest,digest,replay} = await readModelManifest(root,entry,scope.path);
    return {data,source:manifest.file,replay:replay?.evidence,tracked:{
      bindingInputs:[[manifest.file,digest],...(replay ? [[replay.file,replay.digest] as const] : [])] as readonly (readonly [string,string])[],
      bindingLookups:[[manifest.requested,manifest.file],...(replay ? [[replay.requested,replay.file] as const] : [])] as readonly (readonly [string,string])[],
    }};
  }
  const settings = resolveConcreteValue(model,entry,{declaration:scope.settings.segments.join(".")});
  if (!(settings instanceof RecordPoint)) throw new TypeError("Expected a model scope record");
  const {requireProgress,stuttering,fairness,...bounds} = encode(settings,true) as Record<string,unknown>;
  if ("evaluationCarrier" in bounds) throw new TypeError("Use a linked carrier declaration");
  function named(reference: RefinementReference) {
    const declaration = reference.segments.join(".");
    return {declaration,provenance:`Linked .uv declaration ${declaration}`};
  }
  const data = validatedModelOptions({
    scope:{...bounds,...(scope.carrier ? {evaluationCarrier:named(scope.carrier)} : {})},
    ...(scope.invariant ? {invariant:scope.invariant.segments.join(".")} : {}),
    ...(scope.witness ? {witness:scope.witness.segments.join(".")} : {}),
    ...(scope.cases ? {argumentCases:named(scope.cases)} : {}),
    ...(requireProgress === undefined ? {} : {requireProgress}),
    ...(stuttering === undefined ? {} : {stuttering}),
    ...(fairness === undefined ? {} : {fairness}),
  });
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
  const isDeadlock = refinement.mode === "deadlock";
  const isInhabitation = refinement.mode === "inhabitation";
  const isConstructive = refinement.mode === "constructive";
  if (isSafety !== (data.invariant !== undefined) ||
      !isSimulation && data.requireProgress !== undefined || isSimulation && data.scope.kind !== "finite" ||
      !isLiveness && (data.fairness !== undefined || data.stuttering !== undefined) ||
      (isLiveness || isDeadlock || isInhabitation || isConstructive) && data.witness !== undefined ||
      (isInhabitation || isConstructive) && (data.scope.kind !== "finite" || data.replay !== undefined) ||
      isConstructive !== (data.argumentCases !== undefined)) {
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
  const caseDeclaration = data.argumentCases && lookup(data.argumentCases.declaration);
  for (const id of [isInhabitation || isConstructive ? undefined : target,witness,carrier,caseDeclaration]) if (id !== undefined) {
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
    const modelShape = form(target).resultShape;
    const stateShape = modelShape?.fields?.find(({name})=>name === "nodes" || name === "states")?.shape.element;
    const parameter = declaration.parameters[0];
    if (stateShape && ![stateShape.sort,parameter.sort].includes("Dynamic") && stateShape.sort !== parameter.sort) {
      throw new TypeError(`${source}: invariant state sort does not match the model`);
    }
  }

  const scopeSummary = {kind:data.scope.kind,maxSteps:data.scope.maxSteps ?? null,
    evaluationCarrier:data.scope.evaluationCarrier ?? null,requireProgress:data.requireProgress ?? false};
  const scopeIdentity = JSON.stringify(scopeSummary);
  const selection = {...selectRefinementVerifier({kind:refinement.mode}),scope:scopeIdentity};
  const property = refinement.mode === "leadsTo"
    ? { kind: "leads-to" as const, trigger: lookup(refinement.trigger.segments), response: lookup(refinement.response.segments) }
    : isDeadlock ? { kind: "deadlock-free" as const }
      : { kind: "invariant" as const, predicate: invariant! };
  const fairness = data.fairness?.map(({kind,action}) => {
    const id = lookup(action);
    const predicate = form(id);
    if (predicate.parameters.length !== 2 || !predicate.truthDomain) {
      throw new TypeError(`${source}: fairness action must take two states and return truth`);
    }
    return { kind, action:id };
  });
  const required = isSimulation ? "simulation" : isInhabitation ? "inhabitation" : isConstructive ? "constructive" : property.kind;
  const capability = await plugins.modelCheck(required, data.scope.kind);
  const proofOptions = {claimId:refinement.id,replay};
  const query = (): ModelCheckQuery => {
    const evaluation = carrier === undefined ? undefined : modelScope(contracted(form(carrier)),data.scope.evaluationCarrier!.provenance);
    const scope: ModelCheckScope = {
      ...(data.scope.kind === "depth" ? { kind: "depth", maxSteps: data.scope.maxSteps! } : { kind: "finite" }),
      ...(data.scope.workLimit === undefined ? {} : { workLimit: data.scope.workLimit }),
      ...(evaluation ? { carrier: { values: evaluation.carrier.items.map(encodePoint), provenance: evaluation.provenance } } : {}),
    };
    let claim: ModelCheckQuery["claim"];
    if (isConstructive) {
      const cases = modelScope(contracted(form(caseDeclaration!,evaluation)),data.argumentCases!.provenance);
      claim = {kind:"constructive",declaration:target,cases:{values:cases.carrier.items.map(encodePoint),provenance:cases.provenance}};
    } else claim = isInhabitation ? {kind:"inhabitation",declaration:target} : isSimulation
      ? { kind: "simulation", declaration: target }
      : { kind: "behavior", system: { kind: "behavior", declaration: target }, property,...(fairness ? {fairness} : {}),...(data.stuttering ? {stuttering:data.stuttering} : {}) };
    return { scope, claim, ...(witness === undefined ? {} : {witness:encodePoint(contracted(form(witness,evaluation)))}) };
  };
  if (capability && !isSimulation) return {tracked,...pluginModelVerifier(model,capability,selection,query,proofOptions)};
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
  const reason = `No registered model-check plugin supports ${missing} in a ${data.scope.kind} scope`;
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
