import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { DeclarationNotFoundError, findAstDeclaration, findDeclaration, loadModel } from "@archeonis/unvibe-language";
import { intentDecisionsFile, parseIntentDecisions, resolveIntentDecisions } from "../intent/decisions.ts";
import { readFile } from "node:fs/promises";
import type { PlannedObligation } from "../refinement/binding-plan.ts";
import { isUnavailablePath, resolveFile } from "../refinement/file-availability.ts";
import { pluginRegistry } from "../refinement/plugin-registry.ts";
import { type Verifier } from "../refinement/verifier-kernel.ts";
import { obligationSurfacesFile, readObligationSurfaces, type DerivedJudgment, type ObligationSurface,
  type ObligationWaiver } from "./config.ts";
import { evaluateFinite } from "./finite.ts";
import { evaluateRelationship } from "./relationships.ts";
import { planDerivedModel } from "./model.ts";
import type { RefinementSelection } from "../refinement/select-verifier.ts";
import { rules, targets, type Rule, type RuleTarget } from "./rules.ts";

export type DerivedCandidate = Readonly<{
  id: string;
  decision: string;
  surface: string;
  judgment: DerivedJudgment;
  slot?: string;
  prerequisites: readonly string[];
  source: Readonly<{ entry: string; declarationId: string; modelDigest: string }> |
    Readonly<{ entry: string; declaration: ObligationSurface["declaration"]; status: "retired" }>;
  targets: readonly Readonly<RuleTarget & { declarationId?: string; file?: string; status: "linked" | "unresolved" }>[];
  scope: ObligationSurface["scope"];
  disposition: "scheduled" | "waived" | "inapplicable";
  reason?: string;
  waiver?: ObligationWaiver;
}>;

function candidateParts(surface: Pick<ObligationSurface,"decision"|"id">, judgment: DerivedJudgment, slot?: string): [string,string,string] {
  return [`intent:${surface.decision}`,surface.id,JSON.stringify([judgment,slot ?? null])];
}

function digest(value: string | Buffer) {
  return createHash("sha256").update(value).digest("hex");
}

async function linkedEntry(root: string, entry: string) {
  const sources: Record<string,string> = Object.create(null);
  const lookups = new Map<string,string>();
  const loaded = await loadModel({ projectRoot:root,specification:entry,
    onExternalFile(id,absolute) { sources[id] = absolute; },
    onResolvedFile(raw,canonical) { lookups.set(raw,canonical); },
  });
  if (loaded.status !== "loaded") throw new TypeError(`Could not load obligation surface ${entry}: ${loaded.diagnostics.map(({reason})=>reason).join("; ")}`);
  return {model:loaded.model,externalSources:sources,lookups:[...lookups].sort(([a],[b])=>a < b ? -1 : a > b ? 1 : 0)};
}

export type DerivedPlan = Readonly<{ candidates: readonly DerivedCandidate[]; obligations: readonly PlannedObligation[] }>;

