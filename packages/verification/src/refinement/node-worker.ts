import { createHash } from "node:crypto";
import { registerHooks, isBuiltin } from "node:module";
import { deserialize, serialize } from "node:v8";
import { parentPort, workerData } from "node:worker_threads";

const data = workerData as { entry: string; allowed: string[]; target: string; args: unknown[] };
const port = parentPort!;
const allowed = new Set(data.allowed);
// Pin module resolution, not OS permissions. Registered artifacts are trusted.
registerHooks({ resolve(specifier, context, next) {
  const resolved = next(specifier, context);
  if (!isBuiltin(resolved.url) && !allowed.has(resolved.url)) throw new Error("Module outside the pinned build snapshot");
  return resolved;
} });
try {
  const exports = await import(data.entry);
  if (typeof exports[data.target] !== "function") port.postMessage({ kind: "invalid", reason: "Pinned export is not callable" });
  else {
    const invoke = exports[data.target];
    let raw: { kind: "returned" | "target-threw"; value: unknown };
    try { raw = { kind: "returned", value: await invoke(...data.args) }; }
    catch (error) { raw = { kind: "target-threw", value: error }; }
    let rawDigest: string | undefined;
    try {
      let identity: readonly ["raw" | "error", unknown] = ["raw", raw.value];
      let thrownMessage: string | undefined;
      if (raw.kind === "target-threw") {
        if (raw.value instanceof Error) {
          const error = raw.value;
          // Stack text contains the temporary build path; retain the stable
          // Error fields and its own data properties (including cause/code).
          const properties = Object.getOwnPropertyNames(error).filter((key) => key !== "stack" && key !== "name" && key !== "message").sort()
            .map((key) => {
              const property = Object.getOwnPropertyDescriptor(error,key)!;
              if (!("value" in property)) throw new TypeError("Cannot transport accessor in thrown Error");
              return [key,property.value] as const;
            });
          const {name,message} = error;
          if (typeof name !== "string" || typeof message !== "string") throw new TypeError("Invalid thrown Error fields");
          identity = ["error", {name,message,payload:Object.fromEntries(properties)}];
        } else {
          const value = raw.value;
          thrownMessage = value !== null && (typeof value === "object" || typeof value === "function")
            ? `Non-Error ${typeof value} thrown` : String(value);
        }
      }
      // Adapt the captured data, not a second read of the target object.
      const bytes = serialize([raw.kind, identity]);
      rawDigest = createHash("sha256").update(bytes).digest("hex");
      const [, [,payload]] = deserialize(bytes) as [string, [string, unknown]];
      const value = thrownMessage === undefined ? payload : {name:"ThrownValue",message:thrownMessage,payload};
      port.postMessage({kind:raw.kind,value,rawDigest});
    } catch {
      port.postMessage({kind:"execution-fault",reason:"Raw target outcome could not be transported",targetOutcome:raw.kind,rawDigest});
    }
  }
} catch {
  port.postMessage({ kind: "execution-fault", reason: "Pinned module could not be loaded" });
}
