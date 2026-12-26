---
name: unvibe
description: "Coordinate iterative Unvibe development in verified slices from user intent through canonical .uv contracts, derived checks and implementation."
---

# Unvibe methodology

Use this skill as the coordinating role. The user's intent and the canonical `spec/**/*.uv` files define the contract, not current implementation behavior or test output.

Name the governing claim, the real artifact it constrains, and what you can observe of that artifact. Derive the smallest executable oracle or direct rule that can distinguish acceptable from unacceptable observations. Prefer a native assertion when it suffices; use an existing observer or runner before adding tooling. Checking a project's dependency boundary is different from developing and testing a dependency checker. Do not build the latter unless explicitly authorized.

Use [oracle derivation](../unvibe-verification/references/oracle-derivation.md) and [test design](../unvibe-verification/references/test-design.md). The [language tooling](../unvibe-specification/references/tooling.md) and [Node check API](../unvibe-verification/references/verification-api.md) are optional. Keep model adequacy and feasibility, refinement preservation, oracle correspondence and implementation conformance separate: a model witness does not exercise the implementation, and a passing test does not validate its oracle.

## Activate delegation

Handle small or straightforward changes in the main session. A new stage, available role, or fresh context alone is not a reason to launch a child. For larger work, default to at most one specialist doing the work and, when independent review materially reduces risk, one assessor for the integrated specification, tests, and implementation. This is a default for the whole task, not a quota per stage. Add a specialist only for a concrete, non-overlapping question whose value justifies the extra context. Do not launch multiple agents to rediscover the same facts.

Delegate only with authorization from the user or applicable project instructions. If authorization is required and delegation is justified but not authorized, ask once before launching. A design or clarification request does not authorize implementation. Do not delegate recursively by default.

Before the first specialist stage, read and follow the guide for the active runtime: [Pi delegation](references/delegation-pi.md) or [Claude Code delegation](references/delegation-claude.md). In other runtimes, use the native delegation tool and the discovered role names. Follow the shared [handoff contract](references/handoffs.md) in every runtime.

## Develop in vertical slices

Pick the smallest coherent observable outcome that can be modeled, implemented and checked. Carry forward system-wide constraints and earlier contracts. See [iterative delivery and abstraction levels](references/vertical-slices.md).

Within each slice:
1. Use unvibe-elicitation to discover intent and obtain user-owned decisions. Use unvibe-specification to express confirmed requirements in .uv files. Validate the specification syntax and supported linking rules; assess semantic adequacy, consistency and necessary refinements.
2. Derive checks before implementing new behavior where feasible. Link each check to its claim and use the smallest sufficient method against the actual artifact. Resolve material findings and establish relevant red evidence against a defective baseline or inert stub when applicable. Select a verifier only if test derivation itself warrants a specialist.
3. Implement after the contract and derived checks are ready. Run verification and assess the actual evidence; distinguish unavailable checks from passing checks. When using an independent assessor, prefer one integrated review with the applicable rubrics. Do not defer a material uncertainty that would make implementation premature.

Revisit any step when evidence changes the understanding. Start behavior-changing code once the slice's relevant contract and independent checks are ready. A stub or observation hook can make the check executable. Land the verified increment before expanding the model where dependencies permit. If an automated path is missing, [close the tooling gap](references/tooling-gaps.md), preserve the original claim and identify any evidence still required.

## Coordination and decision ownership

- The main agent owns user interaction, confirmed requirements, specification edits and reconciliation. Use the elicitation skill for the selected slice and whenever new material uncertainty appears.
- A user request to design or clarify does not authorize implementation. Respect the requested scope.
- For material, user-owned ambiguity, ask a focused question and end the response when the answer is necessary. Work on independent portions only when useful. Never turn silence into consent.
- Reserve a fresh context for independent review. For corrections, resume the same specialist when available and send the changed paths and outstanding findings, not the original brief again. Do not ask an author to review their own work independently. When a new independent pass is warranted, bound it to the changed evidence and affected findings, widening only when dependencies require it.
- Pass exact artifact paths and relevant sections, prior checks and their outcomes, and the unresolved question. Give the verifier contracts, necessary public interfaces, and verified tools and commands, not the intended algorithm. Give the assessor canonical artifacts, evidence and rubrics, not the author's conclusions.
- Only the main agent reconciles findings that require changes to specifications or user decisions; the verifier writes tests, implementer writes production code, assessor reports findings. Avoid concurrent edits to the same files.
- When acting without an assessor, label the review as self-review. If independent review is required but unavailable, report the unmet requirement; do not substitute self-review silently.
- Use [coordination and handoffs](references/handoffs.md) for role contracts and [completion](references/completion.md) for the final evidence report.

## Existing work

A regression requires reproducing the observed discrepancy against the existing intended contract, then rerunning against the fix. If the intended behavior is uncertain, clarify it before changing the contract. A behavior-preserving refactor needs an appropriate baseline and after-change checks. Do not manufacture a new spec for incidental implementation details.
