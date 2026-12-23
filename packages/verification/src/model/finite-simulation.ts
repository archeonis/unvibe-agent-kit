import { CollectionPoint, compileDeclaration, findAstDeclaration, pointKey, RecordPoint, type EvaluationScope,
  type FormedDeclaration, type Point, type QuotedPoint, type ResolvedModel } from "@archeonis/unvibe-language";
import { behaviorSource } from "../refinement/concrete-model.ts";
import { InvalidEvidence, type FiniteGraph } from "./finite-safety.ts";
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

export function simulation(model: ResolvedModel, mapping: FormedDeclaration, scope: EvaluationScope | undefined,
  requireProgress: boolean, charge: () => void) {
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
  const allowed = new Set(items(data.gluing).map(pointKey));
  const edges = new Map(items(fields(data.concrete).edges).map(edge=>[pointKey(edge),edge]));
  const stateIndex = new Map(concrete.nodes.map((value,index)=>[pointKey(value),index]));
  function declaration(name: string) {
    charge();
    const previous = declarations.get(name);
    if (previous) return previous;
    const result = compileDeclaration(spec,JSON.stringify(["Behavior",name]),specialized,scope);
    if (result.kind !== "formed") throw new ModelUnavailable(result.reason);
    declarations.set(name,result);
    return result;
  }
  return {
    generate: ()=>contracted(declaration("GreatestSimulation"),[...quotes,point]),
    check(witness: Point) {
      const pairs = items(witness);
      const abstract = graph(data.abstract);
      function reachable(graph: FiniteGraph) {
        const reached = new Set(graph.starting), queue = [...reached];
        for (const source of queue) for (const {target} of graph.outgoing[source]) {
          charge();
          if (!reached.has(target)) {
            reached.add(target);
            queue.push(target);
          }
        }
        return new Set([...reached].map(index=>pointKey(graph.nodes[index])));
      }
      const concreteReach = reachable(concrete), abstractReach = reachable(abstract);
      const abstractByConcrete = new Map<string,Point[]>();
      for (const pair of pairs) {
        charge();
        if (!allowed.has(pointKey(pair))) throw new InvalidEvidence("Simulation pair is outside the declared gluing");
        const {first,second} = fields(pair);
        const key = pointKey(first);
        if (!concreteReach.has(key) || !abstractReach.has(pointKey(second))) {
          throw new InvalidEvidence("Simulation pair is outside the reachable model states");
        }
        const existing = abstractByConcrete.get(key);
        if (existing) existing.push(second);
        else abstractByConcrete.set(key,[second]);
      }
      for (const pair of pairs) {
        const {first,second} = fields(pair);
        for (const edge of concrete.outgoing[stateIndex.get(pointKey(first))!]) {
          charge();
          const candidates = abstractByConcrete.get(pointKey(concrete.nodes[edge.target])) ?? [];
          if (!candidates.some((target)=>truth(declaration("Match"),[...quotes,point,edges.get(edge.id)!,second,target]))) {
            throw new InvalidEvidence(`Simulation lacks a weak match for edge ${edge.id} from pair ${pointKey(pair)}`);
          }
        }
      }
      for (const name of ["InitialCorrespondence","ExternalInitialPreserved","InputsPreserved","TerminalCorrespondence"]) {
        if (!truth(declaration(name),[...quotes,point,witness])) throw new InvalidEvidence("Simulation violates "+name);
      }
      const concreteQuotes = quotes.slice(0,4);
      for (const name of requireProgress ? ["NoSilentDivergence","DeadlockFree"] : ["NoSilentDivergence"]) {
        const result = compileDeclaration(spec,JSON.stringify(["Behavior",name]),new Map(concreteQuotes.map((value,index)=>[index,value])),scope);
        if (result.kind !== "formed") throw new ModelUnavailable(result.reason);
        if (!truth(result,[...concreteQuotes,data.concrete])) throw new InvalidEvidence("Simulation violates "+name);
      }
    },
  };
}
