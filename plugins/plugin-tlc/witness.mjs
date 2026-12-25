export class InvalidWitness extends Error {}

function stateIndex(graph, value) {
  const index = graph.states.indexOf(value);
  if (index < 0) throw new InvalidWitness("Witness refers to a state outside the model");
  return index;
}

export function readWitness(graph, wire, host) {
  try {
    const value = host.decodeValue(wire);
    const closed = host.readSet(value);
    if (closed) return {kind:"closed",states:closed.map(state => stateIndex(graph,host.encodeValue(state)))};
    const states = host.readSet(host.readRecord(value)?.states);
    if (!states) throw new InvalidWitness("Expected a closed set or exact reachable-state record");
    return {kind:"reachable",states:states.map(row => {
      const {state,depth,parent} = host.readRecord(row) ?? {};
      if (typeof depth !== "bigint" || depth < 0n || depth > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new InvalidWitness("Expected a nonnegative witness depth");
      }
      return {state:stateIndex(graph,host.encodeValue(state)),depth:Number(depth),
        ...(parent === undefined ? {} : {parent:stateIndex(graph,host.encodeValue(parent))})};
    })};
  } catch (error) {
    throw new InvalidWitness(error.message);
  }
}

export function checkSafetyWitness(graph, scope, proof, accepted, charge) {
  const exact = proof.kind === "reachable";
  if (!exact && scope.kind !== "finite") throw new InvalidWitness("A closed state set requires a finite scope");
  const limit = scope.kind === "depth" ? scope.maxSteps : Infinity;
  const states = new Map();
  for (const row of proof.states) {
    charge(1);
    const state = exact ? row.state : row;
    if (graph.states[state] === undefined || states.has(state)) throw new InvalidWitness("Invalid or repeated witness state");
    if (exact && row.depth > limit) throw new InvalidWitness("Witness state is outside the selected depth");
    if (!accepted.has(state)) throw new InvalidWitness("Witness contains an unsafe state");
    states.set(state, exact ? row : {depth:0});
  }
  const initial = new Set(graph.initial);
  for (const state of initial) {
    if (states.get(state)?.depth !== 0) throw new InvalidWitness("Witness is missing an initial state at depth zero");
  }
  if (exact) {
    const links = new Set(graph.transitions.map(({from,to}) => from + "/" + to));
    for (const [state,{depth,parent}] of states) {
      if (depth === 0 ? !initial.has(state) || parent !== undefined
        : states.get(parent)?.depth !== depth - 1 || !links.has(parent + "/" + state)) {
        throw new InvalidWitness("Witness state must have a parent at the preceding depth or be an initial state");
      }
    }
  }
  for (const {from,to} of graph.transitions) {
    charge(1);
    const source = states.get(from);
    if (!source || source.depth >= limit) continue;
    const target = states.get(to);
    if (!target || exact && target.depth > source.depth + 1) {
      throw new InvalidWitness("Witness omits an enabled successor at its required depth");
    }
  }
  return proof;
}

export function recheckTrace(graph, scope, claim, proof, accepted, temporal, charge, monitor) {
  if (!Array.isArray(proof.states) || !proof.states.length || !Array.isArray(proof.transitions)) throw new InvalidWitness("Expected a trace with transition identities");
  const states = Array.from(proof.states,value => stateIndex(graph,value));
  const loop = proof.loopStart;
  if (!graph.initial.includes(states[0]) || Boolean(temporal) !== (loop !== undefined) ||
      scope.kind === "depth" && states.length - 1 > scope.maxSteps) {
    throw new InvalidWitness("Trace does not start in the model or fit the selected scope");
  }
  const edges = new Map(graph.transitions.map(edge => [edge.id,edge]));
  const targets = [...states.slice(1),...(temporal ? [states[loop]] : [])];
  if (targets.length !== proof.transitions.length) throw new InvalidWitness("Trace length and transition count differ");
  const selected = Array.from(proof.transitions,(id,index) => {
    charge(1);
    if (id === null && temporal && states[index] === targets[index]) return null;
    const edge = edges.get(id);
    if (edge?.from !== states[index] || edge?.to !== targets[index]) throw new InvalidWitness("Trace has an invalid transition");
    return edge;
  });
  if (!temporal) {
    if (monitor) {
      if (!monitor.violates(selected)) throw new InvalidWitness("Trace does not violate the event rule");
      return proof;
    }
    if (accepted.has(states.at(-1))) throw new InvalidWitness(claim.property.kind === "reachability"
      ? "Trace does not end at a target state" : "Trace ends at a safe state");
    return proof;
  }
  if (!Number.isSafeInteger(loop) || loop < 0 || loop >= states.length) throw new InvalidWitness("Invalid temporal loop");
  const cycle = states.slice(loop);
  const taken = selected.slice(loop).filter(Boolean);
  for (const {kind, enabled, actions} of temporal.fairness) {
    const mustOccur = kind === "weak" ? cycle.every(state => enabled.has(state)) : cycle.some(state => enabled.has(state));
    if (mustOccur && !taken.some(({id}) => actions.has(id))) throw new InvalidWitness("Trace violates the selected fairness assumptions");
  }
  if (claim.property.kind === "leads-to") {
    const {trigger,response} = temporal;
    const fails = states.some((state,index) => trigger.has(state) &&
      !states.slice(Math.min(index,loop)).some(candidate => response.has(candidate)));
    if (!fails) throw new InvalidWitness("Trace has no unanswered trigger");
  } else if (cycle.some(state => accepted.has(state)) ||
      claim.property.kind === "no-silent-divergence" && taken.some(edge => edge.event.kind === "visible")) {
    throw new InvalidWitness("Trace does not violate the selected progress claim");
  }
  return proof;
}

export function readReachableDump(text) {
  const rows = new Map();
  for (const block of text.split(/(?:^|\n)State \d+:[^\n]*\n/u).slice(1)) {
    const fields = Object.fromEntries([...block.matchAll(/^(?:\/\\ )?(s|depth|edgeId) = (\d+)\r?$/gm)]
      .map(([,name,value]) => [name,Number(value)]));
    if (fields.s === undefined || fields.depth === undefined || fields.edgeId === undefined) {
      throw new TypeError("TLC reachable-state dump is missing state, depth or edge identity");
    }
    const previous = rows.get(fields.s);
    if (!previous || fields.depth < previous.depth) rows.set(fields.s,{state:fields.s,depth:fields.depth,edge:fields.edgeId-1});
  }
  if (!rows.size) throw new TypeError("TLC reachable-state dump did not contain any state");
  return [...rows.values()].sort((a,b) => a.state-b.state);
}
