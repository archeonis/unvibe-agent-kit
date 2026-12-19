import { createHash } from "node:crypto";
import { globSync, statSync } from "node:fs";
import { mkdtemp, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { isAbsolute, join, matchesGlob, relative, resolve, sep } from "node:path";
import { observed, type CheckObservation } from "./observation.ts";

export type ObligationOutcome = "passed" | "violation" | "inconclusive" | "not-run";
export type ObligationBinding = Readonly<{
  id: string;
  files: readonly string[];
  selection?: CheckObservation;
  run: (context: Readonly<{ projectRoot: string }>) => ObligationOutcome | Promise<ObligationOutcome>;
}>;
export type ObligationCorrespondence = Readonly<{
  subject: string;
  reference: string;
  comparison: string;
}>;
export type ObligationRelation = Readonly<{
  id: string;
  relation: string;
  subject: readonly string[];
  reference: readonly string[];
  obligations: readonly Readonly<{ id: string; statement: string; correspondence?: ObligationCorrespondence; bindings?: readonly ObligationBinding[] }>[];
}>;
export type ObligationReview = Readonly<{ relationId: string; obligationId: string; bindingId: string }>;
const fields = ["definition", "subject", "reference", "verifier"] as const;
type Inputs = Record<typeof fields[number], string>;
type RecordEntry = { review?: Inputs; evaluation?: { inputs: Inputs; outcome: ObligationOutcome } };
const outcomes = new Set<ObligationOutcome>(["passed", "violation", "inconclusive", "not-run"]);
const encode = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
const hash = (bytes: string | Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const key = (...parts: string[]) => JSON.stringify(parts);
const compare = (a: { id: string }, b: { id: string }) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

function ordered<T extends { id: string }>(values: readonly T[], label: string): T[] {
  if (values.some(({ id }) => !id.trim()) || new Set(values.map(({ id }) => id)).size !== values.length) {
    throw new TypeError(`Empty or duplicate ${label} ID`);
  }
  return [...values].sort(compare);
}

const magic = /[*?[\]{}()!+@]/;

/** Resolve explicit paths and glob patterns to a sorted project-relative file list. */
function files(root: string, patterns: readonly string[]): string[] {
  const include = patterns.filter((pattern) => !pattern.startsWith("!"));
  const exclude = patterns.filter((pattern) => pattern.startsWith("!")).map((pattern) => pattern.slice(1));
  if (!include.length || patterns.some((pattern, index) => patterns.indexOf(pattern) !== index) ||
    [...include, ...exclude].some((path) => !path || isAbsolute(path) || path.includes(":") || path.includes("\\") ||
      path.split("/").some((part) => !part || part === "." || part === "..") || path === "proof-obligations.lock")) {
    throw new TypeError("Tracked inputs must be distinct project-relative files or glob patterns outside verification output");
  }
  const found = new Set<string>();
  for (const pattern of include) {
    if (!magic.test(pattern)) { found.add(pattern); continue; }
    const before = found.size;
    const matches = globSync(pattern, { cwd: root, exclude: (name) => name === "node_modules" || name === ".git" });
    for (const match of matches) {
      const path = match.split(sep).join("/");
      if (path !== "proof-obligations.lock" && statSync(resolve(root, path)).isFile() && !exclude.some((pattern) => matchesGlob(path, pattern))) found.add(path);
    }
    if (found.size === before) throw new TypeError(`Tracked input pattern matched no files: ${pattern}`);
  }
  const result = [...found].filter((path) => !exclude.some((pattern) => matchesGlob(path, pattern))).sort();
  if (!result.length) throw new TypeError("Tracked input patterns matched no files");
  return result;
}

function validInputs(value: unknown): value is Inputs {
  return !!value && typeof value === "object" && fields.every((field) => {
    const digest = (value as Partial<Inputs>)[field];
    return typeof digest === "string" && /^[0-9a-f]{64}$/.test(digest);
  });
}

async function readLock(path: string): Promise<{ relations: unknown; records: Record<string, RecordEntry> }> {
  let text;
  try { text = await readFile(path, "utf8"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { relations: undefined, records: Object.create(null) };
    throw error;
  }
  const lock = JSON.parse(text);
  if (lock?.format !== "unvibe-relation-lock-v1" || !Array.isArray(lock.relations) || !lock.records || typeof lock.records !== "object" || Array.isArray(lock.records)) {
    throw new Error("Unsupported obligation lock format; migrate the existing lock explicitly");
  }
  for (const record of Object.values(lock.records) as RecordEntry[]) {
    if (!record || typeof record !== "object" || (record.review !== undefined && !validInputs(record.review)) ||
      (record.evaluation !== undefined && (!record.evaluation || !validInputs(record.evaluation.inputs) || !outcomes.has(record.evaluation.outcome)))) {
      throw new Error("Invalid obligation lock record");
    }
  }
  return { relations: lock.relations, records: Object.assign(Object.create(null), lock.records) };
}

/** Create a script-friendly workflow for an explicit relation inventory. */
export function createObligationWorkflow({ projectRoot = process.cwd(), relations }: Readonly<{ projectRoot?: string; relations: readonly ObligationRelation[] }>) {
  const root = resolve(projectRoot);
  const config = ordered(relations, "relation").map(({ id, relation, subject, reference, obligations }) => ({
    id, relation, subject: files(root, subject), reference: files(root, reference), obligations: ordered(obligations, `obligation in ${id}`).map(({ id, statement, correspondence, bindings = [] }) => ({
      id, statement, ...(correspondence ? { correspondence: { ...correspondence } } : {}), bindings: ordered(bindings, `binding in ${id}`).map(({ id, files: inputs, selection, run }) => ({ id, files: files(root, inputs), selection: selection === undefined ? undefined : observed(selection), run })),
    })),
  }));
  function list() {
    return config.map(({ obligations, subject, reference, ...relation }) => ({ ...relation, subject: [...subject], reference: [...reference],
      obligations: obligations.map(({ bindings, correspondence, ...obligation }) => ({ ...obligation,
        ...(correspondence ? { correspondence: { ...correspondence } } : {}), bindings: bindings.map(({ id, files, selection }) => ({ id, files: [...files], ...(selection === undefined ? {} : { selection: observed(selection) }) })) })),
    }));
  }
  async function snapshot(root: string) {
    const read = new Map<string, Promise<string>>();
    const digest = async (paths: readonly string[]) => hash(encode(await Promise.all(paths.map(async (path) => {
      if (!read.has(path)) read.set(path, (async () => {
        const real = await realpath(join(root, path));
        const rel = relative(root, real);
        if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error(`Tracked input escapes project: ${path}`);
        if (rel === "proof-obligations.lock") throw new Error(`Tracked input aliases verification output: ${path}`);
        return hash(await readFile(real));
      })());
      return [path, await read.get(path)];
    }))));
    const inventory = [];
    for (const relation of config) {
      const subject = await digest(relation.subject);
      const reference = await digest(relation.reference);
      for (const obligation of relation.obligations) {
        const definition = hash(encode([relation.id, relation.relation, obligation.id, obligation.statement,
          ...(obligation.correspondence ? [[obligation.correspondence.subject, obligation.correspondence.reference, obligation.correspondence.comparison]] : []),
        ]));
        const bindings = [];
        for (const binding of obligation.bindings) {
          const filesDigest = await digest(binding.files);
          const verifier = binding.selection === undefined ? filesDigest : hash(encode([filesDigest, binding.selection]));
          bindings.push({ id: binding.id, run: binding.run,
            key: key(relation.id, obligation.id, binding.id), inputs: { definition, subject, reference, verifier } });
        }
        inventory.push({ relationId: relation.id, obligationId: obligation.id, bindings });
      }
    }
    return inventory;
  }
  type Inventory = Awaited<ReturnType<typeof snapshot>>;
  const drift = (current: Inputs, previous?: Inputs) => previous ? fields.filter((field) => current[field] !== previous[field]) : [...fields];
  function report(inventory: Inventory, records: Record<string, RecordEntry>) {
    return inventory.map(({ relationId, obligationId, bindings }) => {
      const states = bindings.map(({ id, key, inputs }) => {
        const { review, evaluation } = records[key] ?? {};
        return { id, reviewed: review !== undefined, outcome: evaluation?.outcome ?? "not-run",
          reviewDrift: drift(inputs, review), evaluationDrift: drift(inputs, evaluation?.inputs) };
      });
      const current = states.filter((state) => !state.reviewDrift.length && !state.evaluationDrift.length);
      const assessment: "challenged" | "corroborated" | "unknown" = current.some(({ outcome }) => outcome === "violation") ? "challenged"
        : states.length > 0 && current.length === states.length && current.every(({ outcome }) => outcome === "passed") ? "corroborated" : "unknown";
      return { relationId, obligationId, assessment, bindings: states };
    });
  }
  async function load() {
    const root = await realpath(projectRoot);
    const path = join(root, "proof-obligations.lock");
    const inventory = await snapshot(root);
    const locked = await readLock(path);
    return { root, path, inventory, records: locked.records, inventoryChanged: encode(locked.relations) !== encode(list()) };
  }
  async function save(root: string, path: string, inventory: Inventory, records: Record<string, RecordEntry>) {
    const current = Object.fromEntries(inventory.flatMap(({ bindings }) => bindings.flatMap(({ key }) => records[key] ? [[key, records[key]]] : [])));
    const dir = await mkdtemp(join(root, ".obligations-lock-"));
    try {
      const file = join(dir, "lock");
      await writeFile(file, encode({ format: "unvibe-relation-lock-v1", relations: list(), records: current }));
      await rename(file, path);
    } finally { await rm(dir, { recursive: true, force: true }); }
    return report(inventory, records);
  }
  return {
    list,
    async status() {
      const { inventory, records, inventoryChanged } = await load();
      return { inventoryChanged, obligations: report(inventory, records) };
    },
    async review(selection: readonly ObligationReview[]) {
      const { root, path, inventory, records } = await load();
      const bindings = new Map(inventory.flatMap(({ bindings }) => bindings.map((binding) => [binding.key, binding])));
      for (const { relationId, obligationId, bindingId } of selection) {
        const id = key(relationId, obligationId, bindingId);
        const binding = bindings.get(id);
        if (!binding) throw new TypeError(`Unknown review binding: ${id}`);
        records[id] = { ...records[id], review: binding.inputs };
      }
      return save(root, path, inventory, records);
    },
    async evaluate() {
      const { root, path, inventory, records } = await load();
      for (const { bindings } of inventory) for (const { key, inputs, run } of bindings) {
        let outcome: ObligationOutcome;
        try { outcome = await run({ projectRoot: root }); } catch { outcome = "inconclusive"; }
        records[key] = { ...records[key], evaluation: { inputs, outcome: outcomes.has(outcome) ? outcome : "inconclusive" } };
      }
      if (encode(inventory) !== encode(await snapshot(root))) throw new Error("Tracked inputs changed during evaluation; lock not updated");
      return save(root, path, inventory, records);
    },
  };
}
