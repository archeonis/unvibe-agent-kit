import { projectMonitor } from "./monitor.mjs";

export class Unsupported extends Error {}
export class Unavailable extends Error {}

const and = " /\\ ";
const or = " \\/ ";
const set = (values) => "{" + values.join(", ") + "}";
const member = (expression, values) => expression + " \\in " + set(values);
const step = ({ from, to }) => ["s = " + from, "s' = " + to];

export function translate({ scope, claim }, host) {
  if (claim.kind !== "behavior" || claim.system.kind === "symbolic") {
    throw new Unsupported("TLC currently requires a projected Behavior model");
  }
  const leadsTo = claim.property.kind === "leads-to";
  const silentDivergence = claim.property.kind === "no-silent-divergence";
  const preterminalCycles = claim.property.kind === "no-preterminal-cycles";
  const progress = silentDivergence || preterminalCycles;
  const temporal = leadsTo || progress;
  const safety = claim.property.kind === "invariant";
  const reachability = claim.property.kind === "reachability";
  const bounded = scope.kind === "depth";
  const trackDepth = bounded || safety;
  if (scope.bounds?.length || (temporal && bounded) || (!leadsTo && claim.fairness?.length)) {
    throw new Unsupported("TLC requires a complete finite graph for temporal claims and fairness");
  }
  const projected = host.readBehavior(claim.system.declaration, claim.system.kind === "simulation-concrete" ? claim.system.kind : undefined);
  if (projected.status !== "available") throw new Unavailable(projected.reason);
  const graph = projected.value;
  const budget = scope.workLimit ?? 500_000;
  let work = 0;
  function charge(count) {
    work += count;
    if (work > budget) throw new Unavailable("TLC projection exceeded the selected model work limit");
  }
  charge(graph.states.length + graph.transitions.length);
  const terminal = new Set(graph.terminal);
  const edges = progress ? graph.transitions.filter(({from}) => !terminal.has(from)) : graph.transitions;
  const outgoing = new Set(edges.map(({ from }) => from));
  const monitor = projectMonitor(claim.property,edges,host,charge,reason=>new Unavailable(reason));
  const module = [
    "---- MODULE UnvibeModel ----",
    "EXTENDS Naturals",
    "VARIABLE " + (trackDepth ? "s, edgeId, depth" : temporal ? "s, edgeId, tick" : "s, edgeId") + (monitor ? ", seen, bad" : ""),
    "Init == " + member("s", graph.initial) + and + "edgeId = 0" + (temporal ? and + "tick = FALSE" : trackDepth ? and + "depth = 0" : "") +
      (monitor ? and + "seen = {}" + and + "bad = FALSE" : ""),
  ];
  const extra = temporal ? ["tick' = ~tick"] : trackDepth ? [...(bounded ? ["depth < " + scope.maxSteps] : []), "depth' = depth + 1"] : [];
  function action(edges) {
    return edges.length ? edges.map((edge) => "(" + [...step(edge), "edgeId' = " + (edge.id + 1), ...extra,
      ...(monitor?.update(edge) ?? [])].join(and) + ")").join(or) : "(FALSE" + and + "s' = s" + and + "edgeId' = edgeId" +
      (temporal ? and + "tick' = tick" : trackDepth ? and + "depth' = depth" : "") +
      (monitor ? and + "seen' = seen" + and + "bad' = bad" : "") + ")";
  }
  module.push("Next == " + action(edges));
  function holds(predicate, values) {
    charge(1);
    const result = host.evaluateTruth(predicate, values);
    if (result.status !== "available") throw new Unavailable(result.reason);
    return result.value;
  }
  const statesWhere = (predicate) => graph.states.flatMap((state, index) => holds(predicate, [state]) ? [index] : []);
  const config = ["CHECK_DEADLOCK FALSE"];
  let conditions;
  let accepted = new Set();
  if (temporal) {
    const fairness = [];
    conditions = {fairness:[]};
    if ((claim.stuttering ?? "terminal") === "terminal") {
      // Prevent an infinite implicit pause while an actual transition is enabled
      // at a nonterminal state. Finite implicit pauses preserve leads-to.
      module.push("ProgressStep == (s \\notin " + set(graph.terminal) + ")" + and + "Next");
      fairness.push("WF_<<s, edgeId, tick>>(ProgressStep)");
      const actions = edges.filter(({from}) => !terminal.has(from));
      conditions.fairness.push({kind:"weak",enabled:new Set(actions.map(({from})=>from)),actions:new Set(actions.map(({id})=>id))});
    }
    for (const [index, condition] of (claim.fairness ?? []).entries()) {
      const name = "Fair" + index;
      const actions = edges.filter(({ from, to }) => holds(condition.action, [graph.states[from], graph.states[to]]));
      conditions.fairness.push({kind:condition.kind,enabled:new Set(actions.map(({from})=>from)),actions:new Set(actions.map(({id})=>id))});
      module.push(name + " == " + action(actions));
      fairness.push((condition.kind === "weak" ? "WF_" : "SF_") + "<<s, edgeId, tick>>(" + name + ")");
    }
    module.push("Spec == " + ["Init", "[][Next]_<<s, edgeId, tick>>", ...fairness].join(and));
    if (leadsTo) {
      const trigger = statesWhere(claim.property.trigger), response = statesWhere(claim.property.response);
      conditions.trigger = new Set(trigger);
      conditions.response = new Set(response);
      module.push("Claim == (" + member("s", trigger) + ") ~> (" + member("s", response) + ")");
    } else {
      const stopped = graph.states.flatMap((_, index) => outgoing.has(index) ? [] : [index]);
      const visible = edges.filter(({event}) => event.kind === "visible").map(({id}) => id + 1);
      accepted = new Set(stopped);
      module.push("Claim == []<>(" + member("s", stopped) + (silentDivergence ? or + member("edgeId", visible) : "") + ")");
    }
    config.push("SPECIFICATION Spec", "PROPERTY Claim");
  } else {
    if (reachability) {
      const targets = new Set(statesWhere(claim.property.target));
      accepted = new Set(graph.states.flatMap((_,index) => targets.has(index) ? [] : [index]));
    } else if (!monitor) {
      accepted = new Set(claim.property.kind === "deadlock-free" ? [...graph.terminal, ...outgoing] : statesWhere(claim.property.predicate));
    }
    module.push("Claim == " + (monitor ? "~bad" : member("s", [...accepted])));
    if (safety || reachability) {
      // TLC visits states breadth-first with one worker. The first state at this view has minimum depth.
      module.push("StateView == s");
      config.push("VIEW StateView");
    }
    config.push("INIT Init", "NEXT Next", "INVARIANT Claim");
  }
  return { graph:{...graph,transitions:edges}, temporal, conditions, accepted, safety, reachability, monitor, charge,
    module: [...module, "===="].join("\n"), config: config.join("\n") + "\n" };
}

