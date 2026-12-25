import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { encodePoint, pointKey } from "@archeonis/unvibe-language";
import { parseStrictJson } from "../core/strict-json.ts";
import type { ModelEdge } from "../model/coverage.ts";
import { ChallengeQueryError, type ChallengeQuery, loadChallengeSource, parseChallengeQuery, resolveChallengeQuery,
  resolveChallengeQueryFromSource } from "./query.ts";

type ResolvedQuery = Awaited<ReturnType<typeof resolveChallengeQuery>>;
type ProjectedGraph = ResolvedQuery["graph"];

export type ChallengeEvent = Readonly<{ kind: "silent" }> |
  Readonly<{ kind: "input" | "passive"; label: string; input: string; output: string }>;
export type ChallengeEdge = Readonly<{ from: string; event: ChallengeEvent; to: string }>;
export type ChallengeTrace = Readonly<{ start: string; edges: readonly ChallengeEdge[] }>;
export type ChallengeWitnessPair = Readonly<{
  version: 1;
  modelDigest: string;
  queryDigest: string;
  traces: readonly [ChallengeTrace, ChallengeTrace];
}>;
export const challengeWitnessByteLimit = 4_000_000;
type SearchOptions = Readonly<{ decisionFile?: string; timeoutMs?: number }>;
type Limit = "budget" | "timeout";
type Path = Readonly<{
  node: number;
  command: number;
  history: readonly string[];
  trace: ChallengeTrace;
  output?: string;
}>;

function queryIdentity({ query, entry, declarationId, stimuli }: ResolvedQuery) {
  return createHash("sha256").update(JSON.stringify([
    query.version, query.decision, entry, declarationId,
    stimuli.map(({ label, input }) => [label, input]), query.discriminator, query.scope,
  ])).digest("hex");
}

function portableEdge(graph: ProjectedGraph, from: number, edge: ModelEdge): ChallengeEdge {
  return { from: encodePoint(graph.nodes[from]), to: encodePoint(graph.nodes[edge.target]), event: edge.visible
    ? { kind: edge.input ? "input" : "passive", label: encodePoint(edge.visible.label),
        input: encodePoint(edge.visible.input), output: encodePoint(edge.visible.output) }
    : { kind: "silent" } };
}

function advance(query: ResolvedQuery, graph: ProjectedGraph, path: Path, edge: ModelEdge): Path | undefined {
  if (edge.input && (!edge.visible || path.command >= query.stimuli.length ||
      JSON.stringify([pointKey(edge.visible.label), pointKey(edge.visible.input)]) !== query.stimuli[path.command].signature)) return;
  const step = portableEdge(graph,path.node,edge);
  const output = edge.input && path.command === query.query.discriminator && step.event.kind === "input"
    ? step.event.output : path.output;
  return { node: edge.target, command: path.command + Number(edge.input), output,
    history: output === undefined && step.event.kind !== "silent" ? [...path.history, JSON.stringify(step.event)] : path.history,
    trace: { start: path.trace.start, edges: [...path.trace.edges, step] } };
}

function initialPath(graph: ProjectedGraph,node: number): Path {
  return { node, command: 0, history: [], trace: { start: encodePoint(graph.nodes[node]), edges: [] } };
}

/** Recheck the ordered portable edges against one model, independently of search. */
export function recheckTrace(query: ResolvedQuery, graph: ProjectedGraph, trace: ChallengeTrace, charge: () => Limit | undefined):
  { status: "admitted"; path: Path } | { status: "rejected" } | { status: "open"; reason: Limit } {
  const start = graph.starting.find(node => encodePoint(graph.nodes[node]) === trace.start);
  if (start === undefined || trace.edges.length > query.query.scope.maxSteps) return { status:"rejected" };
  let path = initialPath(graph,start);
  for (const step of trace.edges) {
    if (path.command === query.stimuli.length) return { status:"rejected" };
    let next: ModelEdge | undefined;
    for (const edge of graph.outgoing[path.node]) {
      const reason = charge();
      if (reason) return { status:"open",reason };
      const expected = portableEdge(graph,path.node,edge);
      const event = expected.event, actual = step.event;
      if (expected.from === step.from && expected.to === step.to && event.kind === actual.kind &&
        (event.kind === "silent" || actual.kind !== "silent" &&
          event.label === actual.label && event.input === actual.input && event.output === actual.output)) {
        next = edge;
        break;
      }
    }
    if (!next) return { status:"rejected" };
    const advanced = advance(query,graph,path,next);
    if (!advanced) return { status:"rejected" };
    path = advanced;
  }
  if (path.command === query.stimuli.length && path.output !== undefined) return { status:"admitted",path };
  return { status:"rejected" };
}

function paired(left: Path, right: Path) {
  return left.trace.start === right.trace.start && left.output !== right.output &&
    JSON.stringify(left.history) === JSON.stringify(right.history);
}

