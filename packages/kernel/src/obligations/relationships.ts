import type { Point, ResolvedModel } from "@archeonis/unvibe-language";
import { snapshotEvidenceData, type VerifierResult } from "../refinement/verifier-kernel.ts";
import type { ObligationSurface } from "./config.ts";
import { argumentsForValuation, conjunction, encodeEvidence, finiteContext, finiteResult, FiniteBudget, predicate, quantified, type FiniteObservation, type FiniteContext } from "./finite.ts";
import type { Rule } from "./rules.ts";

function implicationCounterexample(ctx: FiniteContext, points: readonly Point[],
  premise: (point: Point) => FiniteObservation, conclusion: (point: Point) => FiniteObservation) {
  return ctx.search(points, point=>{
    const condition = premise(point);
    if (condition === false) return false;
    const consequence = conclusion(point);
    if (consequence === true) return false;
    if (condition !== true) return condition;
    return consequence === false ? true : consequence;
  });
}

export function evaluateRelationship(surface: ObligationSurface, rule: Rule,
  model: ResolvedModel, entry: string): VerifierResult | undefined {
  if (surface.kind === "composition") return finiteResult(()=>{
    const ctx = finiteContext(model,entry,surface.scope);
    const guarantee = ctx.form(surface.declaration), assumption = ctx.form(surface.assumption);
    const result = quantified(implicationCounterexample(ctx,ctx.population(),
      point=>predicate(ctx,guarantee,argumentsForValuation(point,guarantee)),
      point=>predicate(ctx,assumption,argumentsForValuation(point,assumption))),"counterexample",ctx);
    return {...result,detail:snapshotEvidenceData({statement:"guarantee-implies-assumption",search:result.detail})};
  });
  if (surface.kind !== "premises" || rule.judgment !== "independence") return;
  return finiteResult((): VerifierResult=>{
    const ctx = finiteContext(model,entry,surface.scope);
    const population = ctx.population();
    const selected = ctx.form(surface.premises.find(({id})=>id === rule.slot)!.declaration);
    const others = surface.premises.filter(({id})=>id !== rule.slot).map(({declaration})=>ctx.form(declaration));
    const remaining = (point: Point)=>conjunction(ctx,others,point);
    const chosen = (point: Point)=>predicate(ctx,selected,argumentsForValuation(point,selected));
    const satisfiable = ctx.search(population,remaining);
    const basis = "selected-specification";
    if (satisfiable.outcome === "open") return quantified(satisfiable,"existential",ctx);
    if (satisfiable.outcome === "absent") return {verdict:"inconclusive",basis,
      reason:"The other premises are jointly contradictory within the selected population",
      detail:{classification:"contradictory-premises",work:ctx.work()}};
    const forward = implicationCounterexample(ctx,population,remaining,chosen);
    if (forward.outcome === "open") return quantified(forward,"counterexample",ctx);
    if (forward.outcome === "witness") return {verdict:"passed",basis,
      detail:{classification:"independent",point:encodeEvidence(forward.point),work:ctx.work()}};
    let reverse: ReturnType<typeof implicationCounterexample>;
    try {
      reverse = implicationCounterexample(ctx,population,chosen,remaining);
    } catch (error) {
      if (!(error instanceof FiniteBudget)) throw error;
      reverse = {outcome:"open",reason:error.message,diagnostic:"budget"};
    }
    const reverseEvidence: NonNullable<VerifierResult["detail"]> = reverse.outcome === "open"
      ? {status:"inconclusive",reason:reverse.reason} : reverse.outcome === "witness"
      ? {status:"refuted",point:encodeEvidence(reverse.point)} : {status:"passed"};
    return {verdict:"refuted",basis,detail:{classification:reverse.outcome === "absent" ? "equivalent" : "entailed",
      reverse:reverseEvidence, otherPremisesWitness:encodeEvidence(satisfiable.point),work:ctx.work()}};
  });
}
