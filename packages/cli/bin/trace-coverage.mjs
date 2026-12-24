import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const sha256 = /^[a-f0-9]{64}$/u;
const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value) => typeof value === "string" && !!value.trim();
const fields = (value, names) => record(value) && Object.keys(value).length === names.length &&
  names.every((name)=>Object.hasOwn(value,name));

/** Load explicitly trusted evidence for a finite deterministic trace driver. */
export async function readTraceCoverage(root, path) {
  const bytes = await readFile(resolve(root ?? process.cwd(),path));
  const evidence = JSON.parse(bytes.toString("utf8"));
  if (!fields(evidence,["id","attestations"]) || !text(evidence.id) || !Array.isArray(evidence.attestations)) {
    throw new TypeError("Expected a trace coverage authority id and attestations");
  }
  const claims = new Map();
  for (const item of evidence.attestations) {
    if (!fields(item,["claim","modelDigest","specificationDigest","artifact","symbol","sourceDigests","reset","determinism","passiveEvents"]) ||
        ![item.claim,item.modelDigest,item.artifact,item.symbol,item.reset,item.determinism].every(text) ||
        typeof item.specificationDigest !== "string" || !sha256.test(item.specificationDigest) || item.passiveEvents !== "none" ||
        !record(item.sourceDigests) || !Object.keys(item.sourceDigests).length ||
        !Object.entries(item.sourceDigests).every(([key,digest])=>text(key) && typeof digest === "string" && sha256.test(digest)) ||
        claims.has(item.claim)) {
      throw new TypeError("Expected unique trace attestations with exact pins, reset and determinism justifications, and no passive events");
    }
    claims.set(item.claim,item);
  }
  return {
    id:evidence.id,
    digest:createHash("sha256").update(bytes).digest("hex"),
    justifyDeterminism({claim,modelDigest,specificationDigest,artifact,symbol,sourceDigests}) {
      const expected = claims.get(claim);
      if (!expected || expected.modelDigest !== modelDigest || expected.specificationDigest !== specificationDigest ||
          expected.artifact !== artifact || expected.symbol !== symbol ||
          Object.keys(expected.sourceDigests).length !== Object.keys(sourceDigests).length ||
          !Object.entries(sourceDigests).every(([path,digest])=>Object.hasOwn(expected.sourceDigests,path) && expected.sourceDigests[path] === digest)) {
        return undefined;
      }
      return "Reset: "+expected.reset+" Determinism: "+expected.determinism+" Passive events: none.";
    },
  };
}