export function evidence(stdout, graph, temporal) {
  const nodes = [...stdout.matchAll(/^(?:\/\\ )?s = (\d+)\r?$/gm)].map((state) => Number(state[1]));
  if (!nodes.length || !graph.initial.includes(nodes[0]) || nodes.some((node) => !Number.isSafeInteger(node) || graph.states[node] === undefined)) {
    throw new TypeError("TLC trace does not identify a path in the projected graph");
  }
  const back = stdout.match(/Back to state\s+(\d+)/iu);
  const pause = /^State \d+: Stuttering/m.test(stdout);
  const loopStart = temporal ? back ? Number(back[1]) - 1 : pause ? nodes.length - 1 : undefined : undefined;
  if (temporal && (loopStart === undefined || loopStart < 0 || loopStart >= nodes.length)) {
    throw new TypeError("TLC did not supply a temporal loop");
  }
  const arrivals = [...stdout.matchAll(/^(?:\/\\ )?edgeId = (\d+)\r?$/gm)].map((state) => Number(state[1]) - 1);
  if (arrivals.length !== nodes.length || arrivals[0] !== -1) throw new TypeError("TLC did not supply the transition identities");
  const transitions = arrivals.slice(1);
  if (loopStart !== undefined) transitions.push(pause ? null : arrivals[loopStart]);
  const destinations = [...nodes.slice(1), ...(loopStart === undefined ? [] : [nodes[loopStart]])];
  for (const [index, id] of transitions.entries()) {
    if (id === null && nodes[index] === destinations[index]) continue;
    if (!graph.transitions.some((edge) => edge.id === id && edge.from === nodes[index] && edge.to === destinations[index])) {
      throw new TypeError("TLC trace contains a transition outside the projected graph");
    }
  }
  return { kind: "trace", states: nodes.map((node) => graph.states[node]), transitions,
    ...(loopStart === undefined ? {} : { loopStart }) };
}
