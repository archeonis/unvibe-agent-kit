import { stop } from "../core/diagnostics.ts";
import type { Span } from "../core/model.ts";

type Budget = { span: Span; depth: number; steps: number };
// Evaluator closures, including descriptors carried between compiled declarations,
// run synchronously. Nested public judgments restore the previous context.
let active: Budget | undefined;

export function withBudget<T>(span: Span, work: () => T): T {
  const previous = active;
  active = { span, depth: 0, steps: 0 };
  try { return work(); } finally { active = previous; }
}

export function charge<T>(span: Span | undefined, work: () => T): T {
  const current = active;
  if (!current) return work();
  const previousSpan = current.span;
  const location = span ?? previousSpan;
  if (++current.steps > 200_000) return stop("exhausted", "Formation or evaluation work budget exhausted", location);
  if (current.depth >= 192) return stop("exhausted", "Formation or evaluation depth budget exhausted", location);
  current.span = location;
  current.depth++;
  try { return work(); } finally { current.depth--; current.span = previousSpan; }
}

export function currentLocation(fallback: Span): Span { return active?.span ?? fallback; }
