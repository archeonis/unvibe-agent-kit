import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ObligationOutcome } from "../core/obligation.ts";

const format = "unvibe-relation-lock-v3";
export const fields = ["definition", "subject", "reference", "verifier"] as const;
export type Inputs = Record<typeof fields[number], string>;
export type RefinementRecord = Readonly<{
  status: "verified" | "refuted" | "not-falsified" | "invalid" | "incomplete" | "execution-fault";
  digest?: string; strength?: "scoped"; reference?: string; policy?: string; completeness?: string; reason?: string; assumptions?: readonly string[]; dependencies?: readonly string[];
  observations?: readonly Readonly<{ kind: string; input: string; concrete?: string; receipt?: string; rawDigest?: string; targetOutcome?: "returned" | "target-threw" }>[];
}>;
export type RecordEntry = { review?: Inputs; reviewedEvidence?: string; evaluation?: { inputs: Inputs; outcome: ObligationOutcome; artifact?: RefinementRecord } };
export const outcomes = new Set<ObligationOutcome>(["passed", "violation", "inconclusive", "not-run"]);
export const encode = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

function validInputs(value: unknown): value is Inputs {
  return !!value && typeof value === "object" && fields.every((field) => {
    const digest = (value as Partial<Inputs>)[field];
    return typeof digest === "string" && /^[0-9a-f]{64}$/.test(digest);
  });
}

const digestPattern = /^unvibe-verification-v2:[0-9a-f]{64}$/;
function validArtifact(value: RefinementRecord): boolean {
  return !!value && ["verified", "refuted", "not-falsified", "invalid", "incomplete", "execution-fault"].includes(value.status) &&
    (value.digest === undefined || digestPattern.test(value.digest)) &&
    (value.status !== "verified" || (value.strength === "scoped" && !!value.digest)) &&
    (value.observations === undefined || (Array.isArray(value.observations) && value.observations.every((item) => item &&
      typeof item.input === "string" && typeof item.kind === "string" && (item.receipt === undefined || /^unvibe-node-receipt-v1:[0-9a-f]{64}$/.test(item.receipt)))));
}

export async function readLock(path: string): Promise<{ relations: unknown; records: Record<string, RecordEntry> }> {
  let text;
  try { text = await readFile(path, "utf8"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { relations: undefined, records: Object.create(null) };
    throw error;
  }
  const lock = JSON.parse(text);
  if (lock?.format !== format || !Array.isArray(lock.relations) || !lock.records || typeof lock.records !== "object" || Array.isArray(lock.records)) {
    throw new Error("Unsupported obligation lock format (expected unvibe-relation-lock-v3). Delete proof-obligations.lock, evaluate, and review the bindings again.");
  }
  for (const record of Object.values(lock.records) as RecordEntry[]) {
    if (!record || typeof record !== "object" || (record.review !== undefined && !validInputs(record.review)) ||
      (record.reviewedEvidence !== undefined && !digestPattern.test(record.reviewedEvidence)) ||
      (record.evaluation !== undefined && (!record.evaluation || !validInputs(record.evaluation.inputs) || !outcomes.has(record.evaluation.outcome) ||
        (record.evaluation.artifact !== undefined && !validArtifact(record.evaluation.artifact))))) {
      throw new Error("Invalid obligation lock record");
    }
  }
  return { relations: lock.relations, records: Object.assign(Object.create(null), lock.records) };
}

export async function writeLock(base: string, path: string, relations: unknown, records: Record<string, RecordEntry>): Promise<void> {
  const dir = await mkdtemp(join(base, ".obligations-lock-"));
  try {
    const file = join(dir, "lock");
    await writeFile(file, encode({ format, relations, records }));
    await rename(file, path);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