export async function planDerivedObligations(root: string): Promise<DerivedPlan | undefined> {
  let metadata: Awaited<ReturnType<typeof resolveFile>>;
  try { metadata = await resolveFile(root,root,obligationSurfacesFile,"obligation surfaces"); }
  catch (error) {
    if (isUnavailablePath(error)) return undefined;
    throw error;
  }
  const { config,bytes } = await readObligationSurfaces(resolve(root,metadata.file));
  const intent = await resolveFile(root,root,intentDecisionsFile,"intent decision register");
  const recorded = await readFile(resolve(root,intent.file));
  const register = parseIntentDecisions(recorded.toString("utf8"));
  const {decisions} = await resolveIntentDecisions(root,register);
  const registry = new Map(decisions.map(row=>[row.decision.id,row]));
  const waivers = new Map(config.waivers.map(waiver=>[JSON.stringify(candidateParts(
    { decision:waiver.decision,id:waiver.surface },waiver.judgment,waiver.slot)),waiver]));
  const models = new Map<string,ReturnType<typeof linkedEntry>>();
  const plugins = pluginRegistry(root);
  const candidates: DerivedCandidate[] = [];
  const obligations: PlannedObligation[] = [];
  for (const surface of [...config.surfaces].sort((a,b)=>{
    const first = JSON.stringify([a.decision,a.id]), second = JSON.stringify([b.decision,b.id]);
    return first < second ? -1 : first > second ? 1 : 0;
  })) {
    const row = registry.get(surface.decision);
    if (!row) throw new TypeError(`Unknown decision for obligation surface ${surface.id}`);
    const active = row.decision.retirement ? undefined : await (async()=>{
      const {file:entry} = await resolveFile(root,root,surface.entry,"obligation surface entry");
      let pending = models.get(entry);
      if (!pending) {
        pending = linkedEntry(root,entry);
        models.set(entry,pending);
      }
      const linked = await pending;
      const target = findDeclaration(linked.model.specification,surface.declaration,entry);
      if (!row.links.some(link=>link.status === "resolved" && link.declarationId === target.id &&
          link.declarationFile === target.syntax.span.file && link.entry === entry && link.modelDigest === linked.model.digest)) {
        throw new TypeError(`Obligation surface ${surface.id} is unrelated to the decision's canonical links`);
      }
      const declaration = findAstDeclaration(linked.model.specification,target.id);
      return {...linked,entry,declarationId:target.id,point:declaration?.result?.kind === "point"};
    })();
    const notApplicable = !active ? "Decision is retired"
      : row.decision.state === "assumption" || row.decision.state === "open" ? "Decision has no governing approval or delegation"
      : surface.kind === "operation" && !active.point ? "Surface is not an exposed point contract" : undefined;
    for (const rule of rules(surface)) {
      const parts = candidateParts(surface,rule.judgment,rule.slot);
      const id = JSON.stringify(parts);
      const waiver = waivers.get(id);
      waivers.delete(id);
      const references = targets(surface,rule).map(reference => {
        if (active) try {
          const target = findDeclaration(active.model.specification,reference.declaration,active.entry);
          return {...reference,status:"linked" as const,declarationId:target.id,file:target.syntax.span.file};
        } catch (error) { if (!(error instanceof DeclarationNotFoundError)) throw error; }
        return {...reference,status:"unresolved" as const};
      });
      const candidate: DerivedCandidate = {
        id,decision:surface.decision,surface:surface.id,judgment:rule.judgment,slot:rule.slot,
        prerequisites:(rule.prerequisites ?? []).map(judgment=>JSON.stringify(candidateParts(surface,judgment))),
        source:active ? {entry:active.entry,declarationId:active.declarationId,modelDigest:active.model.digest}
          : {entry:surface.entry,declaration:surface.declaration,status:"retired"},scope:surface.scope,targets:references,
        disposition: notApplicable ? "inapplicable" : waiver ? "waived" : "scheduled",
        reason:notApplicable ?? waiver?.reason,waiver,
      };
      candidates.push(candidate);
      if (candidate.disposition !== "scheduled" || !active) continue;
      const selection: RefinementSelection = {key:rule.judgment === "preservation" ? "simulation"
        : rule.judgment === "liveness" ? "leadsTo" : rule.judgment === "reachability" ? "reachability" : "semantic",
        basis:"selected-specification",
        reason:"Derived from the linked decision and declared surface",scope:JSON.stringify(surface.scope)};
      const verifier = await planDerivedModel(surface,rule,active,selection,plugins,id) ?? planCheck(surface,rule);
      obligations.push({
        id,file:metadata.file,bindingDigest:digest(bytes),bindingInputs:[[intent.file,digest(recorded)]],
        bindingLookups:[[metadata.requested,metadata.file],[intent.requested,intent.file]],
        key:[surface.decision,surface.id,rule.judgment,rule.slot].filter(Boolean).join(":"),kind:"specification",
        claim:{model:active.model,entry:active.entry,declarationId:active.declarationId,
          externalSources:active.externalSources,lookups:active.lookups},
        verifiers:[{id:JSON.stringify([...parts,rule.judgment]),key:rule.judgment,required:true,selection,verifier}],
      });
    }
  }
  if (waivers.size) throw new TypeError(`Waiver names no derived obligation: ${waivers.keys().next().value}`);
  return { candidates,obligations };
}

function planCheck(surface: ObligationSurface, rule: Rule): Verifier {
  return { descriptor:{id:"unvibe-derived-semantic",version:"1",inputs:[],
    capabilities:[{target:"specification",bases:["selected-specification"]}],
    settings:{surface,rule}},
    verify({claim}) {
      return evaluateFinite(surface,rule,claim.model,claim.entry) ??
        evaluateRelationship(surface,rule,claim.model,claim.entry) ??
        {verdict:"inconclusive",basis:"none",reason:"Derived judgment has no compatible checker"};
    },
  };
}
