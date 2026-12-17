---
name: unvibe-verification
description: "Derive and maintain executable checks from canonical .unvibe contracts before implementing behavior; use independent oracles, explicit claim bindings, scope and appropriate test methods."
---

# Specification-derived verification

Work from valid, confirmed canonical .unvibe contracts and the necessary public test interfaces. Do not infer the expected result from production logic. If the contract is ambiguous or incomplete, return a question to the main agent. Do not change production behavior or canonical requirements.

- When creating, naming or organizing tests, follow [test layout and traceability](references/test-layout.md). Respect the project's runner and semantic ownership; create only needed directories.
- Identify relevant claims across the change and its dependencies, including invariants, operation contracts, behavior, architecture and empirical constraints. Map each to a test or explicitly report the gap. A binding alone is not semantic coverage.
- Select an appropriate method using [test design](references/test-design.md). Prefer general properties/model checks for general claims; use focused examples for witnesses or regressions as appropriate.
- Use independent oracles. Preserve logical operators, quantifiers, allowed outcomes, preconditions, bounds, environmental assumptions and observation boundaries. Avoid copying production logic or building a generic DSL evaluator in project tests.
- Link checks with the installed check API where supported; see [check API](references/check-api.md). Await check calls. Existing methods and scope are metadata, not guaranteed proof. For unsupported targets, record explicit traceability and limitations without claiming a native binding.
- Obtain meaningful discrimination evidence: relevant failure against a known defective baseline, an inert stub, or controlled relevant nonconforming example. Do not count setup errors, compilation failures, skips, or arbitrary exceptions as red evidence. Existing correct implementations need no fabricated failure.
- Before implementation, ask for independent test correspondence assessment; provide the spec, tests, scope, independent oracle and relevant witnesses. Report unresolved gaps. Re-evaluate changed tests against the specification, not desired passing code.

Use [evidence](references/evidence.md) for classification and [stateful testing](references/stateful-testing.md) where applicable. Specification-only or refinement-only executable checks are selective; reviews are systematic. Deliver executable tests and precise evidence, not a declaration of formal validity.
