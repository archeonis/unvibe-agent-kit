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
  const sampling = "scope" in declaration ? declaration.scope.sampling
    : "concrete" in declaration && declaration.concrete.kind === "concrete-artifact" ? declaration.concrete.sampling : undefined;
  if (sampling) {
    const bound = compile(sampling);
    if (bound.kind !== "formed") return bound;
    if (bound.parameters.length || bound.annotationKind !== "point" || bound.resultSort !== "Record") {
      return invalid("Sampling scope must be a parameterless record point",sampling);
    }
  }
  if ("concrete" in declaration && declaration.concrete.kind === "concrete-artifact") {
    const {carrier,scope,coverage} = declaration.concrete;
    if (coverage) {
      const predicate = compile(coverage);
      if (predicate.kind !== "formed") return predicate;
      const parameter = predicate.parameters[0];
      if (!predicate.truthDomain || predicate.parameters.length !== 1 || parameter.sort !== "Set") {
        return invalid("Coverage must be a unary truth predicate over a set of observations",coverage);
      }
      const fields = declaration.mode === "operation" ? {arguments:undefined,result:undefined}
        : {states:"List",events:"List"};
      const unknown = ["Dynamic","Recursive"];
      const incompatible = (field:{name:string;shape:PointShape}) => {
        if (!Object.hasOwn(fields,field.name)) return true;
        const expected = (fields as Record<string,string|undefined>)[field.name];
        return expected && expected !== field.shape.sort && !unknown.includes(field.shape.sort);
      };
      const member = parameter.element;
      if (member && (member.sort !== "Record" && !unknown.includes(member.sort) || member.fields &&
          (member.fields.length !== Object.keys(fields).length || member.fields.some(incompatible)))) {
        return invalid("Coverage is incompatible with the observation shape of this refinement",coverage);
      }
    }
    for (const reference of [carrier,scope]) {
      const bound = compile(reference);
      if (bound.kind !== "formed") return bound;
      const sort = reference === carrier && declaration.mode === "operation" ? "Set" : "Record";
      if (bound.parameters.length || bound.annotationKind !== "point" || bound.resultSort !== sort) {
        return invalid(`Concrete bounds require a parameterless ${sort.toLowerCase()} point`,reference);
      }
    }
  }
  if ("concrete" in declaration && declaration.concrete.kind === "observation-refinement") {
    const {scope,carrier} = declaration.concrete;
    for (const reference of carrier ? [scope,carrier] : [scope]) {
      const bound = compile(reference);
      if (bound.kind !== "formed") return bound;
      if (bound.parameters.length || bound.annotationKind !== "point" || reference === scope && bound.resultSort !== "Record") {
        return invalid("Observation bounds require parameterless points and a record scope",reference);
      }
    }
  }
  if (declaration.mode !== "traces") {
    const claim = compile(declaration.claim);
    if (claim.kind !== "formed") return claim;
    if ("scope" in declaration && declaration.scope.kind === "model-scope") {
      const {settings,carrier,invariant,witness,cases} = declaration.scope;
      const bound = compile(settings);
      if (bound.kind !== "formed") return bound;
      if (bound.parameters.length || bound.annotationKind !== "point" || bound.resultSort !== "Record") {
        return invalid("Model scope requires a parameterless record point",settings);
      }
      for (const reference of [carrier,witness,cases]) if (reference) {
        const point = compile(reference);
        if (point.kind !== "formed") return point;
        if (point.parameters.length || point.annotationKind !== "point" || reference === carrier && point.resultSort !== "Set") {
          return invalid("Model bounds require parameterless points and a set carrier",reference);
        }
      }
      if (invariant) {
        const predicate = compile(invariant);
        if (predicate.kind !== "formed") return predicate;
        if (predicate.parameters.length !== 1 || !predicate.truthDomain) {
          return invalid("A model invariant must take one state and return truth",invariant);
        }
      }
    }
    if (declaration.mode === "truth") {
      if (claim.parameters.length || !claim.truthDomain) return invalid("A truth refinement requires a parameterless truth declaration",declaration.claim);
      return {kind:"formed" as const,mode:"truth" as const,claim};
    }
    if (declaration.mode === "inhabitation") {
      if (claim.parameters.length || claim.annotationKind) return invalid("Inhabitation requires a parameterless domain",declaration.claim);
      return {kind:"formed" as const,mode:declaration.mode,claim};
    }
    if (declaration.mode === "inclusion") {
      if (claim.parameters.length || claim.annotationKind !== "inclusion") {
        return invalid("Inclusion requires a parameterless inclusion contract",declaration.claim);
      }
      return {kind:"formed" as const,mode:declaration.mode,claim};
    }
    if (declaration.mode === "constructive") {
      if (claim.annotationKind !== "point") return invalid("Constructivity requires a point contract",declaration.claim);
      return {kind:"formed" as const,mode:declaration.mode,claim};
    }
    if ("scope" in declaration) {
      const {symbolic} = declaration.scope;
      if (claim.parameters.length || (symbolic ? claim.annotationKind !== undefined : claim.annotationKind !== "point")) {
        return invalid(symbolic ? "A symbolic state domain must be a parameterless declaration"
          : "Finite model verification requires a parameterless point contract",declaration.claim);
      }
      if (symbolic) {
        for (const [reference,arity] of [[symbolic.initial,1],[symbolic.next,2],[symbolic.terminal,1]] as const) {
          if (!reference) continue;
          const predicate = compile(reference);
          if (predicate.kind !== "formed") return predicate;
          if (predicate.parameters.length !== arity || !predicate.truthDomain) {
            return invalid(`A symbolic model predicate must take ${arity} state values and return truth`,reference);
          }
        }
      }
      const monitor = declaration.mode === "precedence" || declaration.mode === "neverAfter" || declaration.mode === "atMostOnce";
      const predicateReferences = declaration.mode === "leadsTo" ? [declaration.trigger,declaration.response]
        : declaration.mode === "reachability" ? [declaration.target]
        : declaration.mode === "precedence" || declaration.mode === "neverAfter" ? [declaration.first,declaration.second]
        : declaration.mode === "atMostOnce" ? [declaration.first] : [];
      const key = declaration.scope.key;
      if (monitor !== Boolean(key)) return invalid("Event monitors require a correlation key",declaration.scope.settings);
      if (key) {
        const point = compile(key);
        if (point.kind !== "formed") return point;
        if (point.parameters.length !== 1 || point.annotationKind !== "point" ||
            !point.resultSort || !["Int","String","Bool"].includes(point.resultSort)) {
          return invalid("A correlation key must take one event and return an integer, string or boolean point",key);
        }
      }
      for (const reference of predicateReferences) {
        const predicate = compile(reference);
        if (predicate.kind !== "formed") return predicate;
        if (predicate.parameters.length !== 1 || !predicate.truthDomain) {
          return invalid("A model predicate must take one value and return truth",reference);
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
