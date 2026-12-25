/** Experimental comparison on the existing checked finite projections. */
export function directConstruction(cases) {
  if (cases.length === 0) return {status:"refuted",diagnostic:"empty-input-domain",counterexample:{kind:"absence"}};
  const failed = cases.find(({failure})=>failure);
  if (!failed) return {status:"verified"};
  const entries = failed.args.map((wire,position)=>[String(position),wire]);
  if (failed.outcome !== undefined) entries.push(["outcome",failed.outcome]);
  return {status:"refuted",diagnostic:failed.failure,counterexample:{kind:"assignment",values:Object.fromEntries(entries)}};
}

export function acceptsRelation({pairs,coverage},selected) {
  return coverage.every(options=>options.some(index=>selected.has(index))) &&
    [...selected].every(index=>pairs[index]?.admitted &&
      pairs[index].matches.every(options=>options.some(target=>selected.has(target))));
}

/** Remove pairs that cannot match a concrete move within the surviving relation. */
export function directSimulation(projection) {
  const {pairs,proposed} = projection;
  if (proposed !== undefined) {
    return acceptsRelation(projection,new Set(proposed)) ? {status:"verified",selected:proposed} : {status:"invalid"};
  }
  const survivors = new Set(pairs.flatMap(({admitted},index)=>admitted ? [index] : []));
  let removed = true;
  while (removed) {
    removed = false;
    for (const index of survivors) {
      if (pairs[index].matches.some(options=>!options.some(target=>survivors.has(target)))) {
        survivors.delete(index);
        removed = true;
      }
    }
  }
  return acceptsRelation(projection,survivors) ? {status:"verified",selected:[...survivors]} : {status:"refuted"};
}

/** Independently enumerate every proposed relation in a tiny projection. */
export function exhaustiveRelation(projection) {
  const size = projection.pairs.length;
  if (size > 12) throw new RangeError("The reference enumeration is only for tiny projections");
  for (let mask=0;mask<2**size;mask++) {
    function contains(item) { return Math.floor(mask / 2**item) % 2 === 1; }
    let valid = true;
    for (const choices of projection.coverage) {
      if (!choices.some(contains)) valid = false;
    }
    for (const [index,pair] of projection.pairs.entries()) {
      if (contains(index) && (!pair.admitted || pair.matches.some(list=>!list.some(contains)))) valid = false;
    }
    if (valid) return true;
  }
  return false;
}

/** Independently validate the checked simulation relation against the projected pair obligations. */
function recheckRelation(host,request,wire) {
  const projection = host.readSimulation(request.claim.declaration,wire);
  return projection.status === "available" &&
    acceptsRelation(projection.value,new Set(projection.value.proposed));
}

export function compareModelCheckers(engine,metrics) {
  return {
    alloy:{...engine,async run(invocation) {
      const start = performance.now();
      const evaluated = await engine.run(invocation);
      if (evaluated.result.status === "verified" && invocation.request.claim.kind === "simulation") {
        const witnessed = evaluated.result.witness;
        if (witnessed?.kind !== "relation" || !recheckRelation(invocation.host,invocation.request,witnessed.pairs)) {
          throw new Error("The solver's relation did not pass the projected obligations");
        }
      }
      metrics.alloyMs = performance.now()-start;
      return evaluated;
    }},
    direct:{engine:{name:"Projected finite reference",version:"1"},run({request,host}) {
      const start = performance.now();
      const {claim} = request;
      let result;
      if (claim.kind === "constructive") {
        const cases = host.readConstruction(claim.declaration,claim.cases.values);
        result = cases.status === "available" ? directConstruction(cases.value) : cases;
      } else {
        const loaded = host.readSimulation(claim.declaration,request.witness);
        if (loaded.status !== "available") return {kind:"model-check",result:loaded};
        const projection = loaded.value;
        const solved = directSimulation(projection);
        if (solved.status === "verified") {
          const values = solved.selected.map(index=>{
            const {concrete,abstract} = projection.pairs[index];
            return host.recordValue({
              first:host.decodeValue(projection.concrete[concrete]),
              second:host.decodeValue(projection.abstract[abstract]),
            });
          });
          const pairs = host.encodeValue(host.setValue(values));
          if (!recheckRelation(host,request,pairs)) throw new Error("The computed relation failed its projected obligations");
          result = {status:"verified",witness:{kind:"relation",pairs}};
        } else if (solved.status === "refuted") {
          result = {status:"refuted",counterexample:{kind:"absence"}};
        } else {
          result = {status:"invalid",reason:"The proposed relation fails a projected obligation"};
        }
      }
      metrics.directMs = performance.now()-start;
      return {kind:"model-check",result};
    }},
  };
}
