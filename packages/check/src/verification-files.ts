import { link, lstat, mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { observed, type CheckObservation } from "./observation.ts";
import { isSpecificationFingerprint, resolveSpecificationBinding } from "./specification-fingerprint.ts";
import { validateVerificationPlan, type ObligationResult, type VerificationObligation } from "./verification-plan.ts";

export type VerificationFileOptions = Readonly<{ projectRoot?: string }>;
export type VerificationLockCheck = Readonly<{ path: string }> & (
  | Readonly<{ status: "matches" | "missing" }>
  | Readonly<{ status: "invalid"; reason: string }>
  | Readonly<{ status: "changed"; added: readonly string[]; removed: readonly string[]; changed: readonly string[] }>
);

const lockName = "proof-obligations.lock";
const version = 1;
const byId = (a: { id: string }, b: { id: string }) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
const encode = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

function sortedJson(value: CheckObservation): CheckObservation {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(sortedJson);
  const object = value as Readonly<Record<string, CheckObservation>>;
  return Object.fromEntries(Object.keys(object).sort().map((key) => [key, sortedJson(object[key])]));
}

async function snapshot(obligations: readonly VerificationObligation[], root: string) {
  validateVerificationPlan(obligations);
  const entries = [];
  for (const { id, scope, specification, bindings } of [...obligations].sort(byId)) {
    if (specification.projectRoot !== undefined && await realpath(specification.projectRoot) !== root) {
      throw new TypeError(`Obligation ${id} is outside the lock's project root`);
    }
    const { entry, target, fingerprint } = await resolveSpecificationBinding({ ...specification, projectRoot: root });
    entries.push({ id, scope, entry, targetId: target.id, source: target.syntax.span.file, currentFingerprint: fingerprint,
      bindings: [...bindings].sort(byId).map(({ id: bindingId, adapter, reviewedSpecificationFingerprint, options }) => {
        if (typeof adapter !== "string" || !adapter.trim() || !isSpecificationFingerprint(reviewedSpecificationFingerprint)) {
          throw new TypeError(`Invalid adapter or review marker for ${id}/${bindingId}`);
        }
        let data: CheckObservation;
        try { data = sortedJson(observed(options as CheckObservation)); }
        catch (cause) { throw new TypeError(`Lock options for ${id}/${bindingId} must be losslessly JSON-serializable`, { cause }); }
        return { id: bindingId, adapter, reviewedSpecificationFingerprint, options: data };
      }),
    });
  }
  return { version, obligations: entries };
}

async function publishFile<T>(directory: string, text: string, publish: (pending: string) => Promise<T>): Promise<T> {
  const tmp = await mkdtemp(join(directory, ".unvibe-write-"));
  try {
    const pending = join(tmp, "pending");
    await writeFile(pending, text, "utf8");
    return await publish(pending);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

/** Write a deterministic inventory, without executing bindings or updating their review markers. */
export async function writeVerificationLock(obligations: readonly VerificationObligation[], { projectRoot = process.cwd() }: VerificationFileOptions = {}): Promise<string> {
  const root = await realpath(projectRoot);
  const path = join(root, lockName);
  await publishFile(root, encode(await snapshot(obligations, root)), (pending) => rename(pending, path));
  return path;
}

function indexLock(text: string): Map<string, string> {
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== "object" || !("version" in value) || value.version !== version ||
    !("obligations" in value) || !Array.isArray(value.obligations)) throw new Error("Unsupported verification lock format");
  const indexed = new Map<string, string>();
  for (const obligation of value.obligations) {
    if (!obligation || typeof obligation.id !== "string" || !obligation.id.trim() || indexed.has(obligation.id)) {
      throw new Error("Invalid or duplicate obligation ID in the lock");
    }
    indexed.set(obligation.id, encode(sortedJson(obligation)));
  }
  return indexed;
}

/** Compare the stored lock to the current plan without modifying the checkout. */
export async function checkVerificationLock(obligations: readonly VerificationObligation[], { projectRoot = process.cwd() }: VerificationFileOptions = {}): Promise<VerificationLockCheck> {
  const root = await realpath(projectRoot);
  const path = join(root, lockName);
  const expected = encode(await snapshot(obligations, root));
  let recorded: string;
  try { recorded = await readFile(path, "utf8"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { path, status: "missing" };
    throw error;
  }
  if (recorded === expected) return { path, status: "matches" };
  let before: Map<string, string>;
  try { before = indexLock(recorded); }
  catch (error) { return { path, status: "invalid", reason: error instanceof Error ? error.message : String(error) }; }
  const after = indexLock(expected);
  return { path, status: "changed", added: [...after.keys()].filter((id) => !before.has(id)),
    removed: [...before.keys()].filter((id) => !after.has(id)).sort(),
    changed: [...after.keys()].filter((id) => before.has(id) && before.get(id) !== after.get(id)) };
}

/** Store each execution under a timestamped path, separately from the reviewed lock. */
export async function writeVerificationReport(obligations: readonly ObligationResult[], { projectRoot = process.cwd() }: VerificationFileOptions = {}): Promise<string> {
  const createdAt = new Date().toISOString();
  const timestamp = createdAt.replaceAll(":", "-");
  const root = await realpath(projectRoot);
  const directory = join(root, ".unvibe");
  const runs = join(directory, "runs");
  for (const path of [directory, runs]) {
    await mkdir(path, { recursive: true });
    if (!(await lstat(path)).isDirectory()) throw new Error(".unvibe and its runs directory must be real project directories");
  }
  return publishFile(runs, encode({ version, createdAt, obligations }), async (pending) => {
    for (let sequence = 0; ; sequence++) {
      const path = join(runs, `${timestamp}-${String(sequence).padStart(3, "0")}.json`);
      try {
        // A hard link publishes the complete file atomically without overwriting an existing run.
        await link(pending, path);
        return path;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
    }
  });
}
