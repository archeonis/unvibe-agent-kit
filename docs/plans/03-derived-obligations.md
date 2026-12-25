# P0 · Automatically derived verification obligations

Use linked semantic structures and explicit governing decisions to derive the applicable proof obligations. Place domain-specific derivation rules alongside the corresponding stdlib semantics and keep the kernel's planning interface domain-independent.

## Current dependencies

Plan 1 supplies stable decision IDs, canonical links and existing-evidence reporting. Plan 2 supplies a separate bounded challenge and replay path. A challenge result can motivate a new decision but it never discharges a derived obligation. Derivation will use opt-in, versioned project metadata to identify the exposed surface and its linked decision. Formal predicates, initializer domains, point contracts, scope populations and models remain authored in `.uv`.

Use the decision ID, stable surface ID, judgment key and stable authored slot for each repeated judgment as the candidate identity. Reject a surface whose canonical declaration is unrelated to the selected decision's links. Keep source identity, target selection, scope, verifier revision and effective metadata in current-evidence fingerprints. Report waived or inapplicable candidates without turning them into verified checks. Leave semantic approval of the user decision separate from derived model evidence.

A shared finite population contains the argument tuples or valuations inspected by a candidate. An optional evaluator carrier supplies points to scoped expressions inside `.uv`. Their types and completeness are independent. One validated witness suffices for existence or for refuting a universal. Absence and entailment need complete relevant coverage. Record a decisive witness even if a different visited case is indeterminate. An unsupported or budget-limited search stays open when no decisive witness is available.

## Tasks and acceptance criteria

| ID | Task | Acceptance criteria |
|---|---|---|
| O1 | Define candidate identities, applicability conditions, prerequisites, and disposition. Integrate with the obligation inventory. | A plan lists each candidate's source, judgment, evidence target, scope, and status. An explicit waiver records its justification and author. A helper declaration total in isolation produces no automatic required obligation by default. Names and source ordering do not change stable candidate IDs. Independence candidates for distinct authored premises have distinct IDs. An unrelated declaration paired with an otherwise valid decision ID is rejected. |
| O2 | Derive consistency and inhabitation from explicitly grouped premises and designated initializer domains. Derive non-vacuity and constructivity from exposed point contracts with an authored finite set of argument tuples. | Fixtures detect jointly inconsistent requirements that pass when checked separately, an empty argument domain, and an admitted argument with no valid result. A conjunction evaluates its premises on the same valuation. An admitted input whose result is definitively undefined refutes construction. An admitted input with a valid result passes its finite construction check. A multi-argument fixture uses a separate internal evaluator carrier. Without complete evidence, indeterminate evaluation and resource exhaustion remain open with distinct reasons. A vacuous implication fixture separately fails its non-emptiness obligation. For each rule family, include a positive candidate and an inapplicable control. |
| O3 | Derive reachability for named required state predicates on Behavior graphs. Derive preservation from a linked Behavior mapped refinement and its gluing relation, compatibility from explicit assumptions and guarantees in composition, and independence from explicitly grouped premises. | Fixtures expose an unreachable required state, a refinement that violates gluing, and components whose guarantees violate a peer assumption. Reuse the existing model projection and checking paths. For independence, check that the other premises are jointly satisfiable, then test whether their conjunction entails the selected candidate. Report equivalence only when both directions hold. Contradictory premises and unresolved entailment have separate dispositions. Liveness candidates identify their environment and fairness assumptions and are delegated to the compatible existing checker. For each rule family, test an applicable positive case, an inapplicable case, and an open case. |
| O4 | Join results to requirements and add scheduling and regression gates. | An unchanged run reuses current evidence. Editing a canonical `.uv` dependency reruns affected candidates, preserves current evidence outside that check's linked model and tracked inputs, and produces no duplicate candidate IDs. Each seeded defect in O2 and O3 is visible in the final intent report. An inapplicable or waived candidate shows its reason. Run against the baseline corpus and report added findings and duplicated work. |

## Task DAG

```mermaid
flowchart LR
  I1["I1 · Decision contract"] --> O1
  O1 --> O2
  O1 --> O3
  O2 --> O4
  O3 --> O4
  I2["I2 · Evidence linkage"] --> O4
  I4["I4 · Baseline corpus"] --> O4
```

The I-series tasks are defined in the [intent plan](01-intent-evidence.md).

## Exit gate

Detect all seeded P0 model defects with a named obligation and a checkable reason. Existence of an allowed result and the availability of a computational construction remain separate claims.
