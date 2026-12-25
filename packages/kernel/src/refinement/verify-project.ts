import { scopeProofs as confirmScopeProofs } from "./scope-proof.ts";
import { buildVerificationPlan, type BindingPlanOptions, type VerificationPlanInventory } from "./binding-plan.ts";
import { assessObligation } from "./verifier-kernel.ts";
import { executeVerificationPlan, readVerificationState } from "./verifier-state.ts";

export type VerifyOptions = BindingPlanOptions & Readonly<{
  obligations?: readonly string[];
  list?: boolean;
  changed?: boolean;
  signal?: AbortSignal;
  scopeProofs?: readonly string[];
  persist?: boolean;
}>;

/** Run or inspect project obligations and return their Unvibe evidence. */
export async function verify({ obligations: selectors, list = false, persist = true, changed = false, signal, scopeProofs, ...options }: VerifyOptions = {}) {
  if (changed && (list || options.coverageReplay || options.modelReplay || options.traceSampling?.path !== undefined)) {
    throw new TypeError("Changed verification cannot be combined with listing or replay");
  }
  function select(plan: VerificationPlanInventory) {
    if (!selectors) return plan.obligations;
    const selected = new Set<string>();
    for (const selector of selectors) {
      const matches = plan.obligations.filter(({id}) => id === selector);
      if (!matches.length) matches.push(...plan.obligations.filter(({key}) => key === selector));
      if (matches.length !== 1) throw new Error(`${matches.length ? "Ambiguous" : "Unknown"} obligation: ${selector}`);
      selected.add(matches[0].id);
    }
    return plan.obligations.filter(({id})=>selected.has(id));
  }
  const planVerification = async () => {
    const plan = await buildVerificationPlan(options);
    if (!scopeProofs?.length) return plan;
    return {...plan,obligations:await confirmScopeProofs(plan,select(plan),scopeProofs)};
  };
  const initial = await planVerification();
  const selection = select(initial);
  const ids = (obligations: VerificationPlanInventory["obligations"]) => JSON.stringify(obligations.map(({id,verifiers})=>[id,verifiers.map(({id,required,requireBasis})=>[id,required,requireBasis])]));
  const selectedIds = ids(selection);
  let reportPlan = selection;
  let preparedPlan: VerificationPlanInventory | undefined = initial;
  const rows = list ? await readVerificationState({...initial,obligations:selection},{snapshots:false}) : await executeVerificationPlan({
    persist,changed,signal,
    checkIds:selection.flatMap(({verifiers})=>verifiers.map(({id})=>id)),
    async plan() {
      const next = preparedPlan ?? await planVerification();
      preparedPlan = undefined;
      const selected = select(next);
      if (ids(selected) !== selectedIds) throw new Error("Obligation selection changed during verification");
      reportPlan = selected;
      return {...next,obligations:selected};
    },
  });
  const byId = new Map(rows.map((row)=>[row.id,row]));
  const current = new Map(rows.flatMap(({ id, freshness, result }) => freshness === "current" && result ? [[id, result] as const] : []));
  const obligations = reportPlan.map((obligation)=>{
    const {id,key,file,kind,claim,subject,verifiers} = obligation;
    return {id,key,file,kind,...(obligation.sut ? {configuration:obligation.sut.configuration} : {}),claim:{entry:claim.entry,declarationId:claim.declarationId,modelDigest:claim.model.digest},...(subject ? {subject} : {}),
      assessment:assessObligation(obligation,current),checks:verifiers.map(({id,key,required,requireBasis,selection,scopeProofs})=>({
        key,required,requireBasis,...(scopeProofs ? {scopeProofs} : {}),...(selection ? {selection} : {}),...byId.get(id)}))};
  });
  const status = obligations.length && obligations.every(({assessment})=>assessment === "accepted") ? "accepted" : "unmet";
  return {mode:"bindings" as const,status,obligations,...(initial.derived ? {derived:initial.derived} : {})};
}
