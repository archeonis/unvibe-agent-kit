import { DeclarationNotFoundError, findDeclaration, type ResolvedModel } from "@archeonis/unvibe-language";
import type { ModelCheckClaim, ModelCheckQuery, ModelCheckScope } from "@archeonis/unvibe-plugin-api";
import { InvalidEvidence, ModelUnavailable } from "../model/simulation-projection.ts";
import { pluginModelVerifier } from "../refinement/plugin-model-verifier.ts";
import type { PluginRegistry, RegisteredModelCheck } from "../refinement/plugin-registry.ts";
import type { RefinementSelection } from "../refinement/select-verifier.ts";
import { snapshotEvidenceData, type Verifier } from "../refinement/verifier-kernel.ts";
import type { DeclarationName, ObligationSurface } from "./config.ts";
import { encodeEvidence, finiteContext, FiniteInvalid, FiniteOpen } from "./finite.ts";
import type { Rule } from "./rules.ts";

export async function planDerivedModel(surface: ObligationSurface, rule: Rule,
  {model,entry}: {model: ResolvedModel; entry: string},
  selection: RefinementSelection, plugins: PluginRegistry, candidateId: string): Promise<Verifier | undefined> {
  const {scope} = surface;
  const simulation = surface.kind === "preservation";
  if (!simulation && surface.kind !== "behavior") return;
  const liveness = rule.judgment === "liveness";
  function unavailable(reason: string): Verifier {
    return {descriptor:{id:"unvibe-derived-model-unavailable",version:"1",inputs:["package.json"],
      capabilities:[{target:"specification",bases:["selected-specification"]}],settings:{surface,rule}},
    verify:()=>({verdict:"inconclusive",basis:"none",reason})};
  }

  const kind = scope.maxSteps === undefined ? "finite" : "depth";
  if (scope.evaluationCarrier && !scope.evaluationComplete) {
    return unavailable("A model check requires a complete internal evaluator carrier");
  }
  if (liveness && (!scope.environment || !scope.fairness)) {
    return unavailable("Liveness needs a description of the graph environment and an explicit fairness choice");
  }
  if ((simulation || liveness) && (kind === "depth" || !scope.complete)) {
    return unavailable("This judgment requires an explicitly complete finite behavior scope");
  }

  const claim: ModelCheckClaim = simulation ? "simulation" : liveness ? "leads-to" : "reachability";
  const capability = await plugins.modelCheck(claim,kind);
  if (!capability) return unavailable(`No model checker supports ${claim} in a ${kind} scope`);

  function queryScope(): ModelCheckScope {
    try {
      const evaluation = finiteContext(model,entry,scope).evaluation;
      const base = {workLimit:scope.workLimit,
        ...(evaluation ? {carrier:{values:evaluation.carrier.items.map(encodeEvidence),provenance:evaluation.provenance!}} : {})};
      return scope.maxSteps === undefined ? {...base,kind:"finite"} : {...base,kind:"depth",maxSteps:scope.maxSteps};
    } catch (error) {
      if (error instanceof FiniteInvalid) throw new InvalidEvidence(error.message);
      if (error instanceof FiniteOpen) throw new ModelUnavailable(error.message);
      throw error;
    }
  }

  function lookup(name: DeclarationName): string {
    try { return findDeclaration(model.specification,name,entry).id; }
    catch (error) {
      if (!(error instanceof DeclarationNotFoundError)) throw error;
      throw new InvalidEvidence(`Cannot resolve ${name.join(".")} in the obligation model`);
    }
  }

  function query(): ModelCheckQuery {
    const declaration = lookup(surface.declaration);
    const scope = queryScope();
    if (surface.kind === "preservation") return {scope,claim:{kind:"simulation",declaration}};
    if (surface.kind !== "behavior") throw new Error("Expected a Behavior obligation");
    const target = lookup(surface.target);
    return {scope,claim:{kind:"behavior",system:{kind:"behavior",declaration},
      property:surface.trigger && liveness ? {kind:"leads-to",trigger:lookup(surface.trigger),response:target} : {kind:"reachability",target},
      ...(liveness && (surface.scope.fairness === "weak" || surface.scope.fairness === "strong") ?
        {fairness:[{kind:surface.scope.fairness,action:lookup(surface.scope.fairnessAction!)}]} : {})}};
  }

  const prerequisites: { capability: RegisteredModelCheck; query: () => ModelCheckQuery }[] = [];
  if (simulation) {
    const progress = await plugins.modelCheck("no-silent-divergence","finite");
    if (!progress) return unavailable("No model checker supports the simulation progress prerequisite");
    prerequisites.push({ capability:progress,query:()=>({scope:queryScope(),claim:{kind:"behavior",
      system:{kind:"simulation-concrete",declaration:lookup(surface.declaration)},property:{kind:"no-silent-divergence"}}}) });
  }
  const {verifier} = pluginModelVerifier(model,capability,selection,query,{claimId:candidateId,prerequisites});
  return {...verifier,descriptor:{...verifier.descriptor,settings:snapshotEvidenceData({modelCheck:verifier.descriptor.settings,surface,rule})},
    async verify(request) {
      const result = await verifier.verify(request);
      if (rule.judgment === "reachability" && !scope.complete && result.verdict === "refuted") {
        return {verdict:"inconclusive",basis:"none",reason:"The declared behavior coverage is incomplete"};
      }
      if (!liveness) return result;
      return {...result,detail:snapshotEvidenceData({assumptions:{graphEnvironmentDescription:scope.environment!,graph:surface.declaration,fairness:scope.fairness!,
        ...(scope.fairnessAction ? {action:scope.fairnessAction} : {})},
        ...(result.detail === undefined ? {} : {evidence:result.detail})})};
    }};
}
