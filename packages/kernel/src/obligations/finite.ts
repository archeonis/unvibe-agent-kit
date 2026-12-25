import { CollectionPoint, DeclarationNotFoundError, RecordPoint, compileDeclaration, findDeclaration, encodePoint, setPoint,
  type EvaluationScope, type FormedDeclaration, type Point, type ResolvedModel } from "@archeonis/unvibe-language";
import type { VerifierResult } from "../refinement/verifier-kernel.ts";
import type { DeclarationName, DerivationScope, ObligationSurface } from "./config.ts";
import type { Rule } from "./rules.ts";

export class FiniteOpen extends Error {}
export class FiniteInvalid extends Error {}
export class FiniteBudget extends FiniteOpen {}

type Indeterminate = Readonly<{ open: string; diagnostic: string }>;
type Decisive = Readonly<{ diagnostic: "undefined-result" | "inadmissible-result"; output?: Point }>;
export type FiniteObservation = boolean | Indeterminate;
type Search = Readonly<{ outcome: "witness"; point: Point; decisive?: Decisive }> |
  Readonly<{ outcome: "absent" }> |
  Readonly<{ outcome: "open"; reason: string; diagnostic: string }>;

export function encodeEvidence(point: Point) {
  try { return encodePoint(point); }
  catch { throw new FiniteOpen("Decisive point cannot be recorded as portable evidence"); }
}

export function finiteContext(model: ResolvedModel, entry: string, scope: DerivationScope) {
  let work = 0;
  let evaluation: EvaluationScope | undefined;
  function charge() {
    if (work >= scope.workLimit) throw new FiniteBudget("Finite obligation exhausted its work limit");
    work++;
  }
  function form(name: DeclarationName): FormedDeclaration {
    let id: string;
    try {
      id = findDeclaration(model.specification,name,entry).id;
    } catch (error) {
      if (!(error instanceof DeclarationNotFoundError)) throw error;
      throw new FiniteInvalid(`Cannot resolve ${name.join(".")} in the obligation model`);
    }
    const compiled = compileDeclaration(model.specification,id,undefined,evaluation);
    if (compiled.kind !== "formed") throw new FiniteOpen(compiled.reason);
    return compiled;
  }
  function authoredSet(name: DeclarationName, label: string) {
    charge();
    const declaration = form(name);
    if (declaration.annotationKind !== "point" || declaration.parameters.length) {
      throw new FiniteInvalid(`Expected a parameterless point contract for ${label}`);
    }
    const result = declaration.verifyAnnotation([]);
    if (result.kind !== "contract") throw new FiniteOpen(result.reason);
    if (!result.satisfied || !(result.observation instanceof CollectionPoint) || result.observation.sort !== "Set") {
      throw new FiniteInvalid(`Expected a formed point set for ${label}`);
    }
    return result.observation.items;
  }
  if (scope.evaluationCarrier) {
    evaluation = { carrier:setPoint(authoredSet(scope.evaluationCarrier,"evaluation carrier")),
      provenance:scope.evaluationCarrier.join("."),completeness:scope.evaluationComplete ? "complete" : "incomplete" };
  }
  function population() {
    if (!scope.population) throw new FiniteOpen("No finite population was authored for this obligation");
    return authoredSet(scope.population,"valuation population");
  }
  function search(population: readonly Point[], match: (value:Point)=>FiniteObservation | Decisive): Search {
    let unknown: Extract<FiniteObservation,object> | undefined;
    for (const point of population) {
      charge();
      const value = match(point);
      if (value === true) return { outcome:"witness",point };
      if (value === false) continue;
      if ("open" in value) unknown ??= value;
      else return {outcome:"witness",point,decisive:value};
    }
    if (unknown) return { outcome:"open",reason:unknown.open,diagnostic:unknown.diagnostic };
    return scope.complete ? { outcome:"absent" } :
      { outcome:"open",reason:"The authored population is incomplete",diagnostic:"incomplete-population" };
  }
  return { form,charge,population,search,evaluation,work:()=>work };
}

export type FiniteContext = ReturnType<typeof finiteContext>;

function open(result: {kind:string;reason:string}): FiniteObservation {
  return { open:result.reason,diagnostic:result.kind };
}

