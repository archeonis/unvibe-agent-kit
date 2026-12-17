---
name: unvibe
description: "Coordinate specification-first, test-driven Unvibe development when creating or changing behavior, .unvibe specifications, refinement, tests or implementations."
---

# Unvibe methodology

Use this skill as the coordinating role. The user's intent and the canonical `spec/**/*.unvibe` files define the contract, not current implementation behavior or test output.

Check tooling in the target project, not the agent installation. Use its existing commands and lockfile: `@archeonis/unvibe-language` validates syntax and static linkage; `@archeonis/unvibe-check` links and executes Node tests. The agent kit installs neither dependency. Apply the project's dependency policy before adding tools, and record any checks that could not run.

## Development order

For new or changed behavior:
1. Use unvibe-elicitation to discover intent and obtain user-owned decisions. Use unvibe-specification to express confirmed requirements in .unvibe files. Validate the specification syntax and supported linking rules; assess semantic adequacy, consistency and necessary refinements.
2. Use unvibe-verifier with unvibe-verification to derive executable checks from the specification before implementing new behavior. Obtain an independent assessment of test correspondence. Establish relevant red evidence against the defective baseline or a minimal inert stub when applicable.
3. Use unvibe-implementer with unvibe-implementation to implement against the specification and tests. Run verification and use unvibe-assessor to evaluate final evidence.

This is a methodological order, not a workflow state machine. Work on existing artifacts incrementally; combine or revisit activities when warranted. Do not start behavior-changing implementation before its applicable canonical contract and independently derived checks exist. A stub containing no new behavior is allowed to enable testing. Do not artificially make existing correct behavior fail.

## Coordination and decision ownership

- The main agent owns user interaction, confirmed requirements, specification edits and reconciliation. Use the elicitation skill at the beginning of a task and whenever new material uncertainty appears.
- A user request to design or clarify does not authorize implementation. Respect the requested scope.
- For material, user-owned ambiguity, ask a focused question and end the response when the answer is necessary. Work on independent portions only when useful. Never turn silence into consent.
- Use specialists in fresh contexts where available. Delegate with exact artifact paths, scope, user-confirmed decisions and constraints. Give the verifier contracts and necessary public interfaces, not the intended algorithm or internal implementation rationale. Give the assessor evidence and rubrics, not the author's reasoning.
- Only the main agent reconciles findings that require changes to specifications or user decisions; the verifier writes tests, implementer writes production code, assessor reports findings. Avoid concurrent edits to the same files.
- If delegation is unavailable, load the appropriate skill and perform the responsibility separately; label review as self-review. Do not claim independence.
- Use [coordination and handoffs](references/handoffs.md) for role contracts and [completion](references/completion.md) for the final evidence report.

## Existing work

A regression requires reproducing the observed discrepancy against the existing intended contract, then rerunning against the fix. If the intended behavior is uncertain, clarify it before changing the contract. A behavior-preserving refactor needs an appropriate baseline and after-change checks. Do not manufacture a new spec for incidental implementation details.
