import { readFile, realpath } from "node:fs/promises";
import { resolve } from "node:path";
import { DeclarationNotFoundError, findDeclaration, loadModel } from "@archeonis/unvibe-language";
import { parseStrictJson } from "../core/strict-json.ts";
import { isUnavailablePath, resolveFile } from "../refinement/file-availability.ts";

export const intentDecisionsFile = "intent.json";

export type IntentApproval = Readonly<{ by: string; evidence: string }>;
export type IntentRetirement = Readonly<{ approval: IntentApproval; reason: string }>;
export type IntentReview = Readonly<{ by: string; outcome: "aligned" | "misaligned"; rationale: string; fingerprint: string }>;
export type IntentLink = Readonly<{ entry: string; declaration: readonly [module: string, name: string] }>;
export type IntentDecision = Readonly<{
  id: string;
  source: string;
  links: readonly IntentLink[];
  retirement?: IntentRetirement;
  review?: IntentReview;
}> & Readonly<
  { state: "confirmed"; approval: IntentApproval; note?: never } |
  { state: "assumption" | "delegated" | "open"; note: string; approval?: never }
>;
export type IntentDecisions = Readonly<{ version: 1; decisions: readonly IntentDecision[] }>;

export type IntentLinkResolution = Readonly<{
  status: "resolved";
  link: IntentLink;
  entry: string;
  declarationId: string;
  declarationFile: string;
  declarationDigest: string;
  modelDigest: string;
}> | Readonly<{
  status: "dangling" | "invalid" | "incomplete" | "execution-fault";
  link: IntentLink;
  reason: string;
}>;

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.trim() === value && !/[\x00-\x1f]/u.test(value);
}

function only(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).every(key => keys.includes(key));
}

function intentLink(value: unknown, id: string): IntentLink {
  if (!object(value) || !only(value, ["entry", "declaration"]) || !text(value.entry) ||
      !value.entry.endsWith(".uv") || !Array.isArray(value.declaration) ||
      value.declaration.length !== 2 || !value.declaration.every(text)) {
    throw new TypeError(`Invalid canonical declaration link for intent decision ${id}`);
  }
  return { entry: value.entry, declaration: [value.declaration[0], value.declaration[1]] };
}

function intentApproval(value: unknown, label: string): IntentApproval {
  if (!object(value) || !only(value, ["by", "evidence"]) || !text(value.by) || !text(value.evidence)) {
    throw new TypeError(`Missing or invalid approval for ${label}`);
  }
  return { by: value.by, evidence: value.evidence };
}

function intentRetirement(value: unknown, id: string): IntentRetirement {
  if (!object(value) || !only(value, ["approval", "reason"]) || !text(value.reason)) {
    throw new TypeError(`Invalid retirement for intent decision ${id}`);
  }
  return { reason: value.reason, approval: intentApproval(value.approval, `retirement of ${id}`) };
}

function intentReview(value: unknown, id: string): IntentReview {
  if (!object(value) || !only(value, ["by", "outcome", "rationale", "fingerprint"]) || !text(value.by) ||
      !text(value.rationale) || (value.outcome !== "aligned" && value.outcome !== "misaligned") ||
      !text(value.fingerprint) || !/^[a-f0-9]{64}$/u.test(value.fingerprint)) {
    throw new TypeError(`Invalid semantic review for intent decision ${id}`);
  }
  return { by: value.by, outcome: value.outcome, rationale: value.rationale, fingerprint: value.fingerprint };
}

