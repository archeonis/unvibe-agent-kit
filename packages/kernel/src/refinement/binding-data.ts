import { types } from "node:util";

/** Snapshot plain binding data without invoking accessors or inherited properties. */
export function bindingData(value: unknown, label: string): Record<string,unknown> {
  if (!value || typeof value !== "object" || types.isProxy(value) || ![null,Object.prototype].includes(Object.getPrototypeOf(value))) {
    throw new TypeError(`Invalid ${label}: expected plain binding data`);
  }
  const copy: Record<string,unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value,key)!;
    if (typeof key !== "string" || !("value" in descriptor) || !descriptor.enumerable) {
      throw new TypeError(`Invalid ${label}: ${String(key)} must be an enumerable string data property`);
    }
    copy[key] = descriptor.value;
  }
  return copy;
}

export function requiredVerifierKeys(raw: unknown): readonly string[] {
  if (!Array.isArray(raw) || types.isProxy(raw)) throw new TypeError("Invalid required verifier keys");
  const copy: string[] = [];
  // Read only own dense slots. Compare count before iteration to avoid sparse-array work.
  if (Object.keys(raw).length !== raw.length) throw new TypeError("Invalid required verifier keys");
  for (let index = 0; index < raw.length; index++) {
    const slot = Object.getOwnPropertyDescriptor(raw,index);
    if (!slot || !("value" in slot) || typeof slot.value !== "string") throw new TypeError("Invalid required verifier keys");
    copy.push(slot.value);
  }
  return Object.freeze(copy);
}
