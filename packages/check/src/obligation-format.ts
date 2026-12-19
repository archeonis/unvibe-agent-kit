import type { createObligationWorkflow } from "./obligations.ts";

type Workflow = ReturnType<typeof createObligationWorkflow>;
type Inventory = ReturnType<Workflow["list"]>;
type Status = Awaited<ReturnType<Workflow["status"]>>;
type Item = Status["obligations"][number];

const line = (text: string) => text.replace(/[\r\n\t]/g, " ");
const joined = (values: readonly string[]) => values.map(line).join(", ");

/** Compact inventory for terminal and agent output; structured data is unchanged. */
export function formatObligationList(inventory: Inventory, { details = false } = {}): string {
  const items = inventory.flatMap(({ obligations }) => obligations);
  const unbound = items.filter(({ bindings }) => !bindings.length).length;
  const lines = [`Relations: ${inventory.length} | Obligations: ${items.length} (${items.length - unbound} bound, ${unbound} unbound)`];
  for (const { id, relation, obligations, subject, reference } of inventory) {
    lines.push(`${line(id)}: ${line(relation)}`);
    if (details) lines.push(`  Subject: ${joined(subject)}`, `  Reference: ${joined(reference)}`);
    for (const obligation of obligations) {
      const binding = obligation.bindings.length ? joined(obligation.bindings.map(({ id }) => id)) : "unbound";
      lines.push(`  ${line(obligation.id)}: ${binding}`);
      if (details) {
        lines.push(`    ${line(obligation.statement)}`);
        if (obligation.correspondence) {
          const { subject, reference, comparison } = obligation.correspondence;
          lines.push(`    Observe ${line(subject)} against ${line(reference)}: ${line(comparison)}`);
        }
      }
    }
  }
  return lines.join("\n");
}

/** Show actionable outcomes and drift without serializing hashes or repeating healthy bindings. */
export function formatObligationStatus({ inventoryChanged, obligations }: Status): string {
  const counts = { corroborated: 0, challenged: 0, unknown: 0 };
  const relations = new Map<string, Item[]>();
  for (const item of obligations) {
    counts[item.assessment]++;
    const group = relations.get(item.relationId);
    if (group) group.push(item);
    else relations.set(item.relationId, [item]);
  }
  const lines = [`Inventory: ${inventoryChanged ? "changed or missing" : "current"} | Obligations: ${obligations.length} (` +
    `${counts.corroborated} corroborated, ${counts.challenged} challenged, ${counts.unknown} unknown)`];
  for (const [relation, items] of relations) {
    lines.push(line(relation));
    const unbound = items.filter(({ bindings }) => !bindings.length).map(({ obligationId }) => obligationId);
    if (unbound.length) lines.push(`  Unbound: ${joined(unbound)}`);
    for (const { obligationId, assessment, bindings } of items) {
      if (!bindings.length || assessment === "corroborated") continue;
      lines.push(`  ${line(obligationId)}: ${assessment}`);
      for (const { id, outcome, reviewed, reviewDrift, evaluationDrift } of bindings) {
        const details = [!reviewed ? "not reviewed" : reviewDrift.length ? `review drift: ${joined(reviewDrift)}` : "",
          evaluationDrift.length && outcome !== "not-run" ? `evaluation drift: ${joined(evaluationDrift)}` : ""].filter(Boolean);
        const suffix = details.length ? `; ${details.join("; ")}` : "";
        lines.push(`    ${line(id)}: ${outcome}${outcome !== "not-run" && evaluationDrift.length ? " (recorded)" : ""}${suffix}`);
      }
    }
    const passing = items.filter(({ assessment }) => assessment === "corroborated").map(({ obligationId }) => obligationId);
    if (passing.length) lines.push(`  Corroborated: ${joined(passing)}`);
  }
  return lines.join("\n");
}
