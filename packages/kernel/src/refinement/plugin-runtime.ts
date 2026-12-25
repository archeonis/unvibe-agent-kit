import type { ObservationBatch, ObservationHost, ObservationRequest, ObservationSource, VerificationPlugin } from "@archeonis/unvibe-plugin-api";

export const pluginApiVersion = 4;
export const modelCheckClaims = Object.freeze(["truth", "inhabitation", "invariant", "deadlock-free", "leads-to", "simulation", "no-silent-divergence", "no-preterminal-cycles", "constructive", "reachability", "precedence", "never-after", "at-most-once", "inclusion"] as const);

export const fastCheckSamplingProtocol = "fast-check";
export const samplingFunctions = Object.freeze(["array", "asyncProperty", "bigInt", "boolean", "check", "constant",
  "constantFrom", "integer", "nat", "oneof", "pre", "sample", "string", "tuple", "uniqueArray"] as const);

export function validateObservationBatch(value: unknown): ObservationBatch {
  const batch = value as { status?: unknown; reason?: unknown; rows?: unknown } | null;
  if ((batch?.status === "incomplete" || batch?.status === "invalid" || batch?.status === "input-drift") && typeof batch.reason === "string" && batch.reason.trim()) {
    return { status: batch.status, reason: batch.reason };
  }
  if (batch?.status !== "complete" || !Array.isArray(batch.rows)) {
    throw new TypeError("Invalid observation batch status or rows");
  }
  const rows = Array.from(batch.rows, (row) => {
    if (typeof row?.value !== "string") throw new TypeError("Expected an encoded Unvibe observation value");
    const location = row.location;
    if (location === undefined) return { value: row.value };
    const { file, line, column } = location ?? {};
    if (typeof file !== "string" || /[\\:\x00-\x1f]/u.test(file) ||
        file.split("/").some((part) => !part || part === "." || part === "..") ||
        !Number.isSafeInteger(line) || line < 1 || !Number.isSafeInteger(column) || column < 1) {
      throw new TypeError("Expected a project-relative source location");
    }
    return { value: row.value, location: { file, line, column } };
  });
  return { status: "complete", rows };
}

export async function collectObservation(plugin: VerificationPlugin, request: ObservationRequest, host: ObservationHost) {
  const response = await plugin.run({ kind: "observation", request, host });
  if (response?.kind !== "observation") throw new TypeError("Expected an observation response from the plugin");
  return validateObservationBatch(response.batch);
}

export async function observeValue<Request, Value>(source: ObservationSource<Request, Value>, request: Request) {
  return source.observe(request);
}
