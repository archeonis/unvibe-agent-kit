import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseStrictJson } from "../core/strict-json.ts";
import { resolveFile } from "./file-availability.ts";
import type { CoverageReplay } from "./sampling-coverage.ts";

function record(value:unknown): value is Record<string,unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isReplay(value:unknown): value is CoverageReplay {
  return record(value) && Object.keys(value).length === 5 && value.version === 1 &&
    typeof value.check === "string" && typeof value.model === "string" &&
    record(value.sources) && Object.values(value.sources).every(digest=>typeof digest === "string" && /^[a-f0-9]{64}$/u.test(digest)) &&
    Array.isArray(value.cases) && value.cases.length <= 10_000 &&
    value.cases.every(row=>record(row) && Object.keys(row).length === (Object.hasOwn(row,"target") ? 3 : 2) &&
      (!Object.hasOwn(row,"target") || typeof row.target === "string") &&
      (typeof row.observation === "string" || row.observation === null) &&
      Array.isArray(row.input) && row.input.every(wire=>typeof wire === "string"));
}

export async function readCoverageReplay(root:string, path:string) {
  const resolved = await resolveFile(root,root,path,"sampling coverage evidence");
  const contents = await readFile(resolve(root,resolved.file));
  if (contents.length > 4_000_000) throw new TypeError("Saved sampling coverage exceeds the evidence limit");
  const data = parseStrictJson(contents.toString("utf8"));
  if (!isReplay(data)) throw new TypeError("Invalid saved sampling coverage evidence");
  return {...resolved,digest:createHash("sha256").update(contents).digest("hex"),data};
}
