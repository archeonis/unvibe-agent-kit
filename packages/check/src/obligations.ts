import { createHash } from "node:crypto";
import { globSync, statSync } from "node:fs";
import { mkdtemp, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { isAbsolute, join, matchesGlob, relative, resolve, sep } from "node:path";
import { createDeclarationResolver, type DeclarationReference, type ResolvedDeclaration } from "./declaration-reference.ts";
import { observed, type CheckObservation } from "./observation.ts";

export type ObligationOutcome = "passed" | "violation" | "inconclusive" | "not-run";
export type ObligationBinding = Readonly<{
  id: string;
  /** Tracked verifier inputs, such as the test file, harness and configuration. */
  files: readonly string[];
  /** Implementation files this verifier exercises; defaults to the relation's subject. */
  subject?: readonly string[];
  selection?: CheckObservation;
  run: (context: Readonly<{ projectRoot: string }>) => ObligationOutcome | Promise<ObligationOutcome>;
}>;
const reasoningBinding = "reasoning";
/**
 * `subject` states how the artifact's state is observed. `reference` and `comparison` are derived from the
 * declaration when an obligation has one; otherwise both must be given.
 */
export type ObligationCorrespondence = Readonly<{
  subject: string;
  reference?: string;
  comparison?: string;
}>;
export type ObligationKind = "verified" | "reasoned";
export type ObligationDefinition = Readonly<{
  id: string;
  statement: string;
  /**
   * `reasoned` obligations concern the specification itself (a term's body against its type, a refinement's
   * validity). They have no verifier: a review records that the reasoning was done against the declaration as it
   * is now. `verified` obligations relate the specification to code and are bound to verifiers.
   */
  kind?: ObligationKind;
  declaration?: DeclarationReference;
  correspondence?: ObligationCorrespondence;
  bindings?: readonly ObligationBinding[];
}>;
export type ObligationRelation = Readonly<{
  id: string;
  relation: string;
  /** The implementation's full extent. Files no binding exercises are reported as uncovered. */
  subject?: readonly string[];
  /** Reference files for obligations without a declaration. */
  reference?: readonly string[];
  obligations: readonly ObligationDefinition[];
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
export function expandTrackedPaths(root: string, patterns: readonly string[], allowEmpty = false): string[] {
  if (allowEmpty && !patterns.length) return [];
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
    if (found.size === before && !allowEmpty) throw new TypeError(`Tracked input pattern matched no files: ${pattern}`);
  }
  const result = [...found].filter((path) => !exclude.some((pattern) => matchesGlob(path, pattern))).sort();
  if (!result.length && !allowEmpty) throw new TypeError("Tracked input patterns matched no files");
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
  if (lock?.format !== "unvibe-relation-lock-v2" || !Array.isArray(lock.relations) || !lock.records || typeof lock.records !== "object" || Array.isArray(lock.records)) {
    throw new Error("Unsupported obligation lock format (expected unvibe-relation-lock-v2). Delete proof-obligations.lock, evaluate, and review the bindings again.");
  }
  for (const record of Object.values(lock.records) as RecordEntry[]) {
    if (!record || typeof record !== "object" || (record.review !== undefined && !validInputs(record.review)) ||
      (record.evaluation !== undefined && (!record.evaluation || !validInputs(record.evaluation.inputs) || !outcomes.has(record.evaluation.outcome)))) {
      throw new Error("Invalid obligation lock record");
    }
  }
  return { relations: lock.relations, records: Object.assign(Object.create(null), lock.records) };
}

/** Create a workflow over an explicit relation inventory. */
export function createObligationWorkflow({ projectRoot = process.cwd(), relations }: Readonly<{ projectRoot?: string; relations: readonly ObligationRelation[] }>) {
  const root = resolve(projectRoot);
  const expand = (patterns: readonly string[] | undefined) => patterns?.length ? expandTrackedPaths(root, patterns) : [];
  const config = ordered(relations, "relation").map(({ id: relationId, relation, subject, reference, obligations }) => {
    const relationReference = expand(reference);
    return {
      id: relationId, relation, subject: expand(subject), reference: relationReference,
      obligations: ordered(obligations, `obligation in ${relationId}`).map(({ id, statement, kind = "verified", declaration, correspondence, bindings = [] }) => {
        if (kind === "reasoned" && (!declaration || bindings.length || correspondence)) {
          throw new TypeError(`Reasoned obligation ${id} needs a declaration and takes no bindings or correspondence`);
        }
        if (!declaration && !relationReference.length) throw new TypeError(`Obligation ${id} needs a declaration or a relation reference`);
        if (correspondence) {
          if (typeof correspondence.subject !== "string" || !correspondence.subject.trim()) throw new TypeError(`Obligation ${id} correspondence needs a subject observation`);
          if (declaration && (correspondence.reference !== undefined || correspondence.comparison !== undefined)) {
            throw new TypeError(`Obligation ${id} derives its reference and comparison from its declaration; give only the subject`);
          }
          if (!declaration && (!correspondence.reference?.trim() || !correspondence.comparison?.trim())) {
            throw new TypeError(`Obligation ${id} without a declaration needs a reference and comparison`);
          }
        }
        return { id, statement, kind, ...(declaration ? { declaration } : {}), ...(correspondence ? { correspondence: { ...correspondence } } : {}),
          bindings: ordered(bindings, `binding in ${id}`).map(({ id, files: inputs, subject: covered, selection, run }) => ({
            id, files: expandTrackedPaths(root, inputs), ...(covered ? { subject: covered.length ? expandTrackedPaths(root, covered) : [] } : {}),
            selection: selection === undefined ? undefined : observed(selection), run })) };
      }),
    };
  });
  /** The configured view; declarations are resolved by `inventory()`. */
  function list() {
    return config.map(({ obligations, ...relation }) => ({ ...relation, obligations: obligations.map(({ bindings, declaration, kind, ...obligation }) => ({ ...obligation,
      ...(kind === "reasoned" ? { kind } : {}),
      ...(declaration ? { declaration: { entry: declaration.entry, target: declaration.target } } : {}),
      bindings: bindings.map(({ id, files, subject, selection }) => ({ id, files, ...(subject ? { subject } : {}), ...(selection === undefined ? {} : { selection: observed(selection) }) })) })) }));
  }
  async function resolveAll(base: string) {
    const resolveDeclaration = createDeclarationResolver();
    const result = [];
    for (const relation of config) {
      const obligations = [];
      for (const obligation of relation.obligations) {
        const resolved: ResolvedDeclaration | undefined = obligation.declaration
          ? await resolveDeclaration({ ...obligation.declaration, projectRoot: obligation.declaration.projectRoot ?? base }) : undefined;
        obligations.push({ ...obligation, resolved });
      }
      result.push({ ...relation, obligations });
    }
    return result;
  }
  type Resolved = Awaited<ReturnType<typeof resolveAll>>;
  const effectiveCorrespondence = ({ correspondence, resolved }: Resolved[number]["obligations"][number]) => resolved
    ? { ...(correspondence ? { subject: correspondence.subject } : {}), reference: resolved.name, comparison: resolved.comparison } : correspondence;
  function serialize(resolved: Resolved) {
    return resolved.map(({ id, relation, subject, reference, obligations }) => ({ id, relation, subject, reference,
      obligations: obligations.map((obligation) => {
        const correspondence = effectiveCorrespondence(obligation);
        return { id: obligation.id, statement: obligation.statement, ...(obligation.kind === "reasoned" ? { kind: "reasoned" } : {}),
          ...(obligation.resolved ? { declaration: { entry: obligation.resolved.entry, id: obligation.resolved.id, kind: obligation.resolved.kind } } : {}),
          ...(correspondence ? { correspondence } : {}),
          bindings: obligation.bindings.map(({ id, files, subject, selection }) => ({ id, files, ...(subject ? { subject } : {}), ...(selection === undefined ? {} : { selection }) })) };
      }) }));
  }
  async function snapshot(resolved: Resolved, base: string) {
    const read = new Map<string, Promise<string>>();
    const digest = async (paths: readonly string[]) => hash(encode(await Promise.all(paths.map(async (path) => {
      if (!read.has(path)) read.set(path, (async () => {
        const real = await realpath(join(base, path));
        const rel = relative(base, real);
        if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error(`Tracked input escapes project: ${path}`);
        if (rel === "proof-obligations.lock") throw new Error(`Tracked input aliases verification output: ${path}`);
        return hash(await readFile(real));
      })());
      return [path, await read.get(path)];
    }))));
    const inventory = [];
    for (const relation of resolved) {
      const relationSubject = await digest(relation.subject);
      const relationReference = await digest(relation.reference);
      for (const obligation of relation.obligations) {
        const { correspondence, resolved: declaration } = obligation;
        const definition = hash(encode([relation.id, relation.relation, obligation.id, obligation.statement, obligation.kind, declaration?.id ?? null,
          correspondence?.subject ?? null, declaration ? null : correspondence?.reference ?? null, declaration ? null : correspondence?.comparison ?? null]));
        const reference = declaration ? hash(declaration.fingerprint) : relationReference;
        const bindings: { id: string; run?: ObligationBinding["run"]; key: string; inputs: Inputs }[] = [];
        if (obligation.kind === "reasoned") {
          bindings.push({ id: reasoningBinding, key: key(relation.id, obligation.id, reasoningBinding),
            inputs: { definition, subject: hash("[]"), reference, verifier: hash("reasoning-v1") } });
        }
        for (const binding of obligation.bindings) {
          const filesDigest = await digest(binding.files);
          const verifier = binding.selection === undefined ? filesDigest : hash(encode([filesDigest, binding.selection]));
          const subject = binding.subject ? await digest(binding.subject) : relationSubject;
          bindings.push({ id: binding.id, run: binding.run, key: key(relation.id, obligation.id, binding.id), inputs: { definition, subject, reference, verifier } });
        }
        inventory.push({ relationId: relation.id, obligationId: obligation.id, kind: obligation.kind, bindings });
      }
    }
    return inventory;
  }
  type Inventory = Awaited<ReturnType<typeof snapshot>>;
  const drift = (current: Inputs, previous?: Inputs) => previous ? fields.filter((field) => current[field] !== previous[field]) : [...fields];
  function report(inventory: Inventory, records: Record<string, RecordEntry>) {
    return inventory.map(({ relationId, obligationId, kind, bindings }) => {
      const states = bindings.map(({ id, key, inputs }) => {
        const { review, evaluation } = records[key] ?? {};
        return { id, reviewed: review !== undefined, outcome: evaluation?.outcome ?? "not-run",
          reviewDrift: drift(inputs, review), evaluationDrift: kind === "reasoned" ? [] : drift(inputs, evaluation?.inputs) };
      });
      const current = states.filter((state) => !state.reviewDrift.length && !state.evaluationDrift.length);
      const assessment: "challenged" | "corroborated" | "reasoned" | "unknown" = kind === "reasoned"
        ? (current.length === states.length ? "reasoned" : "unknown")
        : current.some(({ outcome }) => outcome === "violation") ? "challenged"
          : states.length > 0 && current.length === states.length && current.every(({ outcome }) => outcome === "passed") ? "corroborated" : "unknown";
      return { relationId, obligationId, kind, assessment, bindings: states };
    });
  }
  /** Relations where some binding names its own subject; files no binding exercises are listed. */
  function uncovered(resolved: Resolved) {
    return resolved.flatMap((relation) => {
      const bindings = relation.obligations.flatMap(({ bindings }) => bindings);
      if (!bindings.some(({ subject }) => subject)) return [];
      const covered = new Set(bindings.flatMap(({ subject }) => subject ?? relation.subject));
      const files = relation.subject.filter((file) => !covered.has(file));
      return files.length ? [{ relationId: relation.id, files }] : [];
    });
  }
  async function load() {
    const base = await realpath(projectRoot);
    const path = join(base, "proof-obligations.lock");
    const resolved = await resolveAll(base);
    const inventory = await snapshot(resolved, base);
    const locked = await readLock(path);
    return { root: base, path, resolved, inventory, records: locked.records, inventoryChanged: encode(locked.relations) !== encode(serialize(resolved)) };
  }
  async function save(base: string, path: string, resolved: Resolved, inventory: Inventory, records: Record<string, RecordEntry>) {
    const current = Object.fromEntries(inventory.flatMap(({ bindings }) => bindings.flatMap(({ key }) => records[key] ? [[key, records[key]]] : [])));
    const dir = await mkdtemp(join(base, ".obligations-lock-"));
    try {
      const file = join(dir, "lock");
      await writeFile(file, encode({ format: "unvibe-relation-lock-v2", relations: serialize(resolved), records: current }));
      await rename(file, path);
    } finally { await rm(dir, { recursive: true, force: true }); }
    return report(inventory, records);
  }
  return {
    list,
    async inventory() { return serialize(await resolveAll(await realpath(projectRoot))); },
    async status() {
      const { resolved, inventory, records, inventoryChanged } = await load();
      return { inventoryChanged, obligations: report(inventory, records), uncovered: uncovered(resolved) };
    },
    async review(selection: readonly ObligationReview[]) {
      const { root: base, path, resolved, inventory, records } = await load();
      const bindings = new Map(inventory.flatMap(({ bindings }) => bindings.map((binding) => [binding.key, binding])));
      for (const { relationId, obligationId, bindingId } of selection) {
        const id = key(relationId, obligationId, bindingId);
        const binding = bindings.get(id);
        if (!binding) throw new TypeError(`Unknown review binding: ${id}`);
        records[id] = { ...records[id], review: binding.inputs };
      }
      return save(base, path, resolved, inventory, records);
    },
    async evaluate() {
      const { root: base, path, resolved, inventory, records } = await load();
      for (const { bindings } of inventory) for (const { key, inputs, run } of bindings) {
        if (!run) continue;
        let outcome: ObligationOutcome;
        try { outcome = await run({ projectRoot: base }); } catch { outcome = "inconclusive"; }
        records[key] = { ...records[key], evaluation: { inputs, outcome: outcomes.has(outcome) ? outcome : "inconclusive" } };
      }
      if (encode(inventory) !== encode(await snapshot(await resolveAll(base), base))) throw new Error("Tracked inputs changed during evaluation; lock not updated");
      return save(base, path, resolved, inventory, records);
    },
  };
}
