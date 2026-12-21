import { resolve } from "node:path";
import { encodePoint, selectDeclaration } from "@archeonis/unvibe-language";
import { RefinementError, type Refinement } from "./registration.ts";
import type { RefinementRuntime, VerificationRequest, VerificationResult, VerificationSnapshot } from "./verification.ts";
import type { EvidenceValue, Verifier, VerifierRequest } from "./verifier-kernel.ts";

function details(result:VerificationResult): EvidenceValue {
  const {status,evidence,coverage} = result;
  // Points use the canonical wire codec; optional runtime fields are omitted.
  return JSON.parse(JSON.stringify({status,
    ...("code" in result ? {code:result.code} : {}),
    ...("strength" in result ? {strength:result.strength} : {}),
    ...("counterexample" in result && result.counterexample !== undefined ? {counterexample:encodePoint(result.counterexample)} : {}),
    ...(evidence ? {evidence:{...evidence,observations:evidence.observations.map((observation)=>({
      ...observation,input:encodePoint(observation.input),...("concrete" in observation ? {concrete:encodePoint(observation.concrete)} : {}),
    }))}} : {}),
    ...(coverage ? {coverage:{...coverage,attempted:coverage.attempted.map(encodePoint),completed:coverage.completed.map(encodePoint),missing:coverage.missing.map(encodePoint)}} : {}),
  })) as EvidenceValue;
}

/** Dispatch the canonical pinned runtime through the shared verifier workflow. */
export function pinnedArtifact({runtime,registration,request,inputs=[]}:Readonly<{
  runtime:RefinementRuntime; registration:Refinement; request:VerificationRequest; inputs?:readonly string[];
}>):Verifier {
  const claim=registration.declaration.claim;
  async function matches({subject,claim:bound,projectRoot}:VerifierRequest):Promise<boolean> {
    if (subject?.kind !== "pinned" || bound.model.digest !== claim.model) return false;
    try {
      const selected=selectDeclaration(bound.model.specification,[claim.family.module,claim.family.name],claim.entry);
      return selected.entry === bound.entry && selected.target.id === bound.declarationId &&
        await runtime.matchesPinnedSource(registration,subject.export,resolve(projectRoot,subject.path),subject.files.map((file)=>resolve(projectRoot,file)));
    } catch { return false; }
  }
  type Preparation = {snapshot:VerificationSnapshot} | {status:"invalid"|"incomplete"|"execution-fault";reason:string};
  async function prepare(binding:VerifierRequest):Promise<Preparation> {
    if (!await matches(binding)) return {status:"invalid",reason:"Pinned registration does not match the selected claim and source export"};
    try { return {snapshot:await runtime.snapshot(registration,request)}; }
    catch (error) {
      if (error instanceof RefinementError) return {status:error.status,reason:error.message};
      return {status:"execution-fault",reason:"Could not snapshot pinned verification inputs"};
    }
  }
  return {
    descriptor:{id:"unvibe-pinned-artifact",version:`2:${process.version}`,inputs:Object.freeze([...inputs]),
      settings:{registration:registration.digest},capabilities:[{target:"pinned",bases:["empirical","exhaustive"]}]},
    snapshotInputs: prepare,
    async verify(binding) {
      const prepared=await prepare(binding);
      binding.confirmInputs?.(prepared);
      if (!("snapshot" in prepared)) {
        // A provider fault prevents corroborating the snapshot. Do not retry
        // without one, or replace existing state with unbound evidence.
        if (prepared.status === "execution-fault") binding.confirmInputs?.({snapshotUnavailable:true});
        return {verdict:prepared.status === "incomplete" ? "inconclusive" : prepared.status,
          basis:"none",reason:prepared.reason,detail:{status:prepared.status}};
      }
      const result=await runtime.verify(registration,request,prepared.snapshot);
      if ("code" in result && result.code === "input-drift") {
        binding.confirmInputs?.({inputDrift:true});
        return {verdict:"invalid",basis:"none",reason:"Pinned inputs could not be corroborated",detail:details(result)};
      }
      const basis=result.coverage?.basis === "exhaustive-input-and-outcome" ? "exhaustive" : "empirical";
      const detail=details(result);
      switch (result.status) {
        case "verified": return {verdict:"passed",basis,detail};
        case "refuted": return {verdict:"refuted",basis,detail};
        case "not-falsified": return {verdict:"inconclusive",basis:"empirical",detail};
        case "incomplete": return {verdict:"inconclusive",basis:"none",reason:result.reason,detail};
        default: return {verdict:result.status,basis:"none",reason:result.reason,detail};
      }
    },
  };
}