/** Decode the decision register. Normative requirements live in its referenced .uv declarations. */
export function parseIntentDecisions(source: string): IntentDecisions {
  if (Buffer.byteLength(source) > 1_000_000) throw new TypeError("Intent decisions exceed the byte limit");
  const data = parseStrictJson(source);
  if (!object(data) || !only(data, ["version", "decisions"]) || data.version !== 1 || !Array.isArray(data.decisions)) {
    throw new TypeError("Expected a version 1 intent decision register");
  }
  const ids = new Set<string>();
  const decisions = data.decisions.map((value, index): IntentDecision => {
    if (!object(value) || !only(value, ["id", "state", "source", "approval", "links", "note", "retirement", "review"]) ||
        !text(value.id) || !text(value.source) || !Array.isArray(value.links)) {
      throw new TypeError(`Invalid intent decision at index ${index}`);
    }
    const { id, source, state } = value;
    if (ids.has(id)) throw new TypeError(`Duplicate intent decision ID: ${id}`);
    ids.add(id);
    const links = value.links.map(link => intentLink(link, id));
    if (new Set(links.map(link => JSON.stringify([link.entry, link.declaration]))).size !== links.length) {
      throw new TypeError(`Duplicate canonical declaration link for intent decision ${id}`);
    }
    const retirement = Object.hasOwn(value, "retirement") ? { retirement: intentRetirement(value.retirement, id) } : {};
    const review = Object.hasOwn(value, "review") ? { review: intentReview(value.review, id) } : {};
    if (state === "confirmed" && !Object.hasOwn(value, "note")) {
      return { id, source, state, links, approval: intentApproval(value.approval, `confirmed intent decision ${id}`), ...retirement, ...review };
    }
    if ((state !== "assumption" && state !== "delegated" && state !== "open") || (Object.hasOwn(value, "approval") || !text(value.note))) {
      throw new TypeError(`Invalid state, note or approval for intent decision ${id}`);
    }
    return { id, source, state, links, note: value.note, ...retirement, ...review };
  });
  return { version: 1, decisions };
}

/** Link each explicit target using the language's canonical source and visibility rules. */
export async function resolveIntentDecisions(projectRoot: string, register: IntentDecisions) {
  const root = await realpath(projectRoot);
  const models = new Map<string, ReturnType<typeof loadModel>>();
  async function resolveLink(link: IntentLink): Promise<IntentLinkResolution> {
    let entry: string;
    try {
      entry = (await resolveFile(root, root, link.entry, "intent specification entry")).file;
    } catch (error) {
      if (isUnavailablePath(error)) return { status: "dangling", link, reason: "Specification entry not found" };
      if (error instanceof TypeError) return { status: "invalid", link, reason: error.message };
      return { status: "execution-fault", link, reason: "Could not access specification entry" };
    }
    if (!entry.endsWith(".uv")) return { status: "invalid", link, reason: "Expected a canonical .uv entry" };
    let pending = models.get(entry);
    if (!pending) {
      pending = loadModel({ projectRoot: root, specification: entry });
      models.set(entry, pending);
    }
    const loaded = await pending;
    if (loaded.status !== "loaded") {
      return { status: loaded.status, link, reason: loaded.diagnostics.map(({ reason }) => reason).join("; ") };
    }
    let target: { id: string; file: string };
    try {
      const declaration = findDeclaration(loaded.model.specification, link.declaration, entry);
      target = { id: declaration.id, file: declaration.syntax.span.file };
    } catch (error) {
      if (!(error instanceof DeclarationNotFoundError)) throw error;
      const [owner,name] = link.declaration;
      const refinement = loaded.model.specification.files.find(({ path }) => path === entry)?.ast.modules
        .find(module => module.name.name === owner)?.refinements?.find(item => item.name.name === name);
      if (!refinement) return { status: "dangling", link, reason: error.message };
      target = { id: refinement.id, file: entry };
    }
    return { status: "resolved", link, entry, declarationId: target.id, declarationFile: target.file,
      declarationDigest: loaded.model.sources.find(({ id }) => id === target.file)!.digest, modelDigest: loaded.model.digest };
  }
  const decisions = await Promise.all(register.decisions.map(async decision => {
    const seen = new Set<string>();
    const resolutions = await Promise.all(decision.links.map(resolveLink));
    const links = resolutions.map((resolution): IntentLinkResolution => {
      if (resolution.status !== "resolved") return resolution;
      const key = JSON.stringify([resolution.entry, resolution.declarationId]);
      if (seen.has(key)) return { status: "invalid", link: resolution.link, reason: "Duplicate canonical declaration link" };
      seen.add(key);
      return resolution;
    });
    return { decision, links };
  }));
  return { version: 1 as const, decisions };
}

export async function readIntentDecisions(projectRoot: string, path = intentDecisionsFile): Promise<IntentDecisions> {
  const root = await realpath(projectRoot);
  const { file } = await resolveFile(root, root, path, "intent decision register");
  return parseIntentDecisions(await readFile(resolve(root, file), "utf8"));
}
