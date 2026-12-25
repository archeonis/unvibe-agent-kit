# P0 · Alternative interpretations of a specification

Extend the manual challenge path, which already compares an explicitly supplied alternate, with a bounded search for two behaviors allowed by the same specification. An elicitation skill proposes a meaningful observable distinction. The user decides whether the distinction is intended.

## Current dependencies

Plan 1 provides the version 1 `intent.json` register, `unvibe intent`, and two frozen permit graphs under `examples/permit-intent/`. Use the same decision ID in a pending record next to the under-specified graph and the approved record next to the corrected graph. Leave the existing manual challenge API available.

The first query describes a fixed word of typed commands and identifies one command's observable result as the discriminator. Paths share a raw declared initial state and the controlled word. Require the same observable history before the discriminating result. Count all traversed graph edges towards depth, including silent transitions, and identify the finite prefix environment in the request. Fairness assumptions that require reasoning beyond finite prefixes produce an explicit unsupported outcome.

Save portable model states and transition identities so the kernel can validate both traces against the pinned query and source digest. Rechecking an individual trace against a changed model is a separate operation with a new model identity. The elicitation workflow records user approval through the existing intent contract. Neither query execution nor replay changes that record.

## Tasks and acceptance criteria

| ID | Task | Acceptance criteria |
|---|---|---|
| C1 | Define a versioned challenge query with a linked decision, observable discriminator, scope, and budget. | Resolve the explicit decision ID and visible graph declaration using the plan 1 register and verify that the discriminator selects an actual command in the controlled word. Reject a query against an otherwise visible graph when the selected decision has no canonical link to it. Missing or unregistered observables, unsupported model or fairness semantics, and exhausted budgets yield distinct diagnostics. Existing manually supplied alternates retain their tested behavior. |
| C2 | Implement paired witness search for explicitly finite projected behavior graphs and independently validate both witnesses. | The frozen under-specified permit model yields two model-admitted traces from a shared declared initial state, with the same environment assumptions, fairness, depth, and controlled stimulus prefix. One ends with successful use after negative review and the other with rejected use. The validator rechecks both saved traces against the same immutable query and rejects forged transitions, mismatched visible or passive history before the discriminator, and identical discriminator results. A silent edge counts at the depth boundary. A tiny budget leaves a known pair search open. A complete search without a pair reports its searched scope. |
| C3 | Present the traces and record an explicit user decision in the intent contract. Keep intentionally permitted nondeterminism representable. | The CLI displays both short traces and the differentiating observation. An elicitation exercise shows a confirmed revocation decision and a confirmed decision retaining both outcomes with rationale. Challenge and replay preserve the decision register bytes. |
| C4 | Replay the challenge after clarification and measure its effect. | The old pair becomes stale for pinned replay on the corrected source. A separate comparison checks portable states and ordered events and rejects the old success trace while admitting the rejected-use trace. Preserve the under-specified source and both versioned witness sets. An undecodable trace or unsupported recheck stays distinct from semantic rejection, and timeout remains open. Count approved deliberate alternatives separately from ambiguities needing clarification and report search cost. |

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
