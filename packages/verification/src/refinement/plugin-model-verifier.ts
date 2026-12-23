import type { ResolvedModel } from "@archeonis/unvibe-language";
import type { ModelCheckQuery } from "@archeonis/unvibe-plugin-api";
import { InvalidEvidence } from "../model/finite-safety.ts";
import { ModelUnavailable } from "../model/finite-simulation.ts";
import { runModelCheck } from "./model-check.ts";
import type { RegisteredModelCheck } from "./plugin-registry.ts";
import type { RefinementSelection } from "./select-verifier.ts";
import { snapshotEvidenceData, type Verifier } from "./verifier-kernel.ts";

export function pluginModelVerifier(
  model: ResolvedModel,
  capability: RegisteredModelCheck,
  base: RefinementSelection,
  query: () => ModelCheckQuery,
) {
  const selection = {
    ...base,
    reason: "The plugin manifest declares a model check compatible with the selected claim and scope",
    plugin: capability.plugin,
    capability: capability.id,
  } satisfies RefinementSelection;
  const verifier: Verifier = {
    descriptor: {
      id: "unvibe-plugin-model-check",
      version: "1",
      capabilities: [{ target: "specification", bases: ["selected-specification"] }],
      inputs: [...new Set(["package.json", ...capability.inputs])],
      settings: { identity: capability.identity, selection },
    },
    async verify() {
      try {
        const requested = query();
        const report = await runModelCheck(model, requested, await capability.load(), { capability: capability.id });
        const { result } = report;
        const detail = snapshotEvidenceData({
          plugin: capability.plugin,
          capability: capability.id,
          model: report.model,
          query: report.query,
          ...(report.engine ? { engine: report.engine } : {}),
          result,
        });
        if (result.status === "verified" || result.status === "refuted") {
          return { verdict: result.status === "verified" ? "passed" : "refuted", basis: "selected-specification", detail };
        }
        return { verdict: result.status === "unsupported" ? "inconclusive" : result.status, basis: "none", reason: result.reason, detail };
      } catch (error) {
        if (error instanceof InvalidEvidence) return { verdict: "invalid", basis: "none", reason: error.message };
        if (error instanceof ModelUnavailable) return { verdict: "inconclusive", basis: "none", reason: error.message };
        throw error;
      }
    },
  };
  return { selection, verifier };
}
