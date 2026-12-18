---
name: unvibe
description: "Coordinate specification-first, test-driven Unvibe development when creating or changing behavior, .uv specifications, refinement, tests or implementations."
---

# Unvibe methodology

Use this skill as the coordinating role. The user's intent and the canonical `spec/**/*.uv` files define the contract, not current implementation behavior or test output.

Name the governing claim, the real artifact it constrains, and what you can observe of that artifact. Derive the smallest executable oracle or direct rule that can distinguish acceptable from unacceptable observations. Prefer a native assertion when it suffices; use an existing observer or runner before adding tooling. Checking a project's dependency boundary is different from developing and testing a dependency checker. Do not build the latter unless explicitly authorized.

Use [oracle derivation](../unvibe-verification/references/oracle-derivation.md) and [test design](../unvibe-verification/references/test-design.md). The [language tooling](../unvibe-specification/references/tooling.md) and [Node check API](../unvibe-verification/references/check-api.md) are optional. Keep model adequacy and feasibility, refinement preservation, oracle correspondence and implementation conformance separate: a model witness does not exercise the implementation, and a passing test does not validate its oracle.

## Activate delegation

When the user or applicable project instructions authorize specialist delegation, launch each specialist as its stage becomes ready. Do not wait for a separate request for each launch. If the runtime requires authorization and none applies, ask once before the first specialist stage; a request limited to design or clarification does not authorize implementation.

Before the first specialist stage, read and follow the guide for the active runtime: [Pi delegation](references/delegation-pi.md) or [Claude Code delegation](references/delegation-claude.md). In other runtimes, use the native delegation tool and the discovered role names. Follow the shared [handoff contract](references/handoffs.md) in every runtime.

## Development order

For new or changed behavior:
1. Use unvibe-elicitation to discover intent and obtain user-owned decisions. Use unvibe-specification to express confirmed requirements in .uv files. Validate the specification syntax and supported linking rules; assess semantic adequacy, consistency and necessary refinements.
2. Derive checks before implementing new behavior where feasible. Link each check to its claim and use the smallest sufficient method against the actual artifact. Use `unvibe-verifier` and fresh-context `unvibe-assessor` correspondence review when delegation is authorized and available; otherwise perform the responsibilities separately and disclose self-review. Resolve material findings and establish relevant red evidence against a defective baseline or inert stub when applicable.
3. Implement after the contract and derived checks are ready, using `unvibe-implementer` when authorized and available. Run verification and assess the actual evidence; distinguish unavailable checks from passing checks.

This is a methodological order, not a workflow state machine. Work on existing artifacts incrementally; combine or revisit activities when warranted. Do not start behavior-changing implementation before its applicable canonical contract and independently derived checks exist. A stub containing no new behavior is allowed to enable testing. Do not artificially make existing correct behavior fail.

## Coordination and decision ownership

- The main agent owns user interaction, confirmed requirements, specification edits and reconciliation. Use the elicitation skill at the beginning of a task and whenever new material uncertainty appears.
- A user request to design or clarify does not authorize implementation. Respect the requested scope.
- For material, user-owned ambiguity, ask a focused question and end the response when the answer is necessary. Work on independent portions only when useful. Never turn silence into consent.
- Use specialists in fresh contexts where available. Delegate with exact artifact paths, scope, user-confirmed decisions and constraints. Give the verifier contracts, necessary public interfaces, and the repository's verified or user-approved tools and commands, not the intended algorithm or internal implementation rationale. Give the assessor evidence and rubrics, not the author's reasoning.
- Only the main agent reconciles findings that require changes to specifications or user decisions; the verifier writes tests, implementer writes production code, assessor reports findings. Avoid concurrent edits to the same files.
- If the runtime has no delegation capability or the user declines delegation, load the appropriate skill and perform the responsibility separately within the authorized scope. Label review as self-review. Do not claim independence.
- Use [coordination and handoffs](references/handoffs.md) for role contracts and [completion](references/completion.md) for the final evidence report.

## Existing work

A regression requires reproducing the observed discrepancy against the existing intended contract, then rerunning against the fix. If the intended behavior is uncertain, clarify it before changing the contract. A behavior-preserving refactor needs an appropriate baseline and after-change checks. Do not manufacture a new spec for incidental implementation details.
