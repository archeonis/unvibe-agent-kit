import { createHash } from "node:crypto";
import { realpath } from "node:fs/promises";
import { buildVerificationPlan, type BindingPlanOptions, type IntentReference, type PlannedObligation } from "../refinement/binding-plan.ts";
import { assessObligation } from "../refinement/verifier-kernel.ts";
import { readVerificationState } from "../refinement/verifier-state.ts";
import { isUnavailablePath, resolveFile } from "../refinement/file-availability.ts";
import { intentDecisionsFile, readIntentDecisions, resolveIntentDecisions, type IntentLinkResolution } from "./decisions.ts";

type LinkedTarget = Extract<IntentLinkResolution, { status: "resolved" }>;
type IntentIssue = Readonly<{
  code: Exclude<IntentLinkResolution["status"], "resolved"> |
    "unlinked" | "no-obligation" | "subject-only" | "fixture-only" | "stale-evidence" | "open-obligation" | "refuted-obligation" |
    "semantic-review-misaligned";
  link?: number;
  obligation?: string;
}>;

function referencesTarget(obligation: PlannedObligation, link: LinkedTarget) {
  const { claim } = obligation;
  const declarations: readonly IntentReference[] = obligation.intentReferences ?? [{ declarationId: claim.declarationId, role: "rule" }];
  const roles = declarations.filter(({ declarationId }) => declarationId === link.declarationId).map(({ role }) => role);
  if (!roles.length) return [];
  const file = claim.model.specification.files.find(({ path }) => path === link.declarationFile);
  if (file?.sourceDigest !== link.declarationDigest) return [];
  const matches = file.declarations.some(({ id }) => id === link.declarationId) ||
    file.ast.modules.some(module => module.refinements?.some(({ id }) => id === link.declarationId));
  return matches ? [...new Set(roles)] : [];
}

export type IntentEvidenceOptions = BindingPlanOptions & Readonly<{ decisionFile?: string }>;

/** Inspect evidence with fresh input snapshots. Trusted acquisition hooks may run to fingerprint evidence. */
export async function inspectIntentEvidence({ decisionFile, ...options }: IntentEvidenceOptions = {}) {
  const projectRoot = await realpath(options.projectRoot ?? process.cwd());
  const register = await readIntentDecisions(projectRoot, decisionFile);
  let includeDerived = true;
  if (decisionFile !== undefined) {
    const requested = await resolveFile(projectRoot,projectRoot,decisionFile,"intent decision register");
    try {
      const authoritative = await resolveFile(projectRoot,projectRoot,intentDecisionsFile,"intent decision register");
      includeDerived = requested.file === authoritative.file;
    } catch (error) {
      if (!isUnavailablePath(error)) throw error;
      includeDerived = false;
    }
  }
  const plan = await buildVerificationPlan({...options,projectRoot},{includeDerived});
  const linked = await resolveIntentDecisions(projectRoot, register);
  const candidates = new Map(plan.derived?.map(candidate=>[candidate.id,candidate]));
  const byDecision = new Map<string, NonNullable<typeof plan.derived>[number][]>();
  for (const candidate of candidates.values()) {
    const group = byDecision.get(candidate.decision) ?? [];
    group.push(candidate);
    byDecision.set(candidate.decision,group);
  }
  const selected = new Set<string>();
  const matches = linked.decisions.map(({ decision, links }) => ({
    decision,
    links: links.map(resolution => {
      const obligations = resolution.status === "resolved" && !decision.retirement ? plan.obligations.flatMap(obligation => {
        const candidate = candidates.get(obligation.id);
        if (candidate && (candidate.decision !== decision.id ||
            !("declarationId" in candidate.source) || candidate.source.entry !== resolution.entry ||
            candidate.source.modelDigest !== resolution.modelDigest)) return [];
        const roles = referencesTarget(obligation, resolution);
        return roles.length ? [{ obligation, roles }] : [];
      }) : [];
      for (const { obligation } of obligations) selected.add(obligation.id);
      return { resolution, obligations };
    }),
  }));
  const rows = await readVerificationState({
    ...plan, obligations: plan.obligations.filter(({ id }) => selected.has(id)),
  });
  const state = new Map(rows.map(row => [row.id, row]));
  const current = new Map(rows.flatMap(({ id, result, freshness }) =>
    result && freshness === "current" ? [[id, result] as const] : []));
  function reportObligation({ obligation, roles }: { obligation: PlannedObligation; roles: readonly IntentReference["role"][] }) {
    return {
      id: obligation.id,
      key: obligation.key,
      kind: obligation.kind,
      roles,
      subject: obligation.subject,
      expectedFindings: obligation.expectedFindings,
      configuration: obligation.sut?.configuration,
      assessment: assessObligation(obligation, current),
      checks: obligation.verifiers.map(({ id, key, required, requireBasis, selection }) => {
        const row = state.get(id)!;
        return { ...row, key, required, requireBasis, plannedBasis: selection?.basis,
          scope: selection?.scope, sampling: selection?.sampling };
      }),
    };
  }
  return {
    version: 1 as const,
    decisions: matches.map(({ decision, links }) => {
      const { links: _authoredLinks, review, ...record } = decision;
      const findings: IntentIssue[] = [];
      if (decision.state === "confirmed" && !links.length) findings.push({ code: "unlinked" });
      const targets = links.map(({ resolution }) => resolution);
      const fingerprint = targets.length && targets.every(target => target.status === "resolved") ? createHash("sha256")
        .update(JSON.stringify([1, record, targets.map(({ entry, declarationId, modelDigest }) =>
          JSON.stringify([entry, declarationId, modelDigest])).sort()])).digest("hex") : undefined;
      const reviewStatus = !review ? "absent" : review.fingerprint === fingerprint ? "current" : "stale";
      const semanticReview = { status: reviewStatus, ...(fingerprint ? { fingerprint } : {}), ...(review ? { record: review } : {}) };
      if (reviewStatus === "current" && review?.outcome === "misaligned") findings.push({ code: "semantic-review-misaligned" });
      const reportedLinks = links.map(({ resolution, obligations }, index) => {
        if (resolution.status !== "resolved") findings.push({ code: resolution.status, link: index });
        else if (!obligations.length) findings.push({ code: "no-obligation", link: index });
        const reports = obligations.map(reportObligation);
        const governing = reports.filter(({ roles }) => roles.some(role => role === "rule" || role === "refinement"));
        if (reports.length && !governing.length) {
          findings.push({ code: "subject-only", link: index });
        } else if (governing.length && governing.every(({ expectedFindings }) => expectedFindings !== undefined)) {
          findings.push({ code: "fixture-only", link: index });
        }
        for (const { id, checks, assessment } of governing) {
          if (checks.some(({ freshness }) => freshness === "stale")) {
            findings.push({ code: "stale-evidence", link: index, obligation: id });
          }
          if (assessment !== "accepted") findings.push({
            code: assessment === "open" ? "open-obligation" : "refuted-obligation",
            link: index, obligation: id,
          });
        }
        return { ...resolution, obligations: reports };
      });
      const derived = byDecision.get(decision.id);
      return { ...record, links: reportedLinks, semanticReview, ...(derived ? {derived} : {}),
        issues: decision.retirement ? [] : findings };
    }),
  };
}
