import { createHash } from "node:crypto";
import { readVerificationState } from "./verifier-state.ts";
import type { VerificationPlanInventory } from "./binding-plan.ts";
import type { EvidenceValue } from "./verifier-kernel.ts";

/** Attach checked model verdicts to a sampling run without changing its evidence basis. */
export async function scopeProofs(plan:VerificationPlanInventory, targets:VerificationPlanInventory["obligations"],
    selectors:readonly string[]) {
  const proofs = [...new Set(selectors)].map(selector=>{
    const matches = plan.obligations.filter(row=>row.id === selector || row.key === selector);
    if (matches.length !== 1 || matches[0].kind !== "specification") throw new TypeError("Expected one model proof obligation: "+selector);
    return matches[0];
  });
  const state = await readVerificationState({...plan,obligations:proofs});
  const result = targets.map(obligation=>{
    if (obligation.kind !== "implementation") throw new TypeError("Select concrete obligations when requiring scope proofs");
    return {...obligation,verifiers:obligation.verifiers.map(check=>{
      const scope = check.selection?.sampling;
      if (!scope) throw new TypeError("Required model evidence needs a linked sampling scope");
      const links: EvidenceValue[] = [];
      for (const proof of proofs) {
        if (proof.claim.model.digest !== obligation.claim.model.digest) throw new TypeError("Required proof belongs to another model");
        const checks = proof.verifiers.filter(verifier=>verifier.required);
        if (!checks.length) throw new TypeError("Required model evidence has no checks");
        for (const verifier of checks) {
          const row = state.find(item=>item.id === verifier.id);
          const proofScope = verifier.selection?.sampling;
          if (!check.selection?.target || check.selection.target !== verifier.selection?.target) {
            throw new TypeError("Required model evidence concerns another operation or behavior");
          }
          if (!proofScope || proofScope.digest !== scope.digest || proofScope.declaration !== scope.declaration) {
            throw new TypeError("Required model evidence belongs to another sampling scope");
          }
          if (!row || row.freshness !== "current" || row.result?.verdict !== "passed" ||
              row.result.basis !== "selected-specification") {
            throw new TypeError("Required model evidence is missing, stale or open: "+proof.key);
          }
          links.push({obligation:proof.key,check:verifier.id,scope:verifier.selection?.scope ?? null,
            basis:"selected-specification",target:check.selection.target,
            identity:createHash("sha256").update(JSON.stringify([verifier.id,row.result])).digest("hex")});
        }
      }
      return {...check,scopeProofs:links};
    })};
  });
  return result;
}