export function argumentsForValuation(values: Point, contract: FormedDeclaration): readonly Point[] {
  if (!(values instanceof RecordPoint)) throw new FiniteInvalid("A valuation must be a named record of arguments");
  return contract.parameters.map(({name})=>{
    if (!Object.hasOwn(values.fields,name)) throw new FiniteInvalid(`Valuation omits argument ${name}`);
    return values.fields[name];
  });
}

/** Query one predicate on an admitted shared valuation. */
export function predicate(ctx: FiniteContext, claim: FormedDeclaration, args: readonly Point[]): FiniteObservation {
  ctx.charge();
  const admission = claim.admits(args);
  if (admission.kind !== "admission") return open(admission);
  if (!admission.admitted) return {open:"Predicate is undefined for the selected valuation",diagnostic:"inadmissible-valuation"};
  const result = claim.truth(args);
  return result.kind === "truth" ? result.value : open(result);
}

export function conjunction(ctx: FiniteContext, premises: readonly FormedDeclaration[], valuation: Point): FiniteObservation {
  let unknown: Extract<FiniteObservation,object> | undefined;
  for (const premise of premises) {
    const result = predicate(ctx,premise,argumentsForValuation(valuation,premise));
    if (result === false) return false;
    if (result !== true) unknown ??= result;
  }
  return unknown ?? true;
}

export function quantified(result: Search, polarity: "existential" | "counterexample", ctx: FiniteContext): VerifierResult {
  const basis = "selected-specification";
  if (result.outcome === "open") return {verdict:"inconclusive",basis,reason:result.reason,
    detail:{diagnostic:result.diagnostic,work:ctx.work()}};
  const found = result.outcome === "witness";
  return {verdict:(polarity === "existential" ? found : !found) ? "passed" : "refuted",basis,
    detail:{work:ctx.work(),outcome:result.outcome,...(found ? {point:encodeEvidence(result.point),
      ...(result.decisive ? {diagnostic:result.decisive.diagnostic,
        ...(result.decisive.output === undefined ? {} : {output:encodeEvidence(result.decisive.output)})} : {})} : {})}};
}

export function evaluateFinite(surface: ObligationSurface, rule: Rule, model: ResolvedModel, entry: string): VerifierResult | undefined {
  if (!["consistency","inhabitation","non-vacuity","constructivity"].includes(rule.judgment)) return;
  return finiteResult(() => {
    const ctx = finiteContext(model,entry,surface.scope);
    const population = ctx.population();
    if (rule.judgment === "consistency" && surface.kind === "premises") {
      const premises = surface.premises.map(premise=>ctx.form(premise.declaration));
      return quantified(ctx.search(population,point=>conjunction(ctx,premises,point)),"existential",ctx);
    }
    const contract = ctx.form(surface.declaration);
    if (rule.judgment === "inhabitation") {
      return quantified(ctx.search(population,point=>{
        ctx.charge();
        const result = contract.member([],point);
        return result.kind === "membership" ? result.member : open(result);
      }),"existential",ctx);
    }
    const construct = rule.judgment === "constructivity";
    const result = ctx.search(population,point=>{
      const args = argumentsForValuation(point,contract);
      if (Object.keys((point as RecordPoint).fields).length !== contract.parameters.length) {
        throw new FiniteInvalid("Operation valuation must name exactly its parameters");
      }
      ctx.charge();
      const admitted = contract.admits(args);
      if (admitted.kind !== "admission") return open(admitted);
      if (!admitted.admitted || !construct) return admitted.admitted;
      ctx.charge();
      const checked = contract.verifyAnnotation(args);
      if (checked.kind === "undefined") return {diagnostic:"undefined-result"};
      if (checked.kind !== "contract") return open(checked);
      if (!checked.satisfied || checked.observation === undefined) {
        return {diagnostic:"inadmissible-result",output:checked.observation};
      }
      return false;
    });
    return quantified(result,construct ? "counterexample" : "existential",ctx);
  });
}

export function finiteResult(run: () => VerifierResult): VerifierResult {
  try {
    return run();
  } catch (error) {
    if (error instanceof FiniteBudget) return {verdict:"inconclusive",basis:"none",reason:error.message,detail:{diagnostic:"budget"}};
    if (error instanceof FiniteOpen) return {verdict:"inconclusive",basis:"none",reason:error.message,detail:{diagnostic:"unsupported-or-incomplete"}};
    if (error instanceof FiniteInvalid) return {verdict:"invalid",basis:"none",reason:error.message};
    throw error;
  }
}
