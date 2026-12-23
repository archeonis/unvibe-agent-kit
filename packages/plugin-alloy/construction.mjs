export function translateConstruction(cases) {
  const atoms = cases.map((_,index)=>"C"+index);
  const failed = cases.flatMap(({failure},index)=>failure ? [atoms[index]] : []);
  return {
    source:[
      "abstract sig InputCase {}",
      ...(atoms.length ? ["one sig "+atoms.join(",")+" extends InputCase {}"] : []),
      "one sig Witness { selected: lone InputCase }",
      "pred Search {",
      atoms.length ? "some Witness.selected and Witness.selected in ("+(failed.join(" + ") || "none")+")"
        : "no InputCase and no Witness.selected",
      "}",
      "run Search for "+Math.max(1,atoms.length)+" but 1 Int",
    ].join("\n")+"\n",
  };
}

export function constructionResult(cases, instances) {
  if (!instances) {
    return {status:"verified",evidence:"Every admitted argument tuple in the selected nonempty carrier has an admitted result"};
  }
  if (!cases.length) {
    return {status:"refuted",diagnostic:"empty-input-domain",counterexample:{kind:"absence",evidence:"No admitted argument tuple in the selected carrier"}};
  }
  const tuple = instances[0]?.values?.["Witness$0"]?.selected?.[0]?.[0];
  const index = typeof tuple === "string" && /^C(0|[1-9][0-9]*)\$0$/u.exec(tuple);
  const row = index && cases[Number(index[1])];
  if (!row?.failure) throw new TypeError("Alloy did not supply a failing argument tuple");
  return {status:"refuted",diagnostic:row.failure,
    counterexample:{kind:"assignment",values:{...Object.fromEntries(row.args.map((wire,position)=>[String(position),wire])),...(row.outcome === undefined ? {} : {outcome:row.outcome})}}};
}
