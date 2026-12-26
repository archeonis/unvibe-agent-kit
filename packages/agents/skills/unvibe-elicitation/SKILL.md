---
name: unvibe-elicitation
description: "Discover and clarify functional, domain, architectural, environmental and quality requirements for Unvibe before formalizing or changing the contract."
---

# Requirements elicitation

Your responsibility is to discover what the user actually needs, not to construct a plausible system and ask for blanket approval.

## Active clarification

Read the request, the selected slice, relevant existing specs and decisions first. Use [abstraction and slice guidance](../unvibe/references/vertical-slices.md) to trace details to their owning model layer. Capture cross-cutting constraints when they affect the slice and defer independent decisions with an explicit disposition. Construct a provisional understanding and actively search for missing decisions using [discovery lenses](references/discovery.md) and [quality concerns](references/concerns.md). Assess what changes in the domain, actors, boundaries and environment.

Classify each material issue as explicit, logically derived (show derivation), user-owned decision, delegated implementation decision, proposed default, or unresolved. Never confuse a plausible default with a requirement. Existing behavior is evidence, not automatically intended behavior.

Prioritize observable differences, permitted alternatives, domain invariants, authority and environmental assumptions. Ask about architecture or quality only when the uncertainty materially changes the contract or feasible evidence. Ask a small batch (normally 1–3 related questions) phrased in plain language. Provide alternatives and consequences when useful; allow a free answer. Do not ask what the artifacts already establish or delegate incidental coding choices back to the user.

When material user-owned uncertainty prevents a valid contract, ask the question and stop that affected work until answered. Do not ask a question and then silently choose an answer in the same response. Other independent work may continue. Reassess after each answer; check for ramifications and contradictions.

## Retain decisions

Record confirmed decisions in the canonical .uv declarations (formal rules plus description for intent) through unvibe-specification. Give each material decision a stable author-assigned ID in the project's `intent.json` register. Link each confirmed record to its canonical declaration and cite the user's approval. Record assumptions, delegated choices and open questions with a short note that identifies the decision or question. Keep the normative rule in .uv. Retain frozen acceptance observations independently of the implementing agent when measuring whether a specification still matches the approved outcome.

Run `unvibe intent --json` to locate missing links and compare the reported evidence with the intended behavior. Relink a renamed declaration explicitly and retain the decision ID. Confirm new or materially ambiguous choices with the user.

When a finite behavior model admits different answers to the same decision, run `unvibe challenge --request FILE --json` with a query linked to the decision. Present the common starting situation and commands, then show the two differing observations. Ask which outcomes should remain possible when the decision is open. If the user already approved a single outcome, report the contrary trace as a specification issue. If the user already allowed both outcomes, retain that approval and its rationale. After explicit approval of a newly clarified decision, update the canonical .uv rule and record the confirmed decision with its original ID and approval reference. A completed search with no pair is evidence about the stated scenario and depth. An open search still leaves the question open.

Use [decision examples](references/decisions.md). An elicitation assessment can identify omissions but cannot choose user-owned answers. Elicitation is sufficient for the affected scope when no material unresolved user-owned ambiguity blocks the intended contract.
