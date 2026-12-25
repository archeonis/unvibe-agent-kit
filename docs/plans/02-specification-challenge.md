# P0 · Alternative interpretations of a specification

Extend the manual challenge path, which already compares an explicitly supplied alternate, with a bounded search for two behaviors allowed by the same specification. An elicitation skill proposes a meaningful observable distinction. The user decides whether the distinction is intended.

## Tasks and acceptance criteria

| ID | Task | Acceptance criteria |
|---|---|---|
| C1 | Define a versioned challenge query with a linked decision, observable discriminator, scope, and budget. | Linked decision and discriminator IDs resolve in the permit fixture. A missing observable, an unsupported fragment, and an exhausted budget yield distinct diagnostics. Existing manually supplied alternates retain their tested behavior. |
| C2 | Implement paired witness search for explicitly finite projected behavior graphs and independently validate both witnesses. | The frozen under-specified permit model yields two model-admitted traces from a shared initial state, with the same environment assumptions, fairness, depth, and controlled stimulus prefix. The selected interpretation distinguishes the outcomes. One ends with successful use after negative review and the other with rejected use. The validator rechecks both saved traces against the same immutable query and rejects forged transitions, inconsistent scenario constraints, and pairs with identical discriminator results. The report distinguishes completion of the finite search from an incomplete search. |
| C3 | Present the traces and record an explicit user decision in the intent contract. Keep intentionally permitted nondeterminism representable. | A CLI transcript or skill exercise shows both short traces and the differentiating observation. A recorded approval can require revocation or retain both branches with a reason. The challenge itself leaves the decision pending. |
| C4 | Replay the challenge after clarification and measure its effect. | After the user requires revocation, the corrected source refuses the old success trace. Preserve the under-specified source and both versioned witness sets. The rejected-use trace remains admitted. A bounded search without a pair reports its exact scope, while timeout remains a separate open result. In the baseline corpus, record the ambiguities found, false prompts on deliberate alternatives, and search cost. |

## Task DAG

```mermaid
flowchart LR
  I1["I1 · Decision contract"] --> C1
  I4["I4 · Frozen permit fixture"] --> C1
  C1 --> C2
  C2 --> C3
  I3["I3 · Intent reporting"] --> C3
  C3 --> C4
```

The prerequisites I1, I3, and I4 are defined in the [intent plan](01-intent-evidence.md).

## Exit gate

A recorded user clarification changes a verifier-checkable behavior. A completed search with no pair speaks only to the chosen discriminator and searched scope.
