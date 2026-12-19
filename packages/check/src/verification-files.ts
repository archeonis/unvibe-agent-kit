import { link, lstat, mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { observed, type CheckObservation } from "./observation.ts";
import { isSpecificationFingerprint, resolveSpecificationBinding } from "./specification-fingerprint.ts";
import { runVerificationPlan, validateVerificationPlan, type ObligationResult, type VerificationAdapter, type VerificationObligation } from "./verification-plan.ts";

export type VerificationFileOptions = Readonly<{ projectRoot?: string }>;
export type VerificationLockWriteOptions = VerificationFileOptions & Readonly<{
  review?: readonly Readonly<{ obligationId: string; bindingId: string }>[];
}>;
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
        if (typeof adapter !== "string" || !adapter.trim() ||
          (reviewedSpecificationFingerprint !== undefined && !isSpecificationFingerprint(reviewedSpecificationFingerprint))) {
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

type Snapshot = Awaited<ReturnType<typeof snapshot>>;
type Entry = Snapshot["obligations"][number];

async function readLock(path: string): Promise<string | undefined> {
  try { return await readFile(path, "utf8"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

function sameTarget(a: Entry, b: Entry) {
  return a.scope === b.scope && a.entry === b.entry && a.targetId === b.targetId && a.source === b.source;
}

function applyReviews(current: Snapshot, previous: ReadonlyMap<string, Entry>, review: VerificationLockWriteOptions["review"], allowInline: boolean) {
  const key = (obligationId: string, bindingId: string) => JSON.stringify([obligationId, bindingId]);
  const selected = new Set(review?.map(({ obligationId, bindingId }) => key(obligationId, bindingId)));
  if (review && selected.size !== review.length) throw new TypeError("Duplicate bindings selected for review");
  for (const entry of current.obligations) {
    const prior = previous.get(entry.id);
    for (const binding of entry.bindings) {
      const match = prior && sameTarget(entry, prior) && prior.bindings.find((candidate) =>
        candidate.id === binding.id && candidate.adapter === binding.adapter &&
        encode(sortedJson(candidate.options)) === encode(binding.options));
      const retained = match ? match.reviewedSpecificationFingerprint : undefined;
      binding.reviewedSpecificationFingerprint = selected.delete(key(entry.id, binding.id)) ? entry.currentFingerprint
        : (allowInline ? binding.reviewedSpecificationFingerprint : undefined) ?? retained;
    }
  }
  if (selected.size) throw new TypeError(`Unknown bindings selected for review: ${[...selected].join(", ")}`);
  return current;
}

/** Write the inventory; only explicitly selected bindings acquire the current fingerprint. */
export async function writeVerificationLock(obligations: readonly VerificationObligation[], { projectRoot = process.cwd(), review }: VerificationLockWriteOptions = {}): Promise<string> {
  const root = await realpath(projectRoot);
  const path = join(root, lockName);
  const recorded = await readLock(path);
  const current = applyReviews(await snapshot(obligations, root), recorded === undefined ? new Map() : indexLock(recorded), review, true);
  await publishFile(root, encode(current), (pending) => rename(pending, path));
  return path;
}

function indexLock(text: string): Map<string, Entry> {
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== "object" || !("version" in value) || value.version !== version ||
    !("obligations" in value) || !Array.isArray(value.obligations)) throw new Error("Unsupported verification lock format");
  const indexed = new Map<string, Entry>();
  for (const obligation of value.obligations) {
    if (!obligation || typeof obligation.id !== "string" || !obligation.id.trim() || indexed.has(obligation.id)) {
      throw new Error("Invalid or duplicate obligation ID in the lock");
    }
    if (!Array.isArray(obligation.bindings)) throw new Error(`Invalid bindings for ${obligation.id} in the lock`);
    const ids = new Set<string>();
    for (const binding of obligation.bindings) {
      if (!binding || typeof binding.id !== "string" || !binding.id.trim() || ids.has(binding.id) ||
        typeof binding.adapter !== "string" || !Object.hasOwn(binding, "options") ||
        (binding.reviewedSpecificationFingerprint !== undefined && !isSpecificationFingerprint(binding.reviewedSpecificationFingerprint))) {
        throw new Error(`Invalid or duplicate binding in ${obligation.id}`);
      }
      ids.add(binding.id);
    }
    indexed.set(obligation.id, obligation);
  }
  return indexed;
}

/** Compare the stored lock to the current plan without modifying the checkout. */
export async function checkVerificationLock(obligations: readonly VerificationObligation[], { projectRoot = process.cwd() }: VerificationFileOptions = {}): Promise<VerificationLockCheck> {
  const root = await realpath(projectRoot);
  const path = join(root, lockName);
  const current = await snapshot(obligations, root);
  const recorded = await readLock(path);
  if (recorded === undefined) return { path, status: "missing" };
  let before: Map<string, Entry>;
  try { before = indexLock(recorded); }
  catch (error) { return { path, status: "invalid", reason: error instanceof Error ? error.message : String(error) }; }
  const expected = encode(applyReviews(current, before, undefined, true));
  if (recorded === expected) return { path, status: "matches" };
  const after = indexLock(expected);
  return { path, status: "changed", added: [...after.keys()].filter((id) => !before.has(id)),
    removed: [...before.keys()].filter((id) => !after.has(id)).sort(),
    changed: [...after.keys()].filter((id) => before.has(id) &&
      encode(sortedJson(before.get(id)! as CheckObservation)) !== encode(sortedJson(after.get(id)! as CheckObservation))) };
}

/** Run a plan using review markers from the lock only. A missing review never executes an adapter. */
export async function runLockedVerificationPlan(obligations: readonly VerificationObligation[], adapters: Readonly<Record<string, VerificationAdapter>>,
  { projectRoot = process.cwd() }: VerificationFileOptions = {}): Promise<readonly ObligationResult[]> {
  const root = await realpath(projectRoot);
  const recorded = await readLock(join(root, lockName));
  const current = applyReviews(await snapshot(obligations, root), recorded === undefined ? new Map() : indexLock(recorded), undefined, false);
  const byObligation = new Map(current.obligations.map((entry) => [entry.id, entry]));
  return runVerificationPlan(obligations.map((obligation) => ({ ...obligation,
    specification: { ...obligation.specification, projectRoot: root },
    bindings: byObligation.get(obligation.id)!.bindings,
  })), adapters);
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
