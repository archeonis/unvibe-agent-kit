import { encodePoint, identifyScope, pointKey, semanticEvaluatorRevision, verifySelection, type Point, type VerificationSelection } from "@archeonis/unvibe-language";
import type { Verifier } from "./verifier-kernel.ts";

function argumentIdentity(point: Point): readonly [string, string] {
  try { return ["portable",encodePoint(point)]; }
  catch { return ["local",pointKey(point)]; }
}

/** Evaluate a named specification judgment without acquiring implementation observations. */
export function semanticVerifier({judgment,args,scope}: Pick<VerificationSelection,"judgment"|"args"|"scope">): Verifier {
  if (!["truth","inhabitation","point-contract","inclusion-contract"].includes(judgment)) throw new TypeError("Unknown semantic judgment");
  const points = Object.freeze([...(args ?? [])]);
  const selectedScope = scope && Object.freeze({...scope,quoteCatalogs:scope.quoteCatalogs && Object.freeze(scope.quoteCatalogs.map((catalog)=>Object.freeze({...catalog})))});
  return Object.freeze<Verifier>({
    descriptor:Object.freeze({id:"unvibe-semantic",version:semanticEvaluatorRevision,inputs:Object.freeze([]),
      capabilities:Object.freeze([Object.freeze({target:"specification" as const,bases:Object.freeze(["selected-specification" as const])})]),
      settings:Object.freeze({judgment,args:Object.freeze(points.map((point)=>Object.freeze(argumentIdentity(point)))),scope:selectedScope ? identifyScope(selectedScope).identity : null})}),
    verify({claim}) {
      const report = verifySelection(claim.model.specification,{target:JSON.parse(claim.declarationId) as string[],entry:claim.entry,
        judgment,args:points,scope:selectedScope});
      const verdict = report.status === "verified" ? "passed" : report.status === "fault" ? "execution-fault" : report.status === "undefined" || report.status === "incomplete" ? "inconclusive" : report.status;
      return {verdict,basis:"selected-specification",...(report.diagnostic ? {reason:report.diagnostic.reason} : {}),
        detail:{declarationId:report.declarationId,judgment,status:report.status,scope:report.scope?.identity ?? null,observation:report.observation ?? null,prerequisites:report.prerequisites ?? []}};
    },
  });
}
