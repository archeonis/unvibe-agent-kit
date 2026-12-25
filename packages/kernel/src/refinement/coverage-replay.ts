import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseStrictJson } from "../core/strict-json.ts";
import { resolveFile } from "./file-availability.ts";
import { environmentTranscript } from "../bindings/environment-tape.ts";
import type { CoverageReplay } from "./sampling-coverage.ts";

function record(value:unknown): value is Record<string,unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isReplay(value:unknown): value is CoverageReplay {
  const digest = (value:unknown) => typeof value === "string" && /^[a-f0-9]{64}$/u.test(value);
  return record(value) &&
    (value.version === 1 && Object.keys(value).length === 5 && !Object.hasOwn(value,"scope") ||
     (value.version === 2 || value.version === 3) && Object.keys(value).length === (Object.hasOwn(value,"proofs") ? 7 : 6) && digest(value.scope) &&
       (!Object.hasOwn(value,"proofs") || Array.isArray(value.proofs) && value.proofs.every(proof=>typeof proof === "string"))) &&
    typeof value.check === "string" && typeof value.model === "string" &&
    record(value.sources) && Object.values(value.sources).every(digest) &&
    Array.isArray(value.cases) && value.cases.length <= 10_000 &&
    value.cases.every((row,index)=>record(row) && Object.keys(row).every(key=>
      (value.version === 3 ? ["input","observation","target","initial","failure","prefix","environment"] :
        value.version === 2 ? ["input","observation","target","initial","failure","prefix"] : ["input","observation","target"]).includes(key)) &&
      (value.version !== 3 || typeof row.environment === "string") &&
      (value.version === 1 || typeof row.initial === "string") &&
      (!Object.hasOwn(row,"prefix") || typeof row.prefix === "string" && row.observation === null) &&
      (!Object.hasOwn(row,"target") || typeof row.target === "string") &&
      (!Object.hasOwn(row,"failure") || typeof row.failure === "string" && row.observation === null && index === (value.cases as unknown[]).length-1) &&
      (typeof row.observation === "string" || row.observation === null) &&
      Array.isArray(row.input) && row.input.every(wire=>typeof wire === "string"));
}

export async function readCoverageReplay(root:string, path:string) {
  const resolved = await resolveFile(root,root,path,"sampling coverage evidence");
  const contents = await readFile(resolve(root,resolved.file));
  if (contents.length > 4_000_000) throw new TypeError("Saved sampling coverage exceeds the evidence limit");
  const data = parseStrictJson(contents.toString("utf8"));
  if (!isReplay(data)) throw new TypeError("Invalid saved sampling coverage evidence");
  if (data.version === 3) data.cases.forEach(row=>environmentTranscript(row.environment!));
  return {...resolved,digest:createHash("sha256").update(contents).digest("hex"),data};
}
