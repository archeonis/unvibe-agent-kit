import type { Span } from "@archeonis/unvibe-language";
import { isSpecificationFingerprint, resolveSpecificationBinding, type SpecificationBinding } from "./specification-fingerprint.ts";

export type VerificationBinding = Readonly<{
  id: string;
  adapter: string;
  reviewedSpecificationFingerprint?: string;
  options: unknown;
}>;
export type VerificationObligation = Readonly<{
  id: string;
  specification: SpecificationBinding;
  scope: string;
  bindings: readonly VerificationBinding[];
}>;
export type AdapterObservation = Readonly<{
  status: "passed" | "violation" | "inconclusive";
  evidence: Readonly<Record<string, unknown>>;
}>;
export type VerificationAdapter = (options: unknown, context: Readonly<{ projectRoot: string }>) => AdapterObservation | Promise<AdapterObservation>;
export type BindingResult = Readonly<{ id: string; adapter: string }> & (AdapterObservation | Readonly<{
  status: "stale" | "invalid" | "not-run";
  reason: string;
  evidence?: never;
}>);
export type ObligationResult = Readonly<{
  id: string;
  scope: string;
  entry?: string;
  targetId?: string;
  span?: Span;
  currentFingerprint?: string;
  reason?: string;
  assessment: "unknown" | "corroborated" | "challenged";
  bindings: readonly BindingResult[];
}>;

function uniqueIds(items: readonly { id: string }[], subject: string) {
  const seen = new Set<string>();
  for (const { id } of items) {
    if (typeof id !== "string" || !id.trim() || seen.has(id)) throw new TypeError(`Invalid or duplicate ${subject} ID: ${JSON.stringify(id)}`);
    seen.add(id);
  }
}

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function runBinding(binding: VerificationBinding, fingerprint: string, projectRoot: string,
  adapters: Readonly<Record<string, VerificationAdapter>>): Promise<BindingResult> {
  const { id, adapter, reviewedSpecificationFingerprint: reviewed } = binding;
  const identity = { id, adapter };
  if (reviewed === undefined) return { ...identity, status: "not-run", reason: "No reviewed specification fingerprint" };
  if (!isSpecificationFingerprint(reviewed)) return { ...identity, status: "invalid", reason: "Missing or invalid reviewed specification fingerprint" };
  if (reviewed !== fingerprint) return { ...identity, status: "stale", reason: `Review the binding before replacing ${reviewed} with ${fingerprint}` };
  const execute = Object.hasOwn(adapters, adapter) ? adapters[adapter] : undefined;
  if (!execute) return { ...identity, status: "not-run", reason: "Adapter not registered" };
  try {
    const { status, evidence } = await execute(binding.options, { projectRoot });
    if (status !== "passed" && status !== "violation" && status !== "inconclusive") throw new TypeError("Unknown adapter result status");
    return { ...identity, status, evidence };
  } catch (error) {
    return { ...identity, status: "inconclusive", evidence: { reason: reason(error) } };
  }
}

export function validateVerificationPlan(obligations: readonly VerificationObligation[]): void {
  if (!obligations.length) throw new TypeError("A verification plan requires at least one obligation");
  uniqueIds(obligations, "obligation");
  for (const { bindings, id, scope } of obligations) {
    if (typeof scope !== "string" || !scope.trim()) throw new TypeError(`Obligation ${id} requires an explicit scope`);
    uniqueIds(bindings, `binding in ${id}`);
  }
}

/** Resolve explicit obligations against the canonical sources, then collect scoped evidence. */
export async function runVerificationPlan(obligations: readonly VerificationObligation[],
  adapters: Readonly<Record<string, VerificationAdapter>>): Promise<readonly ObligationResult[]> {
  validateVerificationPlan(obligations);
  const results: ObligationResult[] = [];
  for (const { id, scope, bindings, specification } of obligations) {
    let resolved: Awaited<ReturnType<typeof resolveSpecificationBinding>>;
    try { resolved = await resolveSpecificationBinding(specification); }
    catch (error) {
      const message = reason(error);
      results.push({ id, scope, assessment: "unknown", reason: message,
        bindings: bindings.map(({ id, adapter }) => ({ id, adapter, status: "invalid", reason: message })) });
      continue;
    }
    const { entry, target, fingerprint, projectRoot } = resolved;
    const observations: BindingResult[] = [];
    for (const binding of bindings) observations.push(await runBinding(binding, fingerprint, projectRoot, adapters));
    const assessment = observations.some(({ status }) => status === "violation") ? "challenged"
      : observations.length && observations.every(({ status }) => status === "passed") ? "corroborated" : "unknown";
    results.push({ id, scope, entry, targetId: target.id, span: target.syntax.span, currentFingerprint: fingerprint,
      ...(observations.length ? {} : { reason: "No verification bindings declared" }), assessment, bindings: observations });
  }
  return results;
}
