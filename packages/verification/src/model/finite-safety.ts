import type { graph } from "./lts.ts";

export type FiniteGraph = ReturnType<typeof graph>;
type Link = Readonly<{ from: number; edge: number }>;
type Reach = Readonly<{ state: number; depth: number; parent?: Link }>;
export type SafetyEvidence =
  | { kind: "closed"; states: number[] }
  | { kind: "reachable"; states: Reach[] }
  | { kind: "violation"; start: number; steps: Link[] };

export class InvalidEvidence extends Error {}

export function traverse(graph: FiniteGraph, maxSteps: number, safe: (state: number) => boolean, charge: () => void): SafetyEvidence {
  const traces = graph.starting.map((state): Reach=>({state,depth:0}));
  const known = new Map(traces.map((item)=>[item.state,item]));
  for (const visit of traces) {
    charge();
    if (!safe(visit.state)) {
      const steps: Link[] = [];
      let cursor = visit;
      while (cursor.parent) {
        steps.push(cursor.parent);
        cursor = known.get(cursor.parent.from)!;
      }
      return {kind:"violation",start:cursor.state,steps:steps.reverse()};
    }
    if (visit.depth >= maxSteps) continue;
    for (const [edge,{target}] of graph.outgoing[visit.state].entries()) {
      charge();
      if (known.has(target)) continue;
      const next = {state:target,depth:visit.depth+1,parent:{from:visit.state,edge}};
      known.set(target,next);
      traces.push(next);
    }
  }
  return {kind:"reachable",states:traces};
}

export function checkSafety(graph: FiniteGraph, maxSteps: number, safe: (state: number) => boolean,
  evidence: SafetyEvidence, charge: () => void) {
  function state(index: number) {
    if (!Number.isSafeInteger(index) || graph.nodes[index] === undefined) throw new InvalidEvidence("State is outside the model");
    return index;
  }
  function follow(link: Link) {
    charge();
    state(link.from);
    const edge = Number.isSafeInteger(link.edge) ? graph.outgoing[link.from][link.edge] : undefined;
    if (!edge) throw new InvalidEvidence("Path contains an unknown edge");
    return edge.target;
  }
  const initial = new Set(graph.starting);
  if (evidence.kind === "violation") {
    let last = state(evidence.start);
    if (!initial.has(last)) throw new InvalidEvidence("Violation path must start in an initial state");
    if (evidence.steps.length > maxSteps) throw new InvalidEvidence("Violation path exceeds the selected depth");
    for (const step of evidence.steps) {
      if (step.from !== last) throw new InvalidEvidence("Violation path is disconnected");
      last = follow(step);
    }
    if (safe(last)) throw new InvalidEvidence("Violation path ends in a safe state");
    return "refuted" as const;
  }
  if (evidence.kind === "closed" && Number.isFinite(maxSteps)) {
    throw new InvalidEvidence("Depth-bounded witnesses must include distances and parents");
  }
  const distances = new Map<number,number>();
  const entries = evidence.kind === "closed" ? evidence.states.map((state)=>({state,depth:0})) : evidence.states;
  for (const item of entries) {
    charge();
    state(item.state);
    if (distances.has(item.state)) throw new InvalidEvidence("Duplicate state in witness");
    if (!Number.isSafeInteger(item.depth) || item.depth < 0 || item.depth > maxSteps) throw new InvalidEvidence("Invalid witness depth");
    if (!safe(item.state)) throw new InvalidEvidence("Witness contains a state that violates the invariant");
    distances.set(item.state,item.depth);
  }
  if ([...initial].some((start)=>distances.get(start) !== 0)) throw new InvalidEvidence("Witness omits an initial state at depth zero");
  if (evidence.kind === "reachable") for (const item of evidence.states) {
    if (item.depth === 0) {
      if (item.parent || !initial.has(item.state)) throw new InvalidEvidence("Depth zero witness state is not a root");
    } else if (!item.parent || distances.get(item.parent.from) !== item.depth-1 || follow(item.parent) !== item.state) {
      throw new InvalidEvidence("Witness parent must be an edge from the preceding depth");
    }
  }
  for (const [source,depth] of distances) {
    if (depth >= maxSteps) continue;
    for (const edge of graph.outgoing[source]) {
      charge();
      if ((distances.get(edge.target) ?? Infinity) > depth+1) throw new InvalidEvidence("Witness omits an enabled successor at the required depth");
    }
  }
  return "passed" as const;
}
