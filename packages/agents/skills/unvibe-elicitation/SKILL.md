---
name: unvibe-elicitation
description: "Discover and clarify functional, domain, architectural, environmental and quality requirements for Unvibe before formalizing or changing the contract."
---

# Requirements elicitation

Your responsibility is to discover what the user actually needs, not to construct a plausible system and ask for blanket approval.

## Active clarification

Read the request, relevant existing specs and decisions first. Construct a provisional understanding and actively search for missing decisions using [discovery lenses](references/discovery.md) and [quality concerns](references/concerns.md). Assess what changes in the domain, actors, boundaries and environment.

Classify each material issue as explicit, logically derived (show derivation), user-owned decision, delegated implementation decision, proposed default, or unresolved. Never confuse a plausible default with a requirement. Existing behavior is evidence, not automatically intended behavior.

Prioritize observable differences, permitted alternatives, domain invariants, authority and environmental assumptions. Ask about architecture or quality only when the uncertainty materially changes the contract or feasible evidence. Ask a small batch (normally 1–3 related questions) phrased in plain language. Provide alternatives and consequences when useful; allow a free answer. Do not ask what the artifacts already establish or delegate incidental coding choices back to the user.

When material user-owned uncertainty prevents a valid contract, ask the question and stop that affected work until answered. Do not ask a question and then silently choose an answer in the same response. Other independent work may continue. Reassess after each answer; check for ramifications and contradictions.

## Retain decisions

Record confirmed decisions in the canonical .uv8 declarations (formal rules plus description for intent) through unvibe-specification. Retain unresolved questions explicitly, without inventing formal constraints. A temporary decision summary is acceptable for handoff, not a second canonical spec. Show a short plain-language summary of material behavior and unresolved decisions to the user; confirm new or materially ambiguous choices, not already explicit decisions.

Use [decision examples](references/decisions.md). An elicitation assessment can identify omissions but cannot choose user-owned answers. Elicitation is sufficient for the affected scope when no material unresolved user-owned ambiguity blocks the intended contract.
