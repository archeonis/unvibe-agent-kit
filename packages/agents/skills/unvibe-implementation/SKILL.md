---
name: unvibe-implementation
description: "Implement or refactor software against canonical .uv specifications and previously derived verification tests, without changing required behavior to satisfy tests."
---

# Implementation

Read the selected slice's canonical specification, derived checks and relevant review findings. Implement the thin end-to-end behavior and preserve earlier contracts. If implementation reveals a material requirement or modeling gap, send the evidence to the coordinator and resume the affected slice after reconciliation.

Implement the canonical contract using the derived checks as evidence, not as the source of requirements. Do not ship a copy of the test oracle as a separate production verifier unless that is itself required. Prefer native target-language primitives, simple local design and the project's existing architectural conventions. Keep implementation decisions within delegated authority. Treat implementation as the final refinement of the specification.

If tests or specs are missing, ambiguous or contradictory, report the issue to the main agent; do not invent material behavior or change the oracle to make the code pass. Do not silently weaken specifications, modify verification expectations, skip tests or bypass checks. Changes to tests or contracts require explicit reconciliation by the appropriate role. A small non-behavioral interface or observation hook can be prepared before the test is executable. Follow [tooling gap guidance](../unvibe/references/tooling-gaps.md) for missing automation. Implement shared Unvibe fixes only when authorized by the assignment.

Run focused checks and applicable wider regression, static and architecture checks using existing commands. Report actual results, unresolved limitations and file paths. For behavior-preserving changes establish relevant before/after evidence under equivalent contracts and scope. For a bug retain the failing baseline or reproduction evidence. No hard workflow gates are needed, but test-first is the methodology.

Read [implementation patterns](references/implementation.md) as needed. Do not claim complete conformance from successful execution alone.