export async function searchChallenge(projectRoot: string, config: ChallengeQuery, options: SearchOptions = {}) {
  if (options.timeoutMs !== undefined && (!Number.isSafeInteger(options.timeoutMs) || options.timeoutMs < 0)) {
    throw new ChallengeQueryError("invalid", "Challenge timeout must be a nonnegative integer in milliseconds");
  }
  const resolved = await resolveChallengeQuery(projectRoot, config, options.decisionFile);
  const { graph, query: {scope}, stimuli } = resolved;
  const started = performance.now();
  const expires = options.timeoutMs === undefined ? Infinity : started + options.timeoutMs;
  const summary = { decision: resolved.decision, scope, modelDigest: resolved.model.digest, queryDigest: queryIdentity(resolved) };
  const pending = graph.starting.map(node => initialPath(graph,node));
  const alternatives = new Map<string,Path>();
  let work = 0;
  let completed = 0;
  const report = () => ({ ...summary, work, completed, elapsedMs: Math.round(performance.now()-started) });
  const charge = (): Limit | undefined => {
    if (performance.now() >= expires) return "timeout";
    if (work >= scope.workLimit) return "budget";
    work++;
    return undefined;
  };
  while (pending.length) {
    const stop = charge();
    if (stop) return { ...report(), status:"open" as const, reason:stop };
    const path = pending.pop()!;
    if (path.command === stimuli.length && path.output !== undefined) {
      completed++;
      const key = JSON.stringify([path.trace.start,path.history]);
      const earlier = alternatives.get(key);
      if (earlier && paired(earlier,path)) {
        const traces = [earlier.trace,path.trace] as const;
        const left = recheckTrace(resolved,graph,traces[0],charge);
        if (left.status === "open") return { ...report(), status:"open" as const, reason:left.reason };
        const right = recheckTrace(resolved,graph,traces[1],charge);
        if (right.status === "open") return { ...report(), status:"open" as const, reason:right.reason };
        if (left.status !== "admitted" || right.status !== "admitted" || !paired(left.path,right.path)) {
          return { ...report(), status:"open" as const, reason:"witness-not-rechecked" };
        }
        const witnesses: ChallengeWitnessPair = { version:1, modelDigest:summary.modelDigest,
          queryDigest:summary.queryDigest,traces };
        return { ...report(), status:"pair-found" as const, witnesses, observations:[left.path.output!,right.path.output!] };
      }
      if (!earlier) alternatives.set(key,path);
      continue;
    }
    if (path.trace.edges.length === scope.maxSteps) continue;
    for (const edge of graph.outgoing[path.node]) {
      const stopped = charge();
      if (stopped) return { ...report(), status:"open" as const, reason:stopped };
      const next = advance(resolved,graph,path,edge);
      if (next) pending.push(next);
    }
  }
  return { ...report(), status:"no-pair" as const };
}

function exact(value: unknown, keys: readonly string[]): value is Record<string,unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));
}
function validEvent(value: unknown): value is ChallengeEvent {
  if (exact(value,["kind"])) return value.kind === "silent";
  return exact(value,["kind","label","input","output"]) && (value.kind === "input" || value.kind === "passive") &&
    typeof value.label === "string" && typeof value.input === "string" && typeof value.output === "string";
}
function validTrace(value: unknown): value is ChallengeTrace {
  return exact(value,["start","edges"]) && typeof value.start === "string" && Array.isArray(value.edges) &&
    value.edges.length <= 128 && Array.from(value.edges).every(step => exact(step,["from","to","event"]) &&
      typeof step.from === "string" && typeof step.to === "string" && validEvent(step.event));
}

export async function readChallengeWitnesses(file: string): Promise<unknown> {
  const info = await stat(file);
  if (!info.isFile() || info.size > challengeWitnessByteLimit) throw new ChallengeQueryError("invalid", "Invalid challenge witness file size or type");
  const content = await readFile(file);
  if (content.length > challengeWitnessByteLimit) throw new ChallengeQueryError("invalid", "Invalid challenge witness file size or type");
  try { return parseStrictJson(content.toString("utf8")); }
  catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) {
      throw new ChallengeQueryError("invalid", "Invalid challenge witness JSON", { cause:error });
    }
    throw error;
  }
}

export async function recheckPinnedPair(projectRoot: string, query: ChallengeQuery, saved: unknown, decisionFile?: string) {
  if (!exact(saved,["version","modelDigest","queryDigest","traces"]) || saved.version !== 1 ||
      typeof saved.modelDigest !== "string" || typeof saved.queryDigest !== "string" ||
      !Array.isArray(saved.traces) || saved.traces.length !== 2 || !Array.from(saved.traces).every(validTrace)) {
    return { status:"invalid" as const, reason:"Invalid challenge witness format" };
  }
  const config = parseChallengeQuery(JSON.stringify(query));
  const source = await loadChallengeSource(projectRoot,config.graph);
  if (saved.modelDigest !== source.model.digest) {
    return { status:"stale" as const, reason:"Challenge model changed" };
  }
  const resolved = await resolveChallengeQueryFromSource(projectRoot,config,decisionFile,source);
  if (saved.queryDigest !== queryIdentity(resolved)) {
    return { status:"stale" as const, reason:"Challenge model or query changed" };
  }
  let work = 0;
  const charge = (): Limit | undefined => work++ >= resolved.query.scope.workLimit ? "budget" : undefined;
  const left = recheckTrace(resolved,resolved.graph,saved.traces[0],charge);
  if (left.status === "open") return left;
  const right = recheckTrace(resolved,resolved.graph,saved.traces[1],charge);
  if (right.status === "open") return right;
  if (left.status !== "admitted" || right.status !== "admitted" || !paired(left.path,right.path)) {
    return { status:"invalid" as const, reason:"Saved traces do not distinguish the scenario" };
  }
  return {status:"rechecked" as const,observations:[left.path.output!,right.path.output!], resolved,
    traces:[saved.traces[0],saved.traces[1]] as readonly [ChallengeTrace,ChallengeTrace]};
}

export async function replayChallenge(projectRoot: string, query: ChallengeQuery, saved: unknown, decisionFile?: string) {
  const result = await recheckPinnedPair(projectRoot,query,saved,decisionFile);
  if (result.status !== "rechecked") return result;
  return { status: result.status, observations:result.observations };
}
