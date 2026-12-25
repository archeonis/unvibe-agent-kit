import { realpath, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { compileDeclaration, decodePoint, encodePoint, findDeclaration, loadModel, pointKey } from "@archeonis/unvibe-language";
import { parseStrictJson } from "../core/strict-json.ts";
import { readIntentDecisions, resolveIntentDecisions } from "../intent/decisions.ts";
import { resolveBehavior, UnsupportedBehaviorModel } from "../refinement/concrete-behavior.ts";
import { isUnavailablePath, resolveFile } from "../refinement/file-availability.ts";
import { ModelGraphBudgetError } from "../model/lts.ts";

export type ChallengeQuery = Readonly<{
  version: 1;
  decision: string;
  graph: Readonly<{ entry: string; declaration: readonly [module: string, name: string] }>;
  stimuli: readonly Readonly<{ label: string; input: string }>[];
  discriminator: number;
  scope: Readonly<{ maxSteps: number; workLimit: number; environment: string; fairness: string }>;
}>;

export class ChallengeQueryError extends Error {
  readonly code: "invalid" | "unlinked" | "missing-observable" | "unsupported" | "open" | "execution-fault";

  constructor(code: ChallengeQueryError["code"], message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function keys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  return Object.keys(value).length === expected.length && expected.every(key => Object.hasOwn(value, key));
}

function text(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.trim() === value && !/[\x00-\x1f]/u.test(value);
}

function integer(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}

export function parseChallengeQuery(source: string): ChallengeQuery {
  if (Buffer.byteLength(source) > 1_000_000) throw new ChallengeQueryError("invalid", "Challenge query exceeds the byte limit");
  let value: unknown;
  try { value = parseStrictJson(source); }
  catch (error) { throw new ChallengeQueryError("invalid", "Invalid challenge JSON", { cause: error }); }
  if (!record(value) || !keys(value, ["version", "decision", "graph", "stimuli", "discriminator", "scope"]) ||
      value.version !== 1 || !text(value.decision) || !record(value.graph) ||
      !keys(value.graph, ["entry", "declaration"]) || !text(value.graph.entry) || !value.graph.entry.endsWith(".uv") ||
      !Array.isArray(value.graph.declaration) || value.graph.declaration.length !== 2 ||
      !value.graph.declaration.every(text) || !Array.isArray(value.stimuli) || value.stimuli.length > 128 ||
      !record(value.scope) || !keys(value.scope, ["maxSteps", "workLimit", "environment", "fairness"]) ||
      !integer(value.scope.maxSteps, 0, 128) || !integer(value.scope.workLimit, 1, 100_000) ||
      !text(value.scope.environment) || !text(value.scope.fairness)) {
    throw new ChallengeQueryError("invalid", "Expected a version 1 finite challenge query");
  }
  if (!integer(value.discriminator, 0, value.stimuli.length - 1)) {
    throw new ChallengeQueryError("missing-observable", "The discriminator does not select a command result");
  }
  const stimuli = value.stimuli.map(command => {
    if (!record(command) || !keys(command, ["label", "input"]) || !text(command.label) || !text(command.input)) {
      throw new ChallengeQueryError("invalid", "Each command needs encoded label and input points");
    }
    return { label: command.label, input: command.input };
  });
  return { version: 1, decision: value.decision,
    graph: { entry: value.graph.entry, declaration: [value.graph.declaration[0], value.graph.declaration[1]] },
    stimuli, discriminator: value.discriminator, scope: {
      maxSteps: value.scope.maxSteps, workLimit: value.scope.workLimit,
      environment: value.scope.environment, fairness: value.scope.fairness,
    },
  };
}

export async function readChallengeQuery(projectRoot: string, path: string): Promise<ChallengeQuery> {
  const root = await realpath(projectRoot);
  const { file } = await resolveFile(root, root, path, "challenge query");
  return parseChallengeQuery(await readFile(resolve(root, file), "utf8"));
}

export async function loadChallengeSource(root: string, graph: ChallengeQuery["graph"]) {
  let entry: string;
  try { entry = (await resolveFile(root, root, graph.entry, "challenge graph")).file; }
  catch (error) {
    if (isUnavailablePath(error) || error instanceof TypeError) {
      throw new ChallengeQueryError("invalid", "Challenge graph entry is not a canonical project file", { cause: error });
    }
    throw error;
  }
  if (!entry.endsWith(".uv")) throw new ChallengeQueryError("invalid", "Expected a canonical .uv entry");
  const loaded = await loadModel({ projectRoot: root, specification: entry });
  if (loaded.status !== "loaded") throw new ChallengeQueryError(
    loaded.status === "incomplete" ? "open" : loaded.status, "Challenge graph model could not be loaded");
  return { entry, model:loaded.model };
}

function selectChallengeGraph({entry,model}: Awaited<ReturnType<typeof loadChallengeSource>>, graph: ChallengeQuery["graph"]) {
  let declarationId: string;
  try { declarationId = findDeclaration(model.specification, graph.declaration, entry).id; }
  catch (error) {
    throw new ChallengeQueryError("unlinked", "Challenge graph declaration is not visible", { cause: error });
  }
  return { entry, model, declarationId };
}

export async function loadChallengeGraph(root: string, graph: ChallengeQuery["graph"]) {
  return selectChallengeGraph(await loadChallengeSource(root,graph),graph);
}

export function projectChallengeGraph(loaded: Awaited<ReturnType<typeof loadChallengeGraph>>) {
  const compiled = compileDeclaration(loaded.model.specification, loaded.declarationId);
  if (compiled.kind !== "formed") throw new ChallengeQueryError("unsupported", compiled.reason);
  let graph: ReturnType<typeof resolveBehavior>;
  try { graph = resolveBehavior(loaded.model, compiled); }
  catch (error) {
    if (error instanceof ModelGraphBudgetError) throw new ChallengeQueryError("open", error.message, { cause: error });
    if (error instanceof UnsupportedBehaviorModel) throw new ChallengeQueryError("unsupported", error.message, { cause: error });
    if (error instanceof TypeError) throw new ChallengeQueryError("invalid", "Challenge behavior model is invalid", { cause: error });
    throw new ChallengeQueryError("execution-fault", "Could not project the challenge behavior model", { cause: error });
  }
  if (graph.kind !== "model") throw new ChallengeQueryError("open", graph.reason);
  return graph;
}

/** Resolve one fixed scenario without running a verifier, reading witnesses, or changing the intent register. */
export async function resolveChallengeQuery(projectRoot: string, config: ChallengeQuery, decisionFile?: string) {
  return resolveChallengeQueryFromSource(projectRoot,config,decisionFile);
}

export async function resolveChallengeQueryFromSource(projectRoot: string, config: ChallengeQuery, decisionFile?: string,
    supplied?: Awaited<ReturnType<typeof loadChallengeSource>>) {
  const query = parseChallengeQuery(JSON.stringify(config));
  if (query.scope.fairness !== "none") {
    throw new ChallengeQueryError("unsupported", "Finite challenge queries do not decide fairness assumptions");
  }
  const root = await realpath(projectRoot);
  let register: Awaited<ReturnType<typeof readIntentDecisions>>;
  try { register = await readIntentDecisions(root, decisionFile); }
  catch (error) {
    if (isUnavailablePath(error)) throw new ChallengeQueryError("unlinked", "Intent decision register was not found", { cause: error });
    if (error instanceof TypeError || error instanceof SyntaxError) {
      throw new ChallengeQueryError("invalid", "Intent decision register is invalid", { cause: error });
    }
    throw new ChallengeQueryError("execution-fault", "Could not read the intent decision register", { cause: error });
  }
  const decision = register.decisions.find(row => row.id === query.decision);
  if (!decision || decision.retirement) throw new ChallengeQueryError("unlinked", "No current decision has this challenge ID");
  const loaded = selectChallengeGraph(supplied ?? await loadChallengeSource(root, query.graph),query.graph);
  const linked = await resolveIntentDecisions(root, { version: 1, decisions: [decision] });
  if (!linked.decisions[0].links.some(link => link.status === "resolved" && link.entry === loaded.entry &&
      link.declarationId === loaded.declarationId && link.modelDigest === loaded.model.digest)) {
    throw new ChallengeQueryError("unlinked", "Decision has no canonical link to this graph snapshot");
  }
  const graph = projectChallengeGraph(loaded);
  const inputSignatures = new Set(graph.outgoing.flatMap(edges => edges.flatMap(({ input, visible }) =>
    input && visible ? [JSON.stringify([pointKey(visible.label), pointKey(visible.input)])] : [])));
  const stimuli = query.stimuli.map(({ label, input }) => {
    try {
      const labelPoint = decodePoint(label, { models: [loaded.model] });
      const inputPoint = decodePoint(input, { models: [loaded.model] });
      return { label: encodePoint(labelPoint), input: encodePoint(inputPoint),
        signature: JSON.stringify([pointKey(labelPoint), pointKey(inputPoint)]) };
    } catch (error) { throw new ChallengeQueryError("invalid", "Cannot decode a challenge command", { cause: error }); }
  });
  if (stimuli.some(({signature}) => !inputSignatures.has(signature))) {
    throw new ChallengeQueryError("missing-observable", "The graph has no input edge for a selected command");
  }
  return { query, graph, model: loaded.model, entry: loaded.entry, declarationId: loaded.declarationId, decision, stimuli };
}
