export class Unsupported extends Error {}
export class Unavailable extends Error {}

const and = " /\\ ";
const or = " \\/ ";
const set = (values) => "{" + values.join(", ") + "}";
const member = (expression, values) => expression + " \\in " + set(values);
const step = ({ from, to }) => ["s = " + from, "s' = " + to];

export function translate({ scope, claim }, host) {
  if (claim.kind !== "behavior" || claim.system.kind !== "behavior") {
    throw new Unsupported("TLC currently requires a projected Behavior model");
  }
  const temporal = claim.property.kind === "leads-to";
  const bounded = scope.kind === "depth";
  if (scope.bounds?.length || (temporal && bounded) || (!temporal && claim.fairness?.length)) {
    throw new Unsupported("TLC requires a complete finite graph for temporal claims and fairness");
  }
  const projected = host.readBehavior(claim.system.declaration);
  if (projected.status !== "available") throw new Unavailable(projected.reason);
  const graph = projected.value;
  const budget = scope.workLimit ?? 500_000;
  let work = 0;
  function charge(count) {
    work += count;
    if (work > budget) throw new Unavailable("TLC projection exceeded the selected model work limit");
  }
  charge(graph.states.length + graph.transitions.length);
  const outgoing = new Set(graph.transitions.map(({ from }) => from));
  const module = [
    "---- MODULE UnvibeModel ----",
    "EXTENDS Naturals",
    "VARIABLE " + (temporal ? "s, tick" : bounded ? "s, depth" : "s"),
    "Init == " + member("s", graph.initial) + (temporal ? and + "tick = FALSE" : bounded ? and + "depth = 0" : ""),
  ];
  const extra = temporal ? ["tick' = ~tick"] : bounded ? ["depth < " + scope.maxSteps, "depth' = depth + 1"] : [];
  function action(edges) {
    return edges.length ? edges.map((edge) => "(" + [...step(edge), ...extra].join(and) + ")").join(or) : "(FALSE" + and + "s' = s" +
      (temporal ? and + "tick' = tick" : bounded ? and + "depth' = depth" : "") + ")";
  }
  module.push("Next == " + action(graph.transitions));
  function holds(predicate, values) {
    charge(1);
    const result = host.evaluateTruth(predicate, values);
    if (result.status !== "available") throw new Unavailable(result.reason);
    return result.value;
  }
  const statesWhere = (predicate) => graph.states.flatMap((state, index) => holds(predicate, [state]) ? [index] : []);
  const config = ["CHECK_DEADLOCK FALSE"];
  if (temporal) {
    const fairness = [];
    if ((claim.stuttering ?? "terminal") === "terminal") {
      // Prevent an infinite implicit pause while an actual transition is enabled
      // at a nonterminal state. Finite implicit pauses preserve leads-to.
      module.push("ProgressStep == (s \\notin " + set(graph.terminal) + ")" + and + "Next");
      fairness.push("WF_<<s, tick>>(ProgressStep)");
    }
    for (const [index, condition] of (claim.fairness ?? []).entries()) {
      const name = "Fair" + index;
      const edges = graph.transitions.filter(({ from, to }) => holds(condition.action, [graph.states[from], graph.states[to]]));
      module.push(name + " == " + action(edges));
      fairness.push((condition.kind === "weak" ? "WF_" : "SF_") + "<<s, tick>>(" + name + ")");
    }
    module.push("Spec == " + ["Init", "[][Next]_<<s, tick>>", ...fairness].join(and));
    module.push("Claim == (" + member("s", statesWhere(claim.property.trigger)) + ") ~> (" +
      member("s", statesWhere(claim.property.response)) + ")");
    config.push("SPECIFICATION Spec", "PROPERTY Claim");
  } else {
    const accepted = claim.property.kind === "deadlock-free" ? [...new Set([...graph.terminal, ...outgoing])]
      : statesWhere(claim.property.predicate);
    module.push("Claim == " + member("s", accepted));
    config.push("INIT Init", "NEXT Next", "INVARIANT Claim");
  }
  return { graph, temporal, module: [...module, "===="].join("\n"), config: config.join("\n") + "\n" };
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
  const destinations = [...nodes.slice(1), ...(loopStart === undefined ? [] : [nodes[loopStart]])];
  const transitions = destinations.map((to, i) => graph.transitions.find((edge) => edge.from === nodes[i] && edge.to === to)?.id);
  if (transitions.some((id, i) => id === undefined && (!temporal || nodes[i] !== destinations[i]))) {
    throw new TypeError("TLC trace contains a transition outside the projected graph");
  }
  return { kind: "trace", states: nodes.map((node) => graph.states[node]),
    ...(transitions.every((id) => id !== undefined) ? { transitions } : {}),
    ...(loopStart === undefined ? {} : { loopStart }) };
}
