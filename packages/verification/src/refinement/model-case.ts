import type { ModelTrace, ModelTransitionGraph, ModelWitness } from "@archeonis/unvibe-plugin-api";
import type { graph } from "../model/lts.ts";
import { InvalidEvidence, ModelUnavailable } from "../model/simulation-projection.ts";
import { encodeBehaviorGraph, projectModelTrace } from "./model-trace.ts";
import type { Verifier } from "./verifier-kernel.ts";

export type ModelPathCase = Readonly<{kind:"trace";model:string;behavior:string;symbolic:boolean;proof:ModelTrace;verifier:Verifier}>;
export type ModelAssignmentCase = Readonly<{kind:"assignment";model:string;domain:string;
  proof:Extract<ModelWitness,{kind:"assignment"}>;verifier:Verifier}>;
export type ModelCaseSource = ModelPathCase | ModelAssignmentCase;

function uniqueEdges(graph:ModelTransitionGraph, path:ModelTrace) {
  if (graph.transitions.length + path.states.length > 500_000) throw new ModelUnavailable("The model case exceeded its path work limit");
  const index = new Map(graph.states.map((wire,id)=>[wire,id]));
  const states = path.states.map(wire=>index.get(wire));
  if (states.some(id=>id === undefined) || !graph.initial.includes(states[0]!)) {
    throw new InvalidEvidence("The saved path starts outside the concrete behavior or contains an unknown state");
  }
  const routes = new Map<string,number|null>();
  for (const {from,to,id} of graph.transitions) {
    const key = `${from}:${to}`;
    routes.set(key,routes.has(key) ? null : id);
  }
  return path.transitions.map((_,position)=>{
    const id = routes.get(`${states[position]}:${states[position+1]}`);
    if (id === undefined) throw new InvalidEvidence("The selected behavior does not contain a path step");
    return id;
  });
}

export function readModelCase(behavior: ReturnType<typeof graph>, {proof,symbolic}:ModelPathCase) {
  if (proof.loopStart !== undefined || !proof.transitions.length) return undefined;
  const transitions = encodeBehaviorGraph(behavior);
  const edges = symbolic ? uniqueEdges(transitions,proof) : projectModelTrace(transitions,proof).transitions ?? [];
  const events = edges.flatMap(id=>{
    if (id === null) return [];
    const event = transitions.transitions[id].event;
    return event.kind === "visible" && event.direction === "input" ? [event] : [];
  });
  if (events.length !== proof.transitions.length) return undefined;
  return {states:proof.states,events};
}
