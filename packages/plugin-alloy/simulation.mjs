export function translateSimulation(model) {
  const {pairs, coverage, proposed} = model;
  const atom = (id) => "P" + id;
  const union = (ids) => ids.length ? ids.map(atom).join(" + ") : "none";
  const clauses = coverage.map((choices) => "some (Witness.selected & (" + union(choices) + "))");
  for (const [index, pair] of pairs.entries()) {
    if (!pair.admitted) clauses.push(atom(index) + " not in Witness.selected");
    for (const options of pair.matches) {
      clauses.push(atom(index) + " in Witness.selected implies some (Witness.selected & (" + union(options) + "))");
    }
  }
  if (proposed !== undefined) clauses.push("Witness.selected = " + union(proposed));
  return [
    "abstract sig Pair {}",
    ...(pairs.length ? ["one sig " + pairs.map((_, index) => atom(index)).join(", ") + " extends Pair {}"] : []),
    "one sig Witness { selected: set Pair }",
    "pred Search {",
    ...clauses,
    "}",
    "run Search for " + Math.max(1,pairs.length) + " but 1 Int",
    "",
  ].join("\n");
}

export function simulationResult(model, instances, host) {
  if (instances === undefined) {
    const evidence = "Alloy found no accepted relation in the selected finite scope";
    return model.proposed === undefined
      ? { status:"refuted",counterexample:{kind:"absence",evidence} }
      : { status:"invalid",reason:"The proposed simulation relation fails a matching or coverage obligation" };
  }
  const fields = instances[0]?.values?.["Witness$0"];
  if (!fields) throw new TypeError("Alloy did not supply a simulation witness");
  const rows = fields.selected ?? [];
  const values = rows.map(([value]) => {
    const index = /^P(0|[1-9][0-9]*)\$0$/u.exec(value);
    const pair = index && model.pairs[Number(index[1])];
    if (!pair) throw new TypeError("Alloy supplied an unknown simulation pair");
    return host.recordValue({
      first:host.decodeValue(model.concrete[pair.concrete]),
      second:host.decodeValue(model.abstract[pair.abstract]),
    });
  });
  return { status:"verified",witness:{kind:"relation",pairs:host.encodeValue(host.setValue(values))} };
}
