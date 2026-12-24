import type { AstRefinement, RefinementReference } from "../core/ast.ts";
import type { SemanticDiagnostic } from "../core/diagnostics.ts";
import type { Specification } from "../core/model.ts";
import { compileDeclaration, type EvaluationScope, type PointShape } from "./scalar.ts";

function compatible(left: PointShape, right: PointShape): boolean {
  if (left.sort !== right.sort) return false;
  return (left.fields ?? []).every(({name,shape}) => {
    const field = right.fields?.find((other) => other.name === name);
    return !field || compatible(shape,field.shape);
  });
}

/** Form a linked refinement without opening the manifest or executing a declaration. */
export function formRefinement(spec: Specification, declaration: AstRefinement, scope?: EvaluationScope) {
  function compile(reference: RefinementReference) {
    const linked = spec.references.find(({span}) =>
      span.file === reference.span.file && span.start.offset === reference.span.start.offset);
    if (!linked) throw new TypeError("Refinement must belong to a linked specification");
    return compileDeclaration(spec,linked.targetId,new Map(),scope);
  }
  const invalid = (reason: string, reference: RefinementReference): SemanticDiagnostic =>
    ({kind:"invalid-model",reason,span:reference.span});
  if (declaration.mode !== "traces") {
    const claim = compile(declaration.claim);
    if (claim.kind !== "formed") return claim;
    if (declaration.mode === "truth") {
      if (claim.parameters.length || !claim.truthDomain) return invalid("A truth refinement requires a parameterless truth declaration",declaration.claim);
      return {kind:"formed" as const,mode:"truth" as const,claim};
    }
    if (declaration.mode === "inhabitation") {
      if (claim.parameters.length || claim.annotationKind) return invalid("Inhabitation requires a parameterless domain",declaration.claim);
      return {kind:"formed" as const,mode:declaration.mode,claim};
    }
    if (declaration.mode === "constructive") {
      if (claim.annotationKind !== "point") return invalid("Constructivity requires a point contract",declaration.claim);
      return {kind:"formed" as const,mode:declaration.mode,claim};
    }
    if ("scope" in declaration) {
      if (claim.parameters.length || claim.annotationKind !== "point") {
        return invalid("Finite model verification requires a parameterless point contract",declaration.claim);
      }
      if (declaration.mode === "leadsTo") for (const reference of [declaration.trigger,declaration.response]) {
        const predicate = compile(reference);
        if (predicate.kind !== "formed") return predicate;
        if (predicate.parameters.length !== 1 || !predicate.truthDomain) {
          return invalid("A leadsTo predicate must take one state and return truth",reference);
        }
      }
      return {kind:"formed" as const,mode:declaration.mode,claim};
    }
    if (declaration.mode === "behavior") {
      const gluing = compile(declaration.gluing);
      if (gluing.kind !== "formed") return gluing;
      if (claim.parameters.length || !claim.resultShape) return invalid("Behavior must be a parameterless point contract",declaration.claim);
      if (gluing.parameters.length !== 2 || !gluing.truthDomain) return invalid("Behavior gluing must be a two-argument truth predicate",declaration.gluing);
      return {kind:"formed" as const,mode:"behavior" as const,claim,gluing};
    }
    if (declaration.mode === "predicate" && (claim.parameters.length !== 1 || !claim.truthDomain && claim.resultSort !== "Bool")) {
      return invalid("Refinement predicate must take one point and return truth or a point Bool",declaration.claim);
    }
    if (declaration.mode === "operation" && !claim.resultShape) {
      return invalid("Refinement operation must define a point contract",declaration.claim);
    }
    return {kind:"formed" as const,mode:declaration.mode,claim};
  }
  if (declaration.concrete.kind === "concrete-artifact") {
    for (const reference of [declaration.concrete.carrier,declaration.concrete.scope]) {
      const bound = compile(reference);
      if (bound.kind !== "formed") return bound;
      if (bound.parameters.length || bound.annotationKind !== "point" || bound.resultSort !== "Record") {
        return invalid("Concrete bounds require a parameterless record point",reference);
      }
    }
  }
  const initial = compile(declaration.initial);
  const step = compile(declaration.step);
  const gluing = compile(declaration.gluing);
  if (initial.kind !== "formed") return initial;
  if (step.kind !== "formed") return step;
  if (gluing.kind !== "formed") return gluing;
  if (initial.parameters.length || !initial.resultShape) {
    return invalid("Refinement initial state must be a parameterless point declaration",declaration.initial);
  }
  const successor = step.resultShape?.sort === "Set" ? step.resultShape.element : step.resultShape;
  const next = successor?.fields?.find(({name})=>name === "next")?.shape;
  if (step.parameters.length !== 2 || !next || !successor?.fields?.some(({name})=>name === "output")) {
    return invalid("Refinement step must take a state and command and return a successor or set of successors with next and output",declaration.step);
  }
  if (gluing.parameters.length !== 2 || !gluing.truthDomain) {
    return invalid("Refinement gluing must be a two-argument truth predicate",declaration.gluing);
  }
  if (![step.parameters[0],next,gluing.parameters[0]].every((shape)=>compatible(initial.resultShape!,shape))) {
    return invalid("Refinement has incompatible state sorts",declaration.gluing);
  }
  return {kind:"formed" as const,mode:declaration.mode,initial,step,gluing};
}
