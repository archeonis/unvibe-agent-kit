import { CollectionPoint, compileDeclaration, findAstDeclaration, pointKey, RecordPoint, setPoint, type EvaluationScope,
  type FormedDeclaration, type Point, type QuotedPoint, type ResolvedModel } from "@archeonis/unvibe-language";
import { behaviorSource } from "../refinement/concrete-model.ts";
export class InvalidEvidence extends Error {}
import { graph } from "./lts.ts";

export function fields(value: Point | undefined) {
  if (!(value instanceof RecordPoint)) throw new InvalidEvidence("Expected a record point");
  return value.fields;
}

export function items(value: Point | undefined) {
  if (!(value instanceof CollectionPoint) || value.sort !== "Set") throw new InvalidEvidence("Expected a set point");
  return value.items;
}

export class ModelUnavailable extends Error {}

export function contracted(declaration: FormedDeclaration, args: readonly Point[] = []) {
  const result = declaration.verifyAnnotation(args);
  if (result.kind !== "contract") throw new ModelUnavailable(result.reason);
  if (!result.satisfied || result.observation === undefined) throw new InvalidEvidence("The point does not satisfy its declared contract");
  return result.observation;
}
export function truth(declaration: FormedDeclaration, args: readonly Point[]) {
  const result = declaration.truth(args);
  if (result.kind === "evaluation-error" || result.kind === "invalid-model") throw new InvalidEvidence(result.reason);
  if (result.kind !== "truth") throw new ModelUnavailable(result.reason);
  return result.value;
}

function simulationInput(model: ResolvedModel, mapping: FormedDeclaration, scope: EvaluationScope | undefined,
  charge: () => void) {
  const spec = model.specification;
  const mapped = JSON.stringify(["Behavior","MappedRefinement"]);
  const type = mapping.resultApplication([],[mapped]);
  if (type.kind !== "result-application" || type.application?.declarationId !== mapped ||
      findAstDeclaration(spec,mapped)?.span.file !== behaviorSource) {
    throw new InvalidEvidence("Expected a point of the bundled Behavior.MappedRefinement");
  }
  const quotes = type.application.args as readonly QuotedPoint[];
  const specialized = new Map(quotes.map((value,index)=>[index,value]));
  const declarations = new Map<string,FormedDeclaration>();
  const point = contracted(mapping), data = fields(point);
  const concrete = graph(data.concrete);
  const edges = new Map(items(fields(data.concrete).edges).map(edge=>[pointKey(edge),edge]));
  function declaration(name: string) {
    charge();
    const previous = declarations.get(name);
    if (previous) return previous;
    const result = compileDeclaration(spec,JSON.stringify(["Behavior",name]),specialized,scope);
    if (result.kind !== "formed") throw new ModelUnavailable(result.reason);
    declarations.set(name,result);
    return result;
  }
  return { quotes, point, data, concrete, edges, declaration };
}

export function projectSimulation(model: ResolvedModel, mapping: FormedDeclaration, scope: EvaluationScope | undefined,
  charge: () => void) {
  const { quotes, point, data, concrete, edges, declaration } = simulationInput(model,mapping,scope,charge);
  const abstract = graph(data.abstract);
  function reachable(side: "concrete" | "abstract") {
    const types = side === "concrete" ? quotes.slice(0,4) : quotes.slice(4);
    const result = compileDeclaration(model.specification,JSON.stringify(["Behavior","ReachableStates"]),
      new Map(types.map((value,index)=>[index,value])),scope);
    if (result.kind !== "formed") throw new ModelUnavailable(result.reason);
    return new Set(items(contracted(result,[...types,data[side]])).map(pointKey));
  }
  const cr = reachable("concrete"), ar = reachable("abstract");
  const pairPoints = items(data.gluing).filter((value) => {
    charge();
    const {first,second} = fields(value);
    return cr.has(pointKey(first)) && ar.has(pointKey(second));
  });
  const required = new Set(items(data.requiredInitial).map(pointKey));
  const concreteInitial = new Set(concrete.starting.map((index)=>pointKey(concrete.nodes[index])));
  const abstractInitial = new Set(abstract.starting.map((index)=>pointKey(abstract.nodes[index])));
  const decoded = pairPoints.map(value => fields(value));
  const concreteIndex = new Map(concrete.nodes.map((state,index) => [pointKey(state),index]));
  const abstractIndex = new Map(abstract.nodes.map((state,index) => [pointKey(state),index]));
  const byConcrete = new Map<string,number[]>();
  decoded.forEach(({first},index) => {
    const key = pointKey(first);
    const matches = byConcrete.get(key) ?? [];
    matches.push(index);
    byConcrete.set(key,matches);
  });
  const pairs = pairPoints.map((value,index) => {
    const {first,second} = decoded[index];
    const c = concreteIndex.get(pointKey(first))!;
    const a = abstractIndex.get(pointKey(second))!;
    const admitted = ["InputsPreserved","TerminalCorrespondence"].every(name =>
      truth(declaration(name),[...quotes,point,setPoint([value])]));
    const matches = concrete.outgoing[c].map(edge =>
      (byConcrete.get(pointKey(concrete.nodes[edge.target])) ?? []).filter(candidate =>
        truth(declaration("Match"),[...quotes,point,edges.get(edge.id)!,second,decoded[candidate].second])));
    return { concrete:c, abstract:a, admitted, matches };
  });
  const coverage = [
    ...[...concreteInitial].map(key => (byConcrete.get(key) ?? []).filter(index => abstractInitial.has(pointKey(decoded[index].second)))),
    ...[...required].map(key => decoded.flatMap(({first,second},index) =>
      concreteInitial.has(pointKey(first)) && pointKey(second) === key ? [index] : [])),
  ];
  return { concrete, abstract, pairs, coverage };
}
