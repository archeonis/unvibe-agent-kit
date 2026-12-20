import { registerHooks, isBuiltin } from "node:module";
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
    let observation;
    try { observation = { kind: "returned", value: await invoke(...data.args) }; }
    catch (error) {
      observation = { kind: "target-threw", value: error instanceof Error ? { name: error.name, message: error.message } : { name: "ThrownValue", message: String(error) } };
    }
    port.postMessage(observation);
  }
} catch {
  port.postMessage({ kind: "execution-fault", reason: "Pinned module could not be loaded or its raw outcome could not be transported" });
}
