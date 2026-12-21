import { createHash } from "node:crypto";
import { registerHooks, isBuiltin } from "node:module";
import { types } from "node:util";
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
// Capture a data graph before hashing or sending it. Native Error serialization
// strips custom fields and retains location-dependent stacks, even in causes.
function errorText(error: Error, key: "name" | "message"): string {
  // Inherited data fields are normal for built-in Errors. Inspect their
  // descriptors without evaluating computed properties anywhere in the chain.
  let value: object | null = error;
  for (let depth = 0; value && depth <= 96; depth++) {
    if (types.isProxy(value)) break;
    const descriptor = Object.getOwnPropertyDescriptor(value,key);
    if (descriptor) {
      if ("value" in descriptor && typeof descriptor.value === "string") return descriptor.value;
      break;
    }
    value = Object.getPrototypeOf(value);
  }
  throw new TypeError(`Cannot capture Error.${key} as a string data field`);
}

function captureGraph(root: unknown) {
  const seen = new WeakMap<object, object>();
  const errors: object[] = [];
  const nullRecords: object[] = [];
  let visited = 0;
  function capture(value: unknown, depth: number): unknown {
    if (++visited > 100_000 || depth > 96) throw new RangeError("Raw outcome capture budget exhausted");
    if (value === null || value === undefined || ["string", "number", "bigint", "boolean"].includes(typeof value)) return value;
    if (typeof value !== "object" || types.isProxy(value)) throw new TypeError("Unsupported raw outcome value");
    const prior = seen.get(value);
    if (prior) return prior;
    const read = (key: PropertyKey) => {
      const property = Object.getOwnPropertyDescriptor(value,key)!;
      if (!("value" in property)) throw new TypeError("Cannot capture an accessor in a raw outcome");
      return capture(property.value,depth+1);
    };
    const copyFields = (target: object, skip: readonly string[] = []) => {
      for (const key of Reflect.ownKeys(value)) {
        if (typeof key === "symbol") throw new TypeError("Cannot capture a symbol key in a raw outcome");
        if (!skip.includes(key)) Object.defineProperty(target,key,{value:read(key),enumerable:true});
      }
    };
    const proto: unknown = Object.getPrototypeOf(value);
    if (types.isNativeError(value)) {
      const error = {name:errorText(value,"name"),message:errorText(value,"message"),payload:{}};
      seen.set(value,error);
      errors.push(error);
      copyFields(error.payload,["stack","name","message"]);
      return error;
    }
    if (proto === Map.prototype && value instanceof Map) {
      if (Reflect.ownKeys(value).length) throw new TypeError("Cannot capture custom Map fields");
      const map = new Map();
      seen.set(value,map);
      for (const [key,item] of value) map.set(capture(key,depth+1),capture(item,depth+1));
      return map;
    }
    if (proto === Set.prototype && value instanceof Set) {
      if (Reflect.ownKeys(value).length) throw new TypeError("Cannot capture custom Set fields");
      const set = new Set();
      seen.set(value,set);
      for (const item of value) set.add(capture(item,depth+1));
      return set;
    }
    if (proto === Date.prototype && value instanceof Date && !Reflect.ownKeys(value).length) {
      const date = new Date(value.getTime());
      seen.set(value,date);
      return date;
    }
    if (proto === Array.prototype && Array.isArray(value)) {
      const items = new Array(value.length);
      seen.set(value,items);
      copyFields(items,["length"]);
      return items;
    }
    if (proto !== null && proto !== Object.prototype) throw new TypeError("Unsupported raw outcome object");
    const record = {};
    seen.set(value,record);
    if (proto === null) nullRecords.push(record);
    copyFields(record);
    return record;
  }
  return {payload:capture(root,0),errors,nullRecords};
}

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
      const captured = captureGraph(raw.value);
      const bytes = serialize([raw.kind,captured]);
      rawDigest = createHash("sha256").update(bytes).digest("hex");
      const [, {payload,errors}] = deserialize(bytes) as [string,ReturnType<typeof captureGraph>];
      const value = raw.kind !== "target-threw" || errors.includes(payload as object) ? payload : {
        name:"ThrownValue",message:payload !== null && typeof payload === "object" ? "Non-Error object thrown" : String(payload),payload,
      };
      port.postMessage({kind:raw.kind,value,rawDigest});
    } catch {
      port.postMessage({kind:"execution-fault",reason:"Raw target outcome could not be transported",targetOutcome:raw.kind,rawDigest});
    }
  }
} catch {
  port.postMessage({ kind: "execution-fault", reason: "Pinned module could not be loaded" });
}
