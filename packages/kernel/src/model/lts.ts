import { CollectionPoint, RecordPoint, VariantPoint, pointKey, pointsEqual, unit, type Point } from "@archeonis/unvibe-language";
import { OracleError } from "../specification/point-oracle.ts";
import type { ModelCommand } from "../model.ts";
import type { ModelEdge } from "./coverage.ts";

function requireRecord(value: Point | undefined): RecordPoint["fields"] {
  if (!(value instanceof RecordPoint)) throw new OracleError("Expected an LTS record");
  return value.fields;
}
function requireSet(value: Point | undefined): readonly Point[] {
  if (!(value instanceof CollectionPoint) || value.sort !== "Set") throw new OracleError("Expected an LTS set");
  return value.items;
}
export const sameCommand = (a: ModelCommand, b: ModelCommand) => pointsEqual(a.label, b.label) && pointsEqual(a.input, b.input);

export class ModelGraphBudgetError extends OracleError {}

export function graph(value: Point) {
  const model = requireRecord(value);
  const nodes = requireSet(model.nodes), inputLabels = requireSet(model.inputLabels), labels = requireSet(model.labels), edges = requireSet(model.edges);
  if (nodes.length > 2000 || edges.length > 10_000) throw new ModelGraphBudgetError("LTS size exceeds the model testing budget");
  const nodeKeys = new Map(nodes.map((node,index)=>[pointKey(node),index]));
  const nodeId = (point: Point) => {
    const index = nodeKeys.get(pointKey(point));
    if (index === undefined) throw new OracleError("LTS edge or state set references an undeclared node");
    return index;
  };
  const initial = requireSet(model.initial).map(nodeId);
  const terminal = new Set(requireSet(model.terminal).map(nodeId));
  if (!initial.length || inputLabels.some((label) => !labels.some((known) => pointsEqual(known, label)))) throw new OracleError("Invalid LTS initial states or input labels");
  const outgoing: ModelEdge[][] = nodes.map(() => []);
  for (const value of edges) {
    const { source, target, observation } = requireRecord(value);
    if (!(observation instanceof VariantPoint)) throw new OracleError("Expected an LTS observation variant");
    const from = nodeId(source), to = nodeId(target);
    if (observation.tag === "Tau" && observation.payload === unit) outgoing[from].push({ id: pointKey(value), target: to, input: false });
    else if (observation.tag === "Visible") {
      const { label, input, output } = requireRecord(observation.payload);
      if (label === undefined || input === undefined || output === undefined || !labels.some((known) => pointsEqual(known, label))) throw new OracleError("Invalid visible LTS edge");
      outgoing[from].push({ id: pointKey(value), target: to, visible: { label, input, output }, input: inputLabels.some((known) => pointsEqual(known, label)) });
    } else throw new OracleError("Invalid LTS observation tag or payload");
  }
  const closure = (states: Iterable<number>): Set<number> => {
    const reached = new Set(states), pending = [...reached];
    while (pending.length) for (const edge of outgoing[pending.pop()!]) {
      if (!edge.visible && !reached.has(edge.target)) { reached.add(edge.target); pending.push(edge.target); }
    }
    return reached;
  };
  return { nodes, outgoing, closure, starting: initial, terminal, initial: closure(initial) };
}
