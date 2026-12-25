# P0 · Intent and evidence traceability

Make every confirmed user decision visible from its statement in the canonical specification through refinements, verification obligations, and current evidence. Build on the existing obligation inventory and `proof-obligations.lock`. Keep the normative rule in canonical `.uv`. The decision record holds provenance, approval, disposition, and a link to the rule or its owning specification location.

## Tasks and acceptance criteria

| ID | Task | Acceptance criteria |
|---|---|---|
| I1 | Define stable identities and a versioned decision contract. Record confirmed requirements, assumptions, delegated decisions, and open questions. Link to canonical specification declarations. | Round-trip fixtures preserve author-assigned decision IDs across rewording and file moves. A renamed declaration requires an explicit relink if its resolved identity changes. Duplicate IDs and dangling references produce deterministic diagnostics. A confirmed decision and an open question have distinct machine-readable states. The fixture references the rule in one place. |
| I2 | Join decisions to linked declarations, refinements, obligations, and verifier results. Use the existing freshness checks. | A fixture returns distinct diagnostics for an unlinked confirmed requirement, a linked declaration with no obligation, an open check, and stale evidence. Changing a rule or its dependency marks the affected evidence stale. An edit outside the check's linked model and tracked inputs preserves freshness. Another declaration in the same linked file can invalidate the model digest. A decision retired with a recorded user approval remains visible in the history. |
| I3 | Expose decision status through CLI text and JSON. Add skill guidance for eliciting decisions and reviewing whether the link expresses the intended rule. | Given the same project, CLI text and versioned JSON identify the same decision IDs, evidence bases, scopes, and missing links. A review exercise catches a live link to a rule with the opposite effect. An absent review is distinguishable from a completed semantic review. |
| I4 | Ship the first end-to-end permit example and establish the roadmap baseline. | Record that a negative review revokes a temporary permit. Removing the linked rule makes that confirmed decision visibly uncovered while the remaining suite passes. Freeze the under-specified and the corrected permit models as separate sources, with distinct identities. Pin the scenario, decision history, and independently adjudicated traces for both before deriving implementation tests. Give each baseline case a versioned ID and per-case budget. Cover under-specified requirements, numeric rules, delegated rights, and async behavior. Record cost and reproduction commands. Version the held-out corpus and restrict its acceptance details to the evaluator. |

## Task DAG

```mermaid
flowchart LR
  I1 --> I2
  I2 --> I3
  I3 --> I4
```

## Roadmap dependencies

Arrows point from prerequisites to consumers. Task-level cross-plan prerequisites are identified in the corresponding task DAGs.

```mermaid
flowchart LR
  I["Intent and evidence"] --> C["Alternative interpretations"]
  I --> O["Derived obligations"]
  O --> Z["Z3 and Alloy comparison"]
  I --> M["Mutation testing"]
  O --> M
  C --> M
  I --> S["Stronger SUT evidence"]
  Z --> L["Lean reference semantics"]
  S --> L
```

- [Alternative interpretations](02-specification-challenge.md)
- [Derived obligations](03-derived-obligations.md)
- [Z3 and Alloy comparison](04-z3-and-alloy.md)
- [Mutation testing](05-mutation-testing.md)
- [Stronger SUT evidence](06-implementation-evidence.md)
- [Lean reference semantics](07-lean-reference-semantics.md)

## Exit gate

Publish the fixture and baseline report. Divide wrong acceptances by all independently labeled negative cases and wrong rejections by all independently labeled positive cases. Report unresolved cases separately by timeout, execution fault, unsupported fragment, or other open reason. A decision link establishes traceability. Record semantic review and scoped verifier evidence independently.
