import { createHash } from "node:crypto";
import { compileDeclaration, decodePoint, describeValue, encodePoint, findDeclaration, pointKey,
  type AstRefinement, type EvaluationScope, type Point, type ResolvedModel, CollectionPoint } from "@archeonis/unvibe-language";
import type { ModelCheckQuery, ModelCheckScope } from "@archeonis/unvibe-plugin-api";
import { ModelGraphBudgetError } from "../model/lts.ts";
import { checkSafety, InvalidEvidence, traverse, type SafetyEvidence } from "../model/finite-safety.ts";
import { contracted, fields, items, ModelUnavailable, simulation, truth } from "../model/finite-simulation.ts";
import { resolveBehavior } from "./concrete-behavior.ts";
import { readModelManifest, type ModelEvidence } from "./finite-model-manifest.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";
import { pluginModelVerifier } from "./plugin-model-verifier.ts";
import type { PluginRegistry } from "./plugin-registry.ts";
import type { Verifier } from "./verifier-kernel.ts";

const version = "1";
const hash = (value:string)=>createHash("sha256").update(value).digest("hex");

export async function planFiniteModel(root:string, model:ResolvedModel, refinement:Extract<AstRefinement,{scope:unknown}>, plugins: PluginRegistry) {
  const entry = refinement.span.file;
  const {data,manifest,digest,replay} = await readModelManifest(root,entry,refinement.scope.path);
  const isSafety = refinement.mode === "safety";
  if (isSafety && (data.invariant === undefined || data.requireProgress !== undefined) ||
      !isSafety && (data.invariant !== undefined || data.scope.kind !== "finite")) {
    throw new TypeError(`${manifest.file}: safety requires an invariant, and simulation uses a finite scope with optional progress`);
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
  for (const id of [target,witness,carrier]) if (id !== undefined) {
    const declaration = form(id);
    if (declaration.annotationKind !== "point" || declaration.parameters.length) {
      throw new TypeError(`${manifest.file}: ${id} must be a parameterless point contract`);
    }
  }
  if (invariant !== undefined) {
    const declaration = form(invariant);
    if (declaration.parameters.length !== 1 || !declaration.truthDomain) {
      throw new TypeError(`${manifest.file}: invariant must take one state and return truth`);
    }
    const modelShape = form(target).resultShape;
    const stateShape = modelShape?.fields?.find(({name})=>name === "nodes" || name === "states")?.shape.element;
    const parameter = declaration.parameters[0];
    if (stateShape && ![stateShape.sort,parameter.sort].includes("Dynamic") && stateShape.sort !== parameter.sort) {
      throw new TypeError(`${manifest.file}: invariant state sort does not match the model`);
    }
  }

  const scopeSummary = {kind:data.scope.kind,maxSteps:data.scope.maxSteps ?? null,
    evaluationCarrier:data.scope.evaluationCarrier ?? null,requireProgress:data.requireProgress ?? false};
  const scopeIdentity = JSON.stringify(scopeSummary);
  const identity = hash(JSON.stringify([version,model.digest,refinement.id,target,invariant ?? null,scopeIdentity]));
  const selection = {...selectRefinementVerifier({kind:refinement.mode}),scope:scopeIdentity};
  const tracked = {
    bindingInputs:[[manifest.file,digest],...(replay ? [[replay.file,replay.digest] as const] : [])] as readonly (readonly [string,string])[],
    bindingLookups:[[manifest.requested,manifest.file],...(replay ? [[replay.requested,replay.file] as const] : [])] as readonly (readonly [string,string])[],
  };
  // Authored witnesses and saved evidence belong to the built-in proof format.
  const capability = witness === undefined && replay === undefined
    ? await plugins.modelCheck(isSafety ? "invariant" : "simulation", data.scope.kind) : undefined;
  if (capability) return { tracked, ...pluginModelVerifier(model, capability, selection, () => {
    const evaluation = carrier === undefined ? undefined : modelScope(contracted(form(carrier)),data.scope.evaluationCarrier!.provenance);
    const scope: ModelCheckScope = {
      ...(data.scope.kind === "depth" ? { kind: "depth", maxSteps: data.scope.maxSteps! } : { kind: "finite" }),
      ...(data.scope.workLimit === undefined ? {} : { workLimit: data.scope.workLimit }),
      ...(evaluation ? { carrier: { values: evaluation.carrier.items.map(encodePoint), provenance: evaluation.provenance } } : {}),
    };
    const claim: ModelCheckQuery["claim"] = invariant === undefined
      ? { kind: "simulation", declaration: target, requireProgress: data.requireProgress ?? false }
      : { kind: "behavior", system: { kind: "behavior", declaration: target }, property: { kind: "invariant", predicate: invariant } };
    return { scope, claim };
  }) };
  const verifier: Verifier = {
    descriptor:{id:"unvibe-finite-model",version,inputs:[],capabilities:[{target:"specification",bases:[selection.basis]}],
      settings:{identity,scope:scopeIdentity,witness:witness ?? null,workLimit:data.scope.workLimit ?? null}},
    async verify() {
      const mode = replay ? "replay" : witness ? "authored" : "generated";
      const detail = {model:model.digest,scope:scopeSummary,mode};
      const makeBudget = () => {
        let work = 0;
        return () => {
          if (++work > (data.scope.workLimit ?? 500_000)) throw new ModelUnavailable("Model verification work limit exhausted");
        };
      };
      try {
        const scope = carrier === undefined ? undefined : modelScope(contracted(form(carrier)),data.scope.evaluationCarrier!.provenance);
        const claim = form(target,scope);
        if (replay && replay.evidence.identity !== identity) throw new InvalidEvidence("Saved evidence belongs to another model, claim, scope or checker");
        let proof: ModelEvidence["proof"];
        let verdict: "passed" | "refuted" = "passed";
        if (isSafety) {
          const behavior = (() => {
            try { return resolveBehavior(model,claim,scope); }
            catch (error) {
              if (error instanceof TypeError) throw new InvalidEvidence(error.message);
              throw error;
            }
          })();
          if (behavior.kind === "open") throw new ModelUnavailable(behavior.reason);
          const criterion = form(invariant!,scope);
          const known = new Map<number,boolean>();
          const safe = (state:number) => {
            const previous = known.get(state);
            if (previous !== undefined) return previous;
            const value = truth(criterion,[behavior.nodes[state]]);
            known.set(state,value);
            return value;
          };
          const depth = data.scope.maxSteps ?? Infinity;
          proof = replay?.evidence.proof ?? (witness ? authoredSafety(contracted(form(witness,scope)),behavior)
            : traverse(behavior,depth,safe,makeBudget()));
          if (proof.kind === "simulation") throw new InvalidEvidence("Expected safety evidence");
          verdict = checkSafety(behavior,depth,safe,proof,makeBudget());
          if (proof.kind === "violation") {
            const path = [proof.start,...proof.steps.map(({from,edge})=>behavior.outgoing[from][edge].target)]
              .map((index)=>describeValue(behavior.nodes[index]));
            return {verdict,basis:selection.basis,detail:{...detail,path,evidence:{identity,proof}}};
          }
        } else {
          const check = simulation(model,claim,scope,data.requireProgress ?? false,makeBudget());
          const saved = replay?.evidence.proof;
          if (saved && saved.kind !== "simulation") throw new InvalidEvidence("Expected simulation evidence");
          let relation: Point;
          if (saved) {
            try { relation = decodePoint(saved.pairs,{models:[model]}); }
            catch { throw new InvalidEvidence("Saved simulation relation cannot be decoded"); }
          } else relation = witness ? contracted(form(witness,scope)) : check.generate();
          try { check.check(relation); }
          catch (error) {
            if (mode === "generated" && error instanceof InvalidEvidence) throw new ModelUnavailable(error.message);
            throw error;
          }
          try { proof = {kind:"simulation",pairs:encodePoint(relation)}; }
          catch (error) {
            if (error instanceof TypeError || error instanceof RangeError) {
              throw new ModelUnavailable("Simulation evidence cannot be transported: "+error.message);
            }
            throw error;
          }
        }
        return {verdict,basis:selection.basis,detail:{...detail,evidence:{identity,proof}}};
      } catch (error) {
        if (error instanceof InvalidEvidence) return {verdict:"invalid",basis:"none",reason:error.message,detail};
        if (error instanceof ModelUnavailable || error instanceof ModelGraphBudgetError) return {verdict:"inconclusive",basis:"none",reason:error.message,detail};
        throw error;
      }
    },
  };
  return {selection,verifier,tracked};
}

function modelScope(value:Point,provenance:string): EvaluationScope & { provenance: string } {
  if (!(value instanceof CollectionPoint) || value.sort !== "Set") throw new InvalidEvidence("Evaluation carrier must be a set point");
  return {carrier:value as CollectionPoint<"Set">,provenance,completeness:"complete"};
}

function authoredSafety(point:Point, model:Extract<ReturnType<typeof resolveBehavior>,{kind:"model"}>): SafetyEvidence {
  function state(value:Point | undefined) {
    if (value === undefined) throw new InvalidEvidence("Witness row is missing a state or parent");
    const index = model.keys.get(pointKey(value));
    if (index === undefined) throw new InvalidEvidence("Witness state is outside the model");
    return index;
  }
  if (point instanceof CollectionPoint && point.sort === "Set") return {kind:"closed",states:items(point).map(state)};
  return {kind:"reachable",states:items(fields(point).states).map(value=>{
    const row = fields(value);
    const index = state(row.state);
    if (typeof row.depth !== "bigint" || row.depth < 0n || row.depth > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new InvalidEvidence("Expected a nonnegative witness depth");
    }
    if (row.depth === 0n) {
      if (row.parent !== undefined) throw new InvalidEvidence("A depth zero state cannot have a parent");
      return {state:index,depth:0};
    }
    const from = state(row.parent);
    const edge = model.outgoing[from].findIndex(candidate=>candidate.target === index);
    return {state:index,depth:Number(row.depth),parent:{from,edge}};
  })};
}
