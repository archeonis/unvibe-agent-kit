import { createHash } from "node:crypto";
import { decodePoint, describeValue, type ResolvedModel } from "@archeonis/unvibe-language";
import type { ModelCheckQuery, ModelWitness } from "@archeonis/unvibe-plugin-api";
import { InvalidEvidence, ModelUnavailable } from "../model/simulation-projection.ts";
import type { ModelEvidence } from "./finite-model-manifest.ts";
import { runModelCheck } from "./model-check.ts";
import type { RegisteredModelCheck } from "./plugin-registry.ts";
import type { RefinementSelection } from "./select-verifier.ts";
import { snapshotEvidenceData, type Verifier } from "./verifier-kernel.ts";

function saveable(proof: ModelWitness | undefined): proof is ModelWitness {
  return proof?.kind === "closed" || proof?.kind === "reachable" || proof?.kind === "relation" ||
    proof?.kind === "trace" && proof.transitions !== undefined;
}

export function pluginModelVerifier(
  model: ResolvedModel,
  capability: RegisteredModelCheck,
  base: RefinementSelection,
  query: () => ModelCheckQuery,
  options: Readonly<{
    prerequisites?: readonly { capability: RegisteredModelCheck; query: () => ModelCheckQuery }[];
    claimId?: string;
    replay?: ModelEvidence;
  }> = {},
) {
  const steps = [...options.prerequisites ?? [],{capability,query}];
  const selection = {
    ...base,
    reason: "The plugin manifest declares a model check compatible with the selected claim and scope",
    plugin: capability.plugin,
    capability: capability.id,
  } satisfies RefinementSelection;
  const verifier: Verifier = {
    descriptor: {
      id: "unvibe-plugin-model-check",
      version: "2",
      capabilities: [{ target: "specification", bases: ["selected-specification"] }],
      inputs: [...new Set(["package.json", ...steps.flatMap(({capability})=>capability.inputs)])],
      settings: { identities:steps.map(({capability})=>capability.identity), selection },
    },
    async verify() {
      try {
        const prepared = await Promise.all(steps.map(async ({capability,query}) =>
          ({capability,query:query(),plugin:await capability.load()})));
        const identity = createHash("sha256").update(JSON.stringify([2,model.digest,options.claimId,
          prepared.map(({capability,query,plugin}) => [capability.identity,query.claim,query.scope,plugin.engine]),
        ])).digest("hex");
        const saved = options.replay;
        if (saved && (saved.identity !== identity || saved.step >= prepared.length ||
          saved.step !== prepared.length-1 && saved.proof.kind !== "trace")) {
          throw new InvalidEvidence("Saved evidence belongs to another model, claim, scope or checker");
        }
        const checked = [];
        for (const [step,{capability,query,plugin}] of prepared.entries()) {
          const replay = saved?.step === step ? saved.proof : undefined;
          const report = await runModelCheck(model,{...query,...(replay ? {replay} : {})},plugin,{capability:capability.id});
          const {result} = report;
          const proof = result.status === "verified" ? result.witness
            : result.status === "refuted" && result.counterexample.kind !== "absence" ? result.counterexample : undefined;
          if (saved && step < saved.step && result.status === "refuted") {
            throw new InvalidEvidence("An earlier model-check prerequisite no longer holds");
          }
          if (replay && (result.status === "verified" || result.status === "refuted") &&
              (!proof || result.status !== (replay.kind === "trace" ? "refuted" : "verified"))) {
            throw new InvalidEvidence("The plugin did not confirm the supplied evidence");
          }
          if (result.status === "verified" && step < prepared.length-1) {
            checked.push(report);
            continue;
          }
          const detail = snapshotEvidenceData({
            plugin:capability.plugin, capability:capability.id,
            model:report.model, query:report.query, engine:report.engine,
            mode:saved ? "replay" : query.witness ? "authored" : "generated",
            result,
            ...(checked.length ? {prerequisites:checked} : {}),
            ...(saveable(proof) ? {evidence:{version:2,identity,step,proof}} : {}),
            ...(proof?.kind === "trace" ? {path:proof.states.map(value=>describeValue(decodePoint(value,{models:[model]})))} : {}),
          });
          if (result.status === "verified" || result.status === "refuted") {
            return {verdict:result.status === "verified" ? "passed" : "refuted",basis:"selected-specification",detail};
          }
          return {verdict:result.status === "unsupported" ? "inconclusive" : result.status,basis:"none",reason:result.reason,detail};
        }
        throw new Error("Missing model-check result");
      } catch (error) {
        if (error instanceof InvalidEvidence) return { verdict: "invalid", basis: "none", reason: error.message };
        if (error instanceof ModelUnavailable) return { verdict: "inconclusive", basis: "none", reason: error.message };
        throw error;
      }
    },
  };
  return { selection, verifier };
}
