---
name: unvibe-verification
description: "Derive and maintain executable checks from canonical .uv contracts before implementing behavior; use independent oracles, explicit claim bindings, scope and appropriate test methods."
---

# Specification-derived verification

Work from the selected slice's confirmed canonical .uv contracts and relevant affected dependencies. Keep model judgments and implementation observations distinct. Do not infer the expected result from production logic. If the contract is ambiguous or incomplete, return a question to the main agent. Do not change production behavior or canonical requirements.

- Name the exact governing claim, actual target and observation boundary. Map observed values, traces or structure to the contract before evaluating them. A binding alone is not semantic coverage; a synthetic observer test cannot substitute for a check of the governed artifact.
- Derive the smallest independent oracle or direct rule that preserves preconditions, bounds, allowed outcomes and assumptions. Use an inline predicate when clear. Review both false acceptance and false rejection against the canonical claim. Do not copy production logic or create a project-local DSL evaluator. See [oracle derivation](references/oracle-derivation.md).
- Use [finite model checks](references/finite-model-checks.md) for invariant and simulation witnesses over an explicitly selected finite model.
- Use [concrete refinements](references/concrete-refinements.md) to bind supported claims to their subject, carrier and scope. Use the [stdlib modeling guide](../unvibe-specification/references/stdlib-modeling.md) to identify the canonical model.
- Choose evidence to suit each relevant claim: focused examples, bounded enumeration, properties, traces, lint rules, graph analysis or measurement. Use [verification planning](references/verification-planning.md) to decide what belongs in lint and what needs a different observer, and to inventory obligations and report their evidence. Reuse the target project's tools; disclose gaps rather than requiring a test for every declaration. See [test design](references/test-design.md).
- Mirror the semantic `spec/` grouping for applicable tests while preserving runner-native names and established test discovery. Use explicit bindings or mappings where needed. See [test layout and traceability](references/test-layout.md).
- Use the target project's language, runner and test libraries. Link each check to its canonical declaration and claim using an available native binding or explicit metadata. For projects already using the optional Node integration, see [check API](references/verification-api.md). Do not require that integration for traceability.
- After a canonical change, re-review linked manual tests for changed scope, expected outcomes and boundary cases. Use the optional freshness marker in the [check API](references/verification-api.md#optional-freshness-check-for-manual-oracles) when available. Refresh it only after reviewing the binding and assertions, even if the test itself needs no changes.
- Obtain meaningful discrimination evidence: relevant failure against a known defective baseline, an inert stub, or controlled relevant nonconforming example. Do not count setup errors, compilation failures, skips, or arbitrary exceptions as red evidence. Existing correct implementations need no fabricated failure.
- When independent assessment is authorized and warranted, provide the changed spec, tests, scope, oracle and relevant witnesses before implementing the affected behavior. [Close tooling gaps](../unvibe/references/tooling-gaps.md) using a linked check or evidence with explicit limits. Re-evaluate changed tests against the specification. Recheck earlier claims affected by the new slice.

Use [evidence](references/evidence.md) for classification and [stateful testing](references/stateful-testing.md) where applicable. Specification-only or refinement-only executable checks are selective; reviews are systematic. Deliver executable tests and precise evidence, not a declaration of formal validity.
