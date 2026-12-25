# P2 · Lean backend and reference semantics

Pilot machine-checked proofs for a small, well-defined Unvibe fragment. Use the linked `.uv` specification as the source of each generated statement. Use Lean for independently checked proof artifacts and a precise reference for selected semantic rules.

## Baseline and integration

Keep existing finite graph and scalar routing and retain trusted solver
conclusions as a separate kind of evidence. Add an opt-in checked-proof
capability to the existing built-in plugin package. A project registers it
through the standard plugin setup, which supplies the pinned toolchain and
saved artifact. The capability uses the existing package and test inventory. The pilot routes an explicit unbounded symbolic invariant over an
exact integer state domain. The existing model-check capability receives
the linked declaration IDs and ASTs. No finite carrier, depth, terminal
predicate, fairness constraint, or ambient program behavior enters this
induction claim.

The executable reference covers integer points and partial truth, bounded
fixture comparisons for integer membership and inclusion, and the
strong-Kleene connectives. The statement generator translates only linked
linear integer arithmetic and total Boolean comparisons and connectives.
It rejects missing or unsupported bindings without broadening the admitted
domain. The generated theorem proves reachability safety by base and
preservation on arbitrary finite traces. The separate correspondence
theorem checks the reference membership interpretation on this fragment.

Use the official Lean 4.19.0 Linux x64 distribution with a locally pinned
installation, including the executable and imported runtime roots. Keep
that installation immutable throughout the check. The host system loader
and libraries are part of the trusted execution environment. The
artifact is a bounded proof recipe containing explicitly supported
tactics. The backend renders only recognized recipes into Lean and checks
the theorem and axiom dependencies in a fresh directory, with a fixed set
of imports and a bounded execution budget. Hash the recipe and pin the
linked model, theorem, toolchain, import set and axiom policy separately.
This restriction is part of the pilot and supports replay without opening
arbitrary Lean source as a project proof artifact. A changed artifact
binding is stale, malformed or forbidden proof material is invalid, and
a tactic that cannot close an otherwise valid goal leaves the check open.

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

Run the native checker against the pinned distribution explicitly in a clean
package consumer. Standard test runs cover translation, evidence routing
and fail-closed paths without requiring Lean on contributors’ machines.
Recheck the generated theorem and its saved proof in a clean environment with pinned inputs. Report the exact modeled contract and proof assumptions. Connect runtime behavior to a separate implementation conformance result.

## Reference fragment

| Unvibe observation | Reference interpretation |
|---|---|
| Integer point and missing point | `Option Int`, with mathematical integer arithmetic on defined operands |
| Equality of integer points | Lifted equality returns unknown whenever either point is missing |
| Truth | False, true and unknown are distinct values. Negation, conjunction and disjunction use Strong Kleene tables. Implication is negation followed by disjunction. Equivalence is implication in both directions. |
| Membership in a supported integer restriction | Apply the predicate to the exact integer. A missing point produces an unknown observation. |
| Inclusion differential fixtures | Check each member of a complete, authored finite carrier. Undefined source membership leaves inclusion unknown unless a definite counterexample exists. This supports differential checks for the reference. The induction pilot requires total predicates. |
| Refinement safety | An initial state is reachable at length zero. One linked next step extends a finite path. Base and preservation imply the invariant for all reachable states, with no bound on path length. |

The pilot admits an exact integer state alias and linked predicates over
it. General relational syntax, dependent families, universes, recursive
descriptors and implementation state are outside this fragment. This
safety theorem applies to admitted paths. The pilot also checks that the
fixture has an admitted initial state and at least one transition.

## Use and replay

Use the official Lean 4.19.0 Linux x64 archive with SHA-256
`6fe3ce97a58f44e2b3567d455b994eacec5bfe9ae7774f2a573444480ba813fe`.
The plugin also checks the executable and standard library fingerprints.
Register the built-in capability with a project-relative setup module.

```json
{
  "unvibe": {
    "plugins": [
      { "package": "@archeonis/unvibe-builtins", "setup": "proof.mjs" }
    ]
  }
}
```

Initially export `{ toolchain: "/absolute/path/to/lean-4.19.0-linux" }`
from `proof.mjs`. Select the safety refinement with
`unvibe verify --obligation Induction.CounterSafe --json`.
An open result contains `detail.result.proofDraft`. Its source is the
generated Lean statement, and its identity binds the exact linked model.
Save the identity and the chosen recipe inline in the same setup module.

```js
import { createHash } from "node:crypto";

const identity = /* paste proofDraft.identity */ {};
const recipe = {
  base: "omega",
  preservation: "omega",
  initial: "0",
  step: ["0", "1"],
};
const proof = createHash("sha256")
  .update(JSON.stringify([recipe.base, recipe.preservation, recipe.initial, recipe.step]))
  .digest("hex");
export default {
  toolchain: "/absolute/path/to/lean-4.19.0-linux",
  artifact: { identity, recipe, proof },
};
```

Run the verification command again to check the artifact natively. The
default run rechecks even when the proof is current. The `--changed` flag
can reuse stored evidence while the setup, model and pinned toolchain
match. A missing toolchain leaves the proof open. An identity mismatch
reports stale proof evidence. The checked result records the admitted base,
preservation and reachability claim by their linked declaration IDs,
along with actual axiom dependencies and the two anti-vacuity witnesses.

## Checked scope and comparison

The counter theorem uses `Init(s) = (s = 0)`,
`Advance(s, t) = (t = s + 1)` and `Nonnegative(s) = (s ≥ 0)`. It
covers every state reachable by a finite sequence of those transitions.
The reference membership lemma relates membership in the translated
restriction to that linked invariant. The lemma covers the reference membership interpretation of this precise statement.
Native differential fixtures compare 53 observations
across integer points, membership, inclusion and partial truth.

The finite checks elsewhere in the plan explore a supplied scope or
report a trusted solver conclusion. This pilot adds a checked inductive
invariant with two tactic selections and two exact witnesses. The native
scenario measures first check and replay separately. The concrete
`Induction.CounterRuntime` refinement protects the same counter behavior
with independent finite PBT and MBT observations. Its evidence is
empirical. The theorem covers the linked model, and the conformance checks
observe executions of the program.

One clean package consumer measured 26.7 seconds for the first native
check and 17.3 seconds for forced replay, including pinned toolchain
verification. The consumer also reproduced the stale and cache-reuse
cases and executed four observations in each of the independent PBT and
MBT runs. These are measurements from that consumer.
