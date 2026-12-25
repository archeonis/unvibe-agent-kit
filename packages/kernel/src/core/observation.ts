import { isDeepStrictEqual } from "node:util";

export type CheckObservation = null | boolean | number | string | readonly CheckObservation[] | { readonly [key: string]: CheckObservation };

// Compare copies of each observed value, not mutable aliases returned by callbacks.
export function observed(value: CheckObservation): CheckObservation {
  const encoded = JSON.stringify(value);
  const decoded = encoded === undefined ? undefined : JSON.parse(encoded) as CheckObservation;
  if (decoded === undefined || !isDeepStrictEqual(value, decoded)) {
    throw new TypeError("Claim observations must be losslessly JSON-serializable.");
  }
  return decoded;
}
