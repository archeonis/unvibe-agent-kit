const modes = new Set(["precedence","never-after","at-most-once"]);

export function projectMonitor(property, edges, host, charge, unavailable) {
  if (!modes.has(property.kind)) return undefined;
  const keys = new Map();
  const rules = new Map();
  function value(result) {
    if (result.status !== "available") throw unavailable(result.reason);
    return result.value;
  }
  for (const {id,event} of edges) {
    if (event.kind !== "visible") continue;
    charge(1);
    const wire = host.encodeValue(host.recordValue({direction:event.direction,
      label:host.decodeValue(event.label),input:host.decodeValue(event.input),output:host.decodeValue(event.output)}));
    const first = value(host.evaluateTruth(property.first,[wire]));
    const second = property.kind === "at-most-once" ? first : value(host.evaluateTruth(property.second,[wire]));
    if (!first && !second) continue;
    const key = value(host.evaluatePoint(property.key,[wire]));
    if (!keys.has(key)) keys.set(key,keys.size);
    rules.set(id,{key:keys.get(key),first,second});
  }
  const requiresHistory = property.kind === "precedence";
  return {
    update(edge) {
      const rule = rules.get(edge.id);
      if (!rule) return ["seen' = seen", "bad' = bad"];
      const nextSeen = rule.first ? `seen \\cup {${rule.key}}` : "seen";
      const membership = requiresHistory ? "\\notin" : "\\in";
      const nextBad = rule.second ? `(bad \\/ (${rule.key} ${membership} seen))` : "bad";
      return [`seen' = ${nextSeen}`,`bad' = ${nextBad}`];
    },
    violates(path) {
      const seen = new Set();
      for (const edge of path) {
        const rule = rules.get(edge.id);
        if (!rule) continue;
        if (rule.second && seen.has(rule.key) !== requiresHistory) return true;
        if (rule.first) seen.add(rule.key);
      }
      return false;
    },
  };
}
