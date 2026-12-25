const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const stable = ({elapsedMs,...row})=>row;
const text = value=>typeof value === "string" && value.trim().length > 0;
const outcomes = ["killed","survived","equivalent","unresolved"];

function outcomeOf(item,result) {
  const {baseline,baselineRepeat,mutant,repeat,replay} = result;
  if (baseline?.state !== "clear" || !baseline.evidence || !baselineRepeat || !equal(stable(baseline),stable(baselineRepeat))) {
    return {outcome:"unresolved",reason:"ineligible-or-unstable-baseline"};
  }
  if (!mutant || !repeat || !equal(stable(mutant),stable(repeat))) {
    return {outcome:"unresolved",reason:"unstable-or-missing-mutant-repeat"};
  }
  if (mutant.state === "unresolved" || !mutant.evidence) {
    return {outcome:"unresolved",reason:mutant.reason ?? "missing-evidence"};
  }
  if (item.scope.kind === "specification") {
    const {case:caseId,approval,approvalDigest} = baseline.evidence;
    if (!text(caseId) || !text(approval) || !text(baseline.route) ||
        caseId !== mutant.evidence?.case || approval !== mutant.evidence?.approval ||
        approvalDigest !== mutant.evidence?.approvalDigest || baseline.route !== mutant.route) {
      return {outcome:"unresolved",reason:"unmatched-approved-oracle"};
    }
  } else {
    const fields = ["model","scope","seed"];
    if (!text(baseline.evidence.model) || !text(baseline.evidence.scope) ||
        !Number.isSafeInteger(baseline.evidence.observed) || baseline.evidence.observed < 1 ||
        !fields.every(key=>baseline.evidence[key] === mutant.evidence?.[key])) {
      return {outcome:"unresolved",reason:"unmatched-model-scope-or-seed"};
    }
  }
  if (mutant.state === "clear") return {outcome:"survived"};
  if (mutant.state !== "violation" || item.scope.kind !== "specification" && !mutant.evidence.counterexample) {
    return {outcome:"unresolved",reason:"missing-attributed-violation"};
  }
  const recheckedNamedCase = item.scope.kind === "pbt" && !mutant.evidence.path &&
    typeof mutant.evidence.counterexample?.case === "string" && /^domain:[0-9]+$/u.test(mutant.evidence.counterexample.case);
  if (["pbt","mbt"].includes(item.scope.kind) && !recheckedNamedCase &&
      (replay?.state !== "violation" || !equal(mutant.evidence,replay.evidence))) {
    return {outcome:"unresolved",reason:"counterexample-did-not-replay"};
  }
  return {outcome:"killed"};
}

function withEquivalence(classified,record,identity) {
  if (!record) return classified;
  if (record.identity !== identity || !text(record.by) || !text(record.justification)) {
    throw new TypeError("Equivalence attestation requires the exact mutant identity, reviewer, and justification");
  }
  if (classified.outcome !== "survived") {
    throw new TypeError("An equivalence attestation requires stable observations with no counterexample");
  }
  return {outcome:"equivalent",equivalence:record};
}

function summary(rows,field) {
  const counts = Object.fromEntries(outcomes.map(outcome=>[outcome,rows.filter(row=>row[field].outcome === outcome).length]));
  const denominator = counts.killed+counts.survived;
  return {counts,score:denominator ? counts.killed/denominator : null,denominator};
}

export function summarizeMutationExperiment(run,items,equivalence={}) {
  const cases = new Map(items.map(item=>[item.id,item]));
  for (const id of Object.keys(equivalence)) {
    if (!cases.has(id)) throw new TypeError(`Equivalence attestation names an unknown mutant: ${id}`);
  }
  const rows = run.results.map(({id,identity,result,elapsedMs})=>{
    const item = cases.get(id);
    if (!item) throw new TypeError(`Missing mutation case: ${id}`);
    const after = withEquivalence(outcomeOf(item,result),equivalence[id],identity);
    const before = item.scope.kind === "specification" && after.outcome === "killed" &&
      result.baseline.evidence.pointStatus === "verified" && result.mutant.evidence.pointStatus === "verified"
      ? {outcome:"survived",reason:"point-contract-remained-verified"} : after;
    if (after.outcome === "survived" && item.critical && !text(item.investigation)) {
      throw new TypeError(`A critical survivor needs a concrete next check: ${id}`);
    }
    const reproduction = ["node","evals/mutation/run.mjs","--case",id,"--state","/tmp/unvibe-mutation-"+run.sourceRevision.slice(0,8)+"-"+identity.slice(0,12)];
    return {id,identity,kind:item.scope.kind,critical:item.critical,seed:run.seed,budgetMs:item.budgetMs,
      before,after,elapsedMs,observations:result,reproduction,
      ...(after.outcome === "survived" && item.critical ? {investigation:item.investigation} : {})};
  });
  return {version:1,identity:run.identity,sourceRevision:run.sourceRevision,profile:run.profile,seed:run.seed,
    selected:run.selection,completed:run.completed,executed:run.executed,
    comparison:"Paired comparison on the same eligible rows. Specification before scores point-contract validity; implementation uses the same detector in both columns.",
    before:summary(rows,"before"),after:summary(rows,"after"),
    improvements:rows.filter(row=>row.before.outcome === "survived" && row.after.outcome === "killed").map(({id})=>id),
    totalTrialMs:rows.reduce((total,row)=>total+row.elapsedMs,0),
    rows};
}
