# P2 · Lean backend and reference semantics

Pilot machine-checked proofs for a small, well-defined Unvibe fragment. Use the linked `.uv` specification as the source of each generated statement. Use Lean for independently checked proof artifacts and a precise reference for selected semantic rules.

## Tasks and acceptance criteria

| ID | Task | Acceptance criteria |
|---|---|---|
| L1 | Specify a reference fragment for points, membership, inclusion, truth, and refinement. Include the linked initial-state and step predicates, and finite-trace reachability for the minimal counter transition system. Embed Strong Kleene observations explicitly. | Document the mapping from each supported semantic construct and compare positive, negative, and undefined fixtures with the native evaluator. Dependent families, universes, and recursive descriptor extensions remain outside the pilot unless added with their own fixture and definition. |
| L2 | Generate a pinned Lean statement from a linked declaration. Version the verifier capability, unbounded claim scope, and proof artifact contract. | Regeneration is stable for the same declaration and semantics. Changing a normatively relevant condition makes the saved proof stale. Fingerprint the generated statement, proof artifact, Lean binary and version, imports, and approved axiom policy. Check proofs with those pinned inputs. Reject `sorryAx`, unapproved axioms, mismatched statements, and unsupported translations. A failed proof attempt stays open. |
| L3 | Check one induction proof beyond the finite pilot and one semantic correspondence result. | A checked invariant states that a model counter remains nonnegative for every finite trace, with arbitrary length and an unbounded integer state domain. The artifact includes the generated base and preservation conditions for the exact linked initial-state and step predicates. Also check a correspondence theorem for at least one translated membership or truth construct and test a change that invalidates the preservation lemma. |
| L4 | Pilot the backend through the existing capability API and assess adoption. | Reports distinguish proof checked, open, stale, and invalid evidence and include the fragment, imports, and assumptions. Tests keep an unbounded checked proof distinct from finite evidence. The comparison with earlier baselines records judgments newly covered, proof effort, and replay cost. Retain the existing verified behavior for obligations outside the pilot. |

## Task DAG

```mermaid
flowchart LR
  Z1["Z1 · Scope and definedness contract"] --> L1
  L1 --> L2
  L2 --> L3
  L3 --> L4
  Z4["Z4 · Solver comparison"] --> L4
  S5["S5 · SUT efficacy comparison"] --> L4
```

See the [solver](04-z3-and-alloy.md) and [implementation evidence](06-implementation-evidence.md) plans for external prerequisites. The P2 adoption gate follows the lower-cost solver and SUT evaluations.

## Exit gate

Recheck the generated theorem and its saved proof in a clean environment with pinned inputs. Report the exact modeled contract and proof assumptions. Connect runtime behavior to a separate implementation conformance result.
