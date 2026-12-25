import { realpath } from "node:fs/promises";
import { decodePoint, type ResolvedModel } from "@archeonis/unvibe-language";
import { ChallengeQueryError, type ChallengeQuery, loadChallengeGraph, projectChallengeGraph } from "./query.ts";
import { recheckPinnedPair, recheckTrace, type ChallengeTrace } from "./traces.ts";

type ComparisonTarget = Readonly<{ projectRoot: string; graph: ChallengeQuery["graph"] }>;
type ComparisonOptions = Readonly<{ decisionFile?: string; timeoutMs?: number }>;

export function decodable(model: ResolvedModel, trace: ChallengeTrace) {
  try {
    decodePoint(trace.start,{models:[model]});
    for (const {from,to,event} of trace.edges) {
      decodePoint(from,{models:[model]});
      decodePoint(to,{models:[model]});
      if (event.kind !== "silent") {
        for (const wire of [event.label,event.input,event.output]) decodePoint(wire,{models:[model]});
      }
    }
    return true;
  } catch { return false; }
}

/** Recheck the historical witness first, then compare each portable trace with a different linked model. */
export async function compareChallengeModel(projectRoot: string, query: ChallengeQuery, saved: unknown,
    target: ComparisonTarget, options: ComparisonOptions = {}) {
  if (options.timeoutMs !== undefined && (!Number.isSafeInteger(options.timeoutMs) || options.timeoutMs < 0)) {
    throw new ChallengeQueryError("invalid", "Challenge timeout must be a nonnegative integer in milliseconds");
  }
  const old = await recheckPinnedPair(projectRoot,query,saved,options.decisionFile);
  if (old.status !== "rechecked") return old;
  const loaded = await loadChallengeGraph(await realpath(target.projectRoot),target.graph);
  const graph = projectChallengeGraph(loaded);
  const started = performance.now();
  const expires = options.timeoutMs === undefined ? Infinity : started + options.timeoutMs;
  let work = 0;
  const charge = () => {
    if (performance.now() >= expires) return "timeout" as const;
    if (work >= old.resolved.query.scope.workLimit) return "budget" as const;
    work++;
    return undefined;
  };
  const observations = old.traces.map((trace,index) => {
    const observation = old.observations[index];
    if (!decodable(loaded.model,trace)) return { observation,status:"undecodable" as const };
    const compared = recheckTrace(old.resolved,graph,trace,charge);
    if (compared.status === "open") return { observation,status:"open" as const,reason:compared.reason };
    return { observation,status:compared.status,...(compared.status === "admitted" ? { trace } : {}) };
  });
  const incomplete = observations.some(({status})=>status === "open" || status === "undecodable");
  return { status:incomplete ? "comparison-open" as const : "compared" as const,
    decision:old.resolved.decision, scope:old.resolved.query.scope,
    previousModel:old.resolved.model.digest, modelDigest:loaded.model.digest, target:loaded.declarationId,
    observations, work, elapsedMs:Math.round(performance.now()-started) };
}
