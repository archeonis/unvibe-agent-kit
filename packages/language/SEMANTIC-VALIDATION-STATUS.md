# Historical semantic validation: pre-refinement migration

This record covers the previous bundle and validation work. It is superseded by the [refinement migration acceptance record](../../REFINEMENT-ACCEPTANCE.md), which records the candidate 0.3 bundle, installed artifact verification, and current evidence boundaries.

This record evaluates the [completion plan](SEMANTIC-VALIDATION-PLAN.md) against the implementation. It distinguishes implemented, tested judgments from obligations that have not been independently established. The [baseline inventory](tests/fixtures/SEMANTIC-INVENTORY.md) remains available for comparison.

## Verified in this implementation

- All 30 minimum cases in `reference/semantics.md` §12 execute with their expected outcomes. The strict bundle audit and the test suite form all 346 declarations across 19 standard-library and example sources without diagnostics (baseline: 249 of 346).
- The selected examples exercise finite `CoreExample.Narrow` coverage, `CoreExample.IdentityRefinement` for selected Int and String codes, and the fictional `QualityExample.Acceptable` point contract. They do not establish measured runtime acceptance, validity at every admitted valuation, or an unbounded theorem.
- The clean consumer uses the installed CLI for formation-only JSON and explicit claim verification. The graph progress tests compare the finite-model checker with a separate closure matrix and validate returned paths and cycles. MBT trace observations and bounded implementation progress observations are separate evidence.
- Final verification through `340f872`: parser regeneration check, build, 178 workspace tests (101 language, 5 CLI, 66 Check, 6 scenarios), `pack:check`, the clean-consumer `test:pack`, and `git diff --check` passed. No tests were skipped. Run `node scripts/audit-semantics.mjs --strict` after building the libraries to repeat the formation gate.

## Progress after the closure run

- `256c7d3` adds reviewed semantic selections to Check. Review and evaluation now drift together if the selected judgment, valuation, scope or provenance, evaluator revision, or tracked observer inputs change. A passing reviewed selection is reported separately from artifact conformance.
- `cb6a9a6` propagates statically known variant labels through exact concatenation and admitted record fields. It still rejects arbitrary runtime strings as ambiguous labels.
- `92f8e76` gates every name in the normative core registry against a successful expression and a rejected use, plus applicable partiality cases and independently generated map lookups.

## Closure of the identified evaluator gaps

| Plan task | Behavior and verification boundary |
| --- | --- |
| 3, 4 | Contextual formation propagates exact field and variant information through bindings. `931ad8e` admits labels proven by bounded evaluation of closed pure expressions; formation rejects labels that require caller input or a verification carrier. `f1b5dab` retains the possible key sorts of heterogeneous maps, admitting known alternatives while rejecting a disjoint sort. An unknown structural/rank guarantee is not inferred from arbitrary predicates. |
| 5 | `322900d` checks recursive result shapes at a fixed point, including unannotated point and general descriptor results. Changing quoted arguments can cause reformation against a generic signature rather than retaining invalid specialization assumptions. Termination still needs a common decreasing structural parameter; neither shape inference nor execution establishes a decrease it cannot prove. |
| 6 | `ca1b6cc` and `2c310c0` canonicalize the reachable finite recursive constructor graph, including redundant states, unfoldings, and idempotent union/intersection nodes. Fast-check generates equivalent redundant graphs and inequivalent graphs with a changed label. This proves neither extensional descriptor equality nor completeness of all possible semantic equivalences. |
| 7, 11 | The registry matrix gates every name with positive and invalid formation cases and applicable partiality examples. Full universal execution parity of every bundled contract is not asserted; the strict bundle test is a formation gate, and executable evidence concerns named selections. |

An explicit carrier is a host attestation, not a proof that the supplied scope was adequate for a real artifact. A bounded adapter result and finite model analysis do not establish implementation liveness. The standard library and CLI use the same linked AST and evaluator; the finite model progress checker is an explicit graph analysis, not a second language parser or semantics mode.
