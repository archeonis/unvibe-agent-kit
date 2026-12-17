---
name: unvibe
description: "Coordinate specification-first, test-driven Unvibe development when creating or changing behavior, .uv specifications, refinement, tests or implementations."
---

# Unvibe methodology

Use this skill as the coordinating role. The user's intent and the canonical `spec/**/*.uv` files define the contract, not current implementation behavior or test output.

Check tooling in the target project, not the agent installation. Use its existing commands and lockfile: `@archeonis/unvibe-language` validates syntax and static linkage; `@archeonis/unvibe-check` links and executes Node tests. The agent kit installs neither dependency. Apply the project's dependency policy before adding tools, and record any checks that could not run.

## Activate delegation

When the user or applicable project instructions authorize specialist delegation, launch each specialist as its stage becomes ready. Do not wait for a separate request for each launch. If the runtime requires authorization and none applies, ask once before the first specialist stage; a request limited to design or clarification does not authorize implementation.

Before the first specialist stage, read and follow the guide for the active runtime: [Pi delegation](references/delegation-pi.md) or [Claude Code delegation](references/delegation-claude.md). In other runtimes, use the native delegation tool and the discovered role names. Follow the shared [handoff contract](references/handoffs.md) in every runtime.

## Development order

For new or changed behavior:
1. Use unvibe-elicitation to discover intent and obtain user-owned decisions. Use unvibe-specification to express confirmed requirements in .uv files. Validate the specification syntax and supported linking rules; assess semantic adequacy, consistency and necessary refinements.
2. Delegate test derivation to `unvibe-verifier` before implementing new behavior. When the checks are ready, delegate test-correspondence review to `unvibe-assessor` in a fresh context. Resolve material findings and establish relevant red evidence against the defective baseline or a minimal inert stub when applicable.
3. Delegate implementation to `unvibe-implementer` after the contract and checks are ready. Run verification and delegate final evidence assessment to `unvibe-assessor` in a fresh context.

This is a methodological order, not a workflow state machine. Work on existing artifacts incrementally; combine or revisit activities when warranted. Do not start behavior-changing implementation before its applicable canonical contract and independently derived checks exist. A stub containing no new behavior is allowed to enable testing. Do not artificially make existing correct behavior fail.

## Coordination and decision ownership

- The main agent owns user interaction, confirmed requirements, specification edits and reconciliation. Use the elicitation skill at the beginning of a task and whenever new material uncertainty appears.
- A user request to design or clarify does not authorize implementation. Respect the requested scope.
- For material, user-owned ambiguity, ask a focused question and end the response when the answer is necessary. Work on independent portions only when useful. Never turn silence into consent.
- Use specialists in fresh contexts where available. Delegate with exact artifact paths, scope, user-confirmed decisions and constraints. Give the verifier contracts and necessary public interfaces, not the intended algorithm or internal implementation rationale. Give the assessor evidence and rubrics, not the author's reasoning.
- Only the main agent reconciles findings that require changes to specifications or user decisions; the verifier writes tests, implementer writes production code, assessor reports findings. Avoid concurrent edits to the same files.
- If the runtime has no delegation capability or the user declines delegation, load the appropriate skill and perform the responsibility separately within the authorized scope. Label review as self-review. Do not claim independence.
- Use [coordination and handoffs](references/handoffs.md) for role contracts and [completion](references/completion.md) for the final evidence report.

## Existing work

A regression requires reproducing the observed discrepancy against the existing intended contract, then rerunning against the fix. If the intended behavior is uncertain, clarify it before changing the contract. A behavior-preserving refactor needs an appropriate baseline and after-change checks. Do not manufacture a new spec for incidental implementation details.
