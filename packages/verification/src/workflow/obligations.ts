import { encodePoint, identifyScope, pointKey, semanticEvaluatorRevision, verifySelection } from "@archeonis/unvibe-language";
import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { createDeclarationResolver, type ResolvedDeclaration } from "../specification/declaration-reference.ts";
import { observed } from "../core/observation.ts";

import type { ObligationBinding, ObligationOutcome, ObligationRelation, ObligationReview } from "../core/obligation.ts";
import { expandTrackedPaths } from "../core/tracked-paths.ts";

import { encode, fields, outcomes, readLock, writeLock, type Inputs, type RecordEntry, type RefinementRecord } from "./lock.ts";

class ArtifactSnapshotDrift extends Error {
  constructor() { super("Tracked inputs changed during evaluation; lock not updated"); }
}

const reasoningBinding = "reasoning";
const hash = (bytes: string | Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const key = (...parts: string[]) => JSON.stringify(parts);
const compare = (a: { id: string }, b: { id: string }) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

function ordered<T extends { id: string }>(values: readonly T[], label: string): T[] {
  if (values.some(({ id }) => !id.trim()) || new Set(values.map(({ id }) => id)).size !== values.length) {
    throw new TypeError(`Empty or duplicate ${label} ID`);
  }
  return [...values].sort(compare);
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
        if (kind === "semantic") {
          if (!declaration || correspondence || !bindings.length || bindings.some((binding) => !binding.semantic || binding.run || binding.subject || binding.selection !== undefined)) {
            throw new TypeError(`Semantic obligation ${id} needs a declaration and only semantic bindings without implementation evidence`);
          }
        } else if (bindings.some((binding) => binding.semantic)) throw new TypeError(`Semantic bindings require a semantic obligation: ${id}`);
        if (kind === "artifact") {
          if (!bindings.length || bindings.some((binding) => !binding.artifact || binding.run || binding.semantic || binding.selection !== undefined)) {
            throw new TypeError(`Artifact obligation ${id} needs only typed artifact bindings`);
          }
        } else if (bindings.some((binding) => binding.artifact)) throw new TypeError(`Artifact bindings require an artifact obligation: ${id}`);
        if (kind !== "artifact" && !declaration && !relationReference.length) throw new TypeError(`Obligation ${id} needs a declaration or a relation reference`);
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
          bindings: ordered(bindings, `binding in ${id}`).map(({ id, files: inputs, subject: covered, selection, run, semantic, artifact }) => ({
            id, files: expandTrackedPaths(root, inputs), ...(covered ? { subject: covered.length ? expandTrackedPaths(root, covered) : [] } : {}),
            selection: selection === undefined ? undefined : observed(selection), run, semantic, artifact })) };
      }),
    };
  });
  /** The configured view; declarations are resolved by `inventory()`. */
  function list() {
    return config.map(({ obligations, ...relation }) => ({ ...relation, obligations: obligations.map(({ bindings, declaration, kind, ...obligation }) => ({ ...obligation,
      ...(kind !== "verified" ? { kind } : {}),
      ...(declaration ? { declaration: { entry: declaration.entry, target: declaration.target } } : {}),
      bindings: bindings.map(({ id, files, subject, selection, semantic, artifact }) => ({ id, files, ...(subject ? { subject } : {}), ...(selection === undefined ? {} : { selection: observed(selection) }), ...(semantic ? { semantic: semanticMetadata(semantic) } : {}), ...(artifact ? { artifact: true } : {}) })) })) }));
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
        return { id: obligation.id, statement: obligation.statement, ...(obligation.kind !== "verified" ? { kind: obligation.kind } : {}),
          ...(obligation.resolved ? { declaration: { entry: obligation.resolved.entry, id: obligation.resolved.id, kind: obligation.resolved.kind } } : {}),
          ...(correspondence ? { correspondence } : {}),
          bindings: obligation.bindings.map(({ id, files, subject, selection, semantic, artifact }) => ({ id, files, ...(subject ? { subject } : {}), ...(selection === undefined ? {} : { selection }), ...(semantic ? { semantic: semanticMetadata(semantic) } : {}), ...(artifact ? { artifact: true } : {}) })) };
      }) }));
  }
  function semanticMetadata(semantic: NonNullable<ObligationBinding["semantic"]>) {
    return { observer: semanticEvaluatorRevision, judgment: semantic.judgment,
      valuation: hash(encode((semantic.args ?? []).map(pointKey))),
      scope: semantic.scope ? identifyScope(semantic.scope) : null };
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
        const bindings: { id: string; run?: ObligationBinding["run"]; artifact?: () => Promise<RefinementRecord>; key: string; inputs: Inputs }[] = [];
        if (obligation.kind === "reasoned") {
          bindings.push({ id: reasoningBinding, key: key(relation.id, obligation.id, reasoningBinding),
            inputs: { definition, subject: hash("[]"), reference, verifier: hash("reasoning-v1") } });
        }
        for (const binding of obligation.bindings) {
          const filesDigest = await digest(binding.files);
          if (binding.artifact) {
            const configured = await binding.artifact({ projectRoot: base });
            const { runtime, refinement, request } = configured;
            if (refinement.declaration.concrete.kind !== "artifact") throw new TypeError("Artifact obligations require an artifact endpoint");
            const snapshot = await runtime.snapshot(refinement, request);
            const inputs = {
              definition: hash(encode([definition, snapshot.definition])), subject: hash(encode([relationSubject, snapshot.subject])),
              reference: hash(encode([reference, snapshot.reference])), verifier: hash(encode(["artifact-evidence-snapshot-v6", filesDigest, snapshot.verifier])),
            };
            bindings.push({ id: binding.id, key: key(relation.id, obligation.id, binding.id), inputs, artifact: async () => {
              const result = await runtime.verify(refinement, request, snapshot);
              if ("code" in result && result.code === "input-drift") throw new ArtifactSnapshotDrift();
              const { evidence } = result;
              // Matching outer snapshots cannot rule out a temporary change
              // in the basis used by the verifier itself.
              if (evidence && fields.some((field) => evidence.inputs[field] !== snapshot[field])) {
                throw new ArtifactSnapshotDrift();
              }
              return { status: result.status, ...(result.status === "verified" ? { strength: result.strength } : {}), ...("reason" in result ? { reason: result.reason } : {}),
                ...(evidence ? { digest: evidence.digest, reference: evidence.refinementDigest, policy: evidence.policyDigest,
                  completeness: result.coverage?.completenessEvidence, assumptions: evidence.assumptions, dependencies: evidence.dependencies,
                  observations: evidence.observations.map((observation) => ({ kind: observation.kind, input: encodePoint(observation.input),
                    ...("receipt" in observation ? { receipt: observation.receipt, concrete: encodePoint(observation.concrete) } : {}),
                    rawDigest: observation.rawDigest,
                    ...("reason" in observation && observation.targetOutcome ? { targetOutcome: observation.targetOutcome } : {}),
                  })) } : {}) };
            } });
            continue;
          }
          if (binding.semantic && declaration) {
            const { id } = binding;
            const semantic = { judgment: binding.semantic.judgment, args: [...(binding.semantic.args ?? [])],
              scope: binding.semantic.scope && { ...binding.semantic.scope } };
            const inputs = { definition, subject: hash("[]"), reference, verifier: hash(encode([filesDigest, semanticMetadata(semantic)])) };
            bindings.push({ id, key: key(relation.id, obligation.id, id), inputs, run: () => {
              const result = verifySelection(declaration.specification, {
                target: declaration.segments, entry: declaration.entry,
                judgment: semantic.judgment, args: semantic.args, scope: semantic.scope,
              });
              return result.status === "verified" ? "passed" : result.status === "refuted" ? "violation" : "inconclusive";
            } });
            continue;
          }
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
        const { review, evaluation, reviewedEvidence } = records[key] ?? {};
        const reviewDrift: string[] = drift(inputs, review);
        if (kind === "artifact" && reviewedEvidence !== evaluation?.artifact?.digest) reviewDrift.push("evidence");
        return { id, reviewed: review !== undefined, outcome: evaluation?.outcome ?? "not-run",
          reviewDrift, ...(evaluation?.artifact ? { artifact: evaluation.artifact } : {}), evaluationDrift: kind === "reasoned" ? [] : drift(inputs, evaluation?.inputs) };
      });
      const current = states.filter((state) => !state.reviewDrift.length && !state.evaluationDrift.length);
      const assessment: "challenged" | "corroborated" | "verified-artifact" | "verified-selection" | "reasoned" | "unknown" = kind === "reasoned"
        ? (current.length === states.length ? "reasoned" : "unknown")
        : current.some(({ outcome }) => outcome === "violation") ? "challenged"
          : states.length > 0 && current.length === states.length && current.every(({ outcome, artifact }) => outcome === "passed" && (kind !== "artifact" || !!artifact?.digest && artifact.status === "verified" && artifact.strength === "scoped" && !!artifact.completeness)) ? (kind === "semantic" ? "verified-selection" : kind === "artifact" ? "verified-artifact" : "corroborated") : "unknown";
      return { relationId, obligationId, kind, assessment, bindings: states };
    });
  }
  /** Relations where some binding names its own subject; files no binding exercises are listed. */
  function uncovered(resolved: Resolved) {
    return resolved.flatMap((relation) => {
      const bindings = relation.obligations.filter(({ kind }) => kind !== "semantic").flatMap(({ bindings }) => bindings);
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
    await writeLock(base, path, serialize(resolved), current);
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
        const previous = records[id];
        const evaluation = previous?.evaluation;
        const matches = evaluation && fields.every((field) => evaluation.inputs[field] === binding.inputs[field]);
        records[id] = { ...previous, review: binding.inputs, reviewedEvidence: binding.artifact && matches ? evaluation.artifact?.digest : undefined };
      }
      return save(base, path, resolved, inventory, records);
    },
    async evaluate() {
      const { root: base, path, resolved, inventory, records } = await load();
      for (const { bindings } of inventory) for (const { key, inputs, run, artifact } of bindings) {
        if (artifact) {
          let result: RefinementRecord;
          try { result = await artifact(); }
          catch (error) {
            if (error instanceof ArtifactSnapshotDrift) throw error;
            result = { status: "execution-fault" };
          }
          const outcome = result.status === "verified" ? "passed" : result.status === "refuted" ? "violation" : "inconclusive";
          records[key] = { ...records[key], evaluation: { inputs, outcome, artifact: result } };
          continue;
        }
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
