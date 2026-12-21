import { createHash } from "node:crypto";
import { registerHooks, isBuiltin } from "node:module";
import { serialize } from "node:v8";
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
      let value = raw.value;
      let identity: unknown = ["raw", value];
      if (raw.kind === "target-threw") {
        if (value instanceof Error) {
          const detail = {name:value.name,message:value.message};
          // Stack text contains the temporary build path. Preserve the stable
          // exception contents and independently encode custom error data.
          const properties = Object.getOwnPropertyNames(value).filter((key) => key !== "stack" && key !== "name" && key !== "message").sort()
            .map((key) => [key, Object.getOwnPropertyDescriptor(value,key)?.value]);
          identity = ["error", detail, properties];
          value = detail;
        } else {
          const message = value !== null && (typeof value === "object" || typeof value === "function")
            ? `Non-Error ${typeof value} thrown` : String(value);
          value = {name:"ThrownValue",message};
        }
      }
      rawDigest = createHash("sha256").update(serialize([raw.kind, identity])).digest("hex");
      port.postMessage({kind:raw.kind,value,rawDigest});
    } catch {
      port.postMessage({kind:"execution-fault",reason:"Raw target outcome could not be transported",targetOutcome:raw.kind,rawDigest});
    }
  }
} catch {
  port.postMessage({ kind: "execution-fault", reason: "Pinned module could not be loaded" });
}
