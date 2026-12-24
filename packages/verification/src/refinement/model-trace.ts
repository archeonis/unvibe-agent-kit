import { createHash } from "node:crypto";
import { encodePoint } from "@archeonis/unvibe-language";
import type { ModelTrace, ModelTransition, ModelTransitionGraph, ModelWitness } from "@archeonis/unvibe-plugin-api";
import { InvalidEvidence, ModelUnavailable } from "../model/simulation-projection.ts";
import type { graph } from "../model/lts.ts";

type ProjectedTrace = Extract<ModelWitness,{kind:"trace"}>;

export function encodeBehaviorGraph(behavior: ReturnType<typeof graph>): ModelTransitionGraph {
  let id = 0;
  return {
    states:behavior.nodes.map(encodePoint),initial:behavior.starting,terminal:[...behavior.terminal],
    transitions:behavior.outgoing.flatMap((edges,from)=>edges.map(({target,input,visible})=>({
      id:id++,from,to:target,event:visible ? {kind:"visible",direction:input ? "input" : "output",
        label:encodePoint(visible.label),input:encodePoint(visible.input),output:encodePoint(visible.output)} : {kind:"silent"},
    }))),
  };
}

function identity(graph: ModelTransitionGraph, edge: ModelTransition) {
  const { event } = edge;
  const label = event.kind === "silent" ? [event.kind] : [event.kind,event.direction,event.label,event.input,event.output];
  return createHash("sha256").update(JSON.stringify([graph.states[edge.from],graph.states[edge.to],label])).digest("hex");
}

function path<T extends string | number,U extends string | number>(
  graph: ModelTransitionGraph,
  trace: { states: readonly string[]; transitions: readonly (T | null)[]; loopStart?: number },
  indexEdge: (id: T, source: string, target: string) => U | undefined,
) {
  const {states,transitions,loopStart} = trace;
  if (!Array.isArray(states) || !states.length || Array.from(states).some(state=>typeof state !== "string") ||
      !Array.isArray(transitions) || !graph.initial.some(index => graph.states[index] === states[0]) ||
      loopStart !== undefined && (!Number.isSafeInteger(loopStart) || loopStart < 0 || loopStart >= states.length) ||
      transitions.length !== states.length - Number(loopStart === undefined)) {
    throw new InvalidEvidence("Invalid initial state or shape of the model path");
  }
  return Array.from(transitions,(id,index) => {
    const source = states[index];
    const target = states[index+1] ?? states[loopStart!];
    if (id === null) {
      if (source !== target) throw new InvalidEvidence("A stutter must keep the same state");
      return null;
    }
    const found = indexEdge(id,source,target);
    if (found === undefined) throw new InvalidEvidence("The model path does not identify a unique transition");
    return found;
  });
}

function indexes(graph: ModelTransitionGraph, steps: number, limit: number) {
  if (graph.transitions.length + steps > limit) throw new ModelUnavailable("Model path exceeded its work limit");
  const numeric = new Map<number,{edge:ModelTransition;key:string}>();
  const semantic = new Map<string,ModelTransition | null>();
  for (const edge of graph.transitions) {
    const key = identity(graph,edge);
    numeric.set(edge.id,{edge,key});
    semantic.set(key,semantic.has(key) ? null : edge);
  }
  function between(edge: ModelTransition | null | undefined, source: string, target: string) {
    return !!edge && graph.states[edge.from] === source && graph.states[edge.to] === target;
  }
  return {numeric,semantic,between};
}

export function portableModelTrace(graph: ModelTransitionGraph, trace: ProjectedTrace, limit = 500_000): ModelTrace | undefined {
  if (!trace.transitions) return undefined;
  const {numeric,semantic,between} = indexes(graph,trace.transitions.length,limit);
  let ambiguous = false;
  const transitions = path(graph,{...trace,transitions:trace.transitions},(id,source,target) => {
    const entry = numeric.get(id);
    if (!entry || !between(entry.edge,source,target)) return undefined;
    if (!semantic.get(entry.key)) ambiguous = true;
    return entry.key;
  });
  return ambiguous ? undefined : {...trace,transitions};
}

export function projectModelTrace(graph: ModelTransitionGraph, trace: ModelTrace, limit = 500_000): ProjectedTrace {
  const {semantic,between} = indexes(graph,trace.transitions.length,limit);
  return {...trace,transitions:path(graph,trace,(id,source,target) => {
    const edge = semantic.get(id);
    return edge && between(edge,source,target) ? edge.id : undefined;
  })};
}
