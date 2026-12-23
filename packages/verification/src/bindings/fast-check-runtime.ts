import { fastCheckSamplingProtocol, samplingFunctions, type SamplingFamily } from "@archeonis/unvibe-plugin-api";
import { pluginRegistry } from "../refinement/plugin-registry.ts";
import type { Verifier, VerifierRequest } from "../refinement/verifier-kernel.ts";
import { OracleError } from "../specification/point-oracle.ts";

export type FastCheckRuntime = typeof import("fast-check");

const selected = (root: string, family: SamplingFamily) => pluginRegistry(root).sampling(family);

export async function samplingIdentity(root: string, family: SamplingFamily) {
  const capability = await selected(root, family);
  return capability ? { plugin: capability.plugin, capability: capability.id, identity: capability.identity } : null;
}

// These snapshots only inspect package metadata, so inventory can read them without loading plugins.
const manifestSnapshots = new WeakSet<object>();
export const hasSamplingManifestSnapshot = (verifier: object) => manifestSnapshots.has(verifier);

export function samplingVerifier(verifier: Verifier, family: SamplingFamily): Verifier {
  const withSampler: Verifier = {
    ...verifier,
    snapshotInputs: ({ projectRoot }) => samplingIdentity(projectRoot, family),
  };
  manifestSnapshots.add(withSampler);
  return withSampler;
}

export async function samplingRuntime(root: string, family: SamplingFamily, confirm?: VerifierRequest["confirmInputs"]): Promise<FastCheckRuntime> {
  const capability = await selected(root, family);
  confirm?.(capability ? { plugin: capability.plugin, capability: capability.id, identity: capability.identity } : null);
  if (!capability) throw new OracleError("No compatible sampling plugin is installed. Install @archeonis/unvibe-plugin-fast-check.");
  const plugin = await capability.load();
  const response = await plugin.run({ kind: "sampling", capability: capability.id, family });
  if (response?.kind !== "sampling" || response.protocol !== fastCheckSamplingProtocol || !response.runtime?.__version ||
      !samplingFunctions.every((method) => typeof response.runtime[method] === "function")) {
    throw new TypeError("Invalid fast-check runtime from the selected sampling capability");
  }
  return response.runtime as FastCheckRuntime;
}
