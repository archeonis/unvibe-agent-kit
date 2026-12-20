import type { createObligationWorkflow } from "./obligations.ts";

type Workflow = ReturnType<typeof createObligationWorkflow>;
type Status = Awaited<ReturnType<Workflow["status"]>>;
type Item = Status["obligations"][number];
type Inventory = readonly Readonly<{
  id: string;
  relation: string;
  subject: readonly string[];
  reference: readonly string[];
  obligations: readonly Readonly<{
    id: string;
    statement: string;
    kind?: "reasoned" | "semantic";
    correspondence?: Readonly<{ subject?: string; reference?: string; comparison?: string }>;
    bindings: readonly Readonly<{ id: string }>[];
  }>[];
}>[];

const line = (text: string) => text.replace(/[\r\n\t]/g, " ");
const joined = (values: readonly string[]) => values.map(line).join(", ");

/** Compact inventory for terminal and agent output; structured data is unchanged. */
export function formatObligationList(inventory: Inventory, { details = false } = {}): string {
  const items = inventory.flatMap(({ obligations }) => obligations);
  const reasoned = items.filter(({ kind }) => kind === "reasoned").length;
  const unbound = items.filter(({ bindings, kind }) => kind !== "reasoned" && !bindings.length).length;
  const lines = [`Relations: ${inventory.length} | Obligations: ${items.length} (${items.length - reasoned - unbound} bound, ${unbound} unbound, ${reasoned} reasoned)`];
  for (const { id, relation, obligations, subject, reference } of inventory) {
    lines.push(`${line(id)}: ${line(relation)}`);
    if (details) lines.push(`  Subject: ${joined(subject)}`, `  Reference: ${joined(reference)}`);
    for (const obligation of obligations) {
      const binding = obligation.kind === "reasoned" ? "reasoned" : obligation.bindings.length ? joined(obligation.bindings.map(({ id }) => id)) : "unbound";
      lines.push(`  ${line(obligation.id)}: ${binding}`);
      if (details) {
        lines.push(`    ${line(obligation.statement)}`);
        if (obligation.correspondence) {
          const { subject, reference = "the reference", comparison = "" } = obligation.correspondence;
          lines.push(`    ${subject ? `Observe ${line(subject)} against` : "Compare with"} ${line(reference)}: ${line(comparison)}`);
        }
      }
    }
  }
  return lines.join("\n");
}

/** Show actionable outcomes and drift without serializing hashes or repeating healthy bindings. */
export function formatObligationStatus({ inventoryChanged, obligations, uncovered = [] }: Omit<Status, "uncovered"> & Partial<Pick<Status, "uncovered">>): string {
  const counts = { corroborated: 0, "verified-selection": 0, "verified-artifact": 0, reasoned: 0, challenged: 0, unknown: 0 };
  const relations = new Map<string, Item[]>();
  for (const item of obligations) {
    counts[item.assessment]++;
    const group = relations.get(item.relationId);
    if (group) group.push(item);
    else relations.set(item.relationId, [item]);
  }
  const summary = [`${counts.corroborated} corroborated`,
    ...(counts["verified-selection"] ? [`${counts["verified-selection"]} verified selections`] : []),
    ...(counts["verified-artifact"] ? [`${counts["verified-artifact"]} scoped artifact verifications`] : []),
    `${counts.reasoned} reasoned`, `${counts.challenged} challenged`, `${counts.unknown} unknown`];
  const lines = [`Inventory: ${inventoryChanged ? "changed or missing" : "current"} | Obligations: ${obligations.length} (${summary.join(", ")})`];
  for (const [relation, items] of relations) {
    lines.push(line(relation));
    const verified = items.filter(({ kind }) => kind !== "reasoned");
    const unbound = verified.filter(({ bindings }) => !bindings.length).map(({ obligationId }) => obligationId);
    if (unbound.length) lines.push(`  Unbound: ${joined(unbound)}`);
    const unreasoned = items.filter(({ kind, assessment }) => kind === "reasoned" && assessment !== "reasoned");
    for (const { obligationId, bindings } of unreasoned) {
      const [state] = bindings;
      lines.push(`  ${line(obligationId)}: ${state.reviewed ? `reasoning outdated (${joined(state.reviewDrift)} changed)` : "needs reasoning"}`);
    }
    for (const { obligationId, assessment, bindings } of verified) {
      if (!bindings.length || assessment === "corroborated" || assessment === "verified-selection" || assessment === "verified-artifact") continue;
      lines.push(`  ${line(obligationId)}: ${assessment}`);
      for (const { id, outcome, reviewed, reviewDrift, evaluationDrift, artifact } of bindings) {
        const details = [!reviewed ? "not reviewed" : reviewDrift.length ? `review drift: ${joined(reviewDrift)}` : "",
          evaluationDrift.length && outcome !== "not-run" ? `evaluation drift: ${joined(evaluationDrift)}` : ""].filter(Boolean);
        const suffix = details.length ? `; ${details.join("; ")}` : "";
        lines.push(`    ${line(id)}: ${artifact?.status ?? outcome}${outcome !== "not-run" && evaluationDrift.length ? " (recorded)" : ""}${suffix}`);
      }
    }
    const reasoned = items.filter(({ assessment }) => assessment === "reasoned").map(({ obligationId }) => obligationId);
    if (reasoned.length) lines.push(`  Reasoned: ${joined(reasoned)}`);
    const passing = items.filter(({ assessment }) => assessment === "corroborated").map(({ obligationId }) => obligationId);
    if (passing.length) lines.push(`  Corroborated: ${joined(passing)}`);
    const selections = items.filter(({ assessment }) => assessment === "verified-selection").map(({ obligationId }) => obligationId);
    if (selections.length) lines.push(`  Verified selections: ${joined(selections)}`);
    const scoped = items.filter(({ assessment }) => assessment === "verified-artifact").map(({ obligationId }) => obligationId);
    if (scoped.length) lines.push(`  Scoped artifact verifications: ${joined(scoped)}`);
  }
  for (const { relationId, files } of uncovered) lines.push(`${line(relationId)}: uncovered subject files: ${joined(files)}`);
  return lines.join("\n");
}
