import { createHash } from "node:crypto";
import type { ModelTrace, ModelTransition, ModelTransitionGraph, ModelWitness } from "@archeonis/unvibe-plugin-api";
import { InvalidEvidence } from "../model/simulation-projection.ts";

type ProjectedTrace = Extract<ModelWitness,{kind:"trace"}>;

function identity(graph: ModelTransitionGraph, edge: ModelTransition) {
  const { event } = edge;
  const label = event.kind === "silent" ? [event.kind] : [event.kind,event.direction,event.label,event.input,event.output];
  return createHash("sha256").update(JSON.stringify([graph.states[edge.from],graph.states[edge.to],label])).digest("hex");
}

function path<T extends string | number,U extends string | number>(
  graph: ModelTransitionGraph,
  trace: { states: readonly string[]; transitions: readonly (T | null)[]; loopStart?: number },
  matches: (edge: ModelTransition, id: T) => boolean,
  convert: (edge: ModelTransition) => U,
) {
  const {states,transitions,loopStart} = trace;
  if (!states.length || !graph.initial.some(index => graph.states[index] === states[0]) ||
      loopStart !== undefined && (!Number.isSafeInteger(loopStart) || loopStart < 0 || loopStart >= states.length) ||
      transitions.length !== states.length - Number(loopStart === undefined)) {
    throw new InvalidEvidence("Invalid initial state or shape of the model path");
  }
  const bySource = new Map<string,ModelTransition[]>();
  for (const edge of graph.transitions) {
    const source = graph.states[edge.from];
    const outgoing = bySource.get(source) ?? [];
    outgoing.push(edge);
    bySource.set(source,outgoing);
  }
  return transitions.map((id,index) => {
    const source = states[index];
    const target = states[index+1] ?? states[loopStart!];
    if (id === null) {
      if (source !== target) throw new InvalidEvidence("A stutter must keep the same state");
      return null;
    }
    const edges = (bySource.get(source) ?? []).filter(edge => graph.states[edge.to] === target && matches(edge,id));
    if (edges.length !== 1) throw new InvalidEvidence("The model path does not identify a unique transition");
    return convert(edges[0]);
  });
}

export function portableModelTrace(graph: ModelTransitionGraph, trace: ProjectedTrace): ModelTrace | undefined {
  if (!trace.transitions) return undefined;
  const transitions = path(graph,{...trace,transitions:trace.transitions},(edge,id) => edge.id === id,edge => identity(graph,edge));
  const portable = {...trace,transitions};
  try { projectModelTrace(graph,portable); }
  catch (error) {
    if (error instanceof InvalidEvidence) return undefined;
    throw error;
  }
  return portable;
}

export function projectModelTrace(graph: ModelTransitionGraph, trace: ModelTrace): ProjectedTrace {
  return {...trace,transitions:path(graph,trace,(edge,id) => identity(graph,edge) === id,edge => edge.id)};
}
