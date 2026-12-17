---
name: unvibe-verification
description: "Derive and maintain executable checks from canonical .uv contracts before implementing behavior; use independent oracles, explicit claim bindings, scope and appropriate test methods."
---

# Specification-derived verification

Work from valid, confirmed canonical .uv contracts and the necessary public test interfaces. Do not infer the expected result from production logic. If the contract is ambiguous or incomplete, return a question to the main agent. Do not change production behavior or canonical requirements.

- Mirror the canonical `spec/` hierarchy under `tests/`: retain relative paths and file stems, adapting only to the project runner. If the existing layout prevents a physical mirror, record an explicit mapping. Follow [test layout and traceability](references/test-layout.md).
- Identify relevant claims across the change and its dependencies, including invariants, operation contracts, behavior, architecture and empirical constraints. Map each to a test or explicitly report the gap. A binding alone is not semantic coverage.
- Prefer property-based testing (PBT) for general input/output claims and model-based testing (MBT) for stateful behavior, protocols and sequences. Use focused examples, exhaustive checks, static analysis or measurements when they fit the claim better. See [test design](references/test-design.md).
- Use independent oracles. Preserve logical operators, quantifiers, allowed outcomes, preconditions, bounds, environmental assumptions and observation boundaries. Avoid copying production logic or building a generic DSL evaluator in project tests.
- Use the target project's language, runner and test libraries. Link each check to its canonical declaration and claim using an available native binding or explicit metadata. For projects already using the optional Node integration, see [check API](references/check-api.md). Do not require that integration for traceability.
- Obtain meaningful discrimination evidence: relevant failure against a known defective baseline, an inert stub, or controlled relevant nonconforming example. Do not count setup errors, compilation failures, skips, or arbitrary exceptions as red evidence. Existing correct implementations need no fabricated failure.
- Before implementation, ask for independent test correspondence assessment; provide the spec, tests, scope, independent oracle and relevant witnesses. Report unresolved gaps. Re-evaluate changed tests against the specification, not desired passing code.

Use [evidence](references/evidence.md) for classification and [stateful testing](references/stateful-testing.md) where applicable. Specification-only or refinement-only executable checks are selective; reviews are systematic. Deliver executable tests and precise evidence, not a declaration of formal validity.
