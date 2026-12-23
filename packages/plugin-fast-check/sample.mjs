import { fastCheckSamplingProtocol } from "@archeonis/unvibe-plugin-api";

// A separate ESM instance isolates the runner from a project's test hooks and global settings.
const url = new URL(import.meta.resolve("fast-check"));
url.searchParams.set("unvibe-runner", "1");
const runtime = await import(url.href);

export default {
  run({ kind, capability }) {
    if (kind !== "sampling" || capability !== "fast-check") throw new TypeError("Expected the fast-check sampling capability");
    return { kind, protocol: fastCheckSamplingProtocol, runtime };
  },
};
