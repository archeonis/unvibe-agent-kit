# Semantic validation: verification and open criteria

This record evaluates the [completion plan](SEMANTIC-VALIDATION-PLAN.md) against the implementation through `98aa99b`. It is not a blanket claim of complete conformance. The [baseline inventory](tests/fixtures/SEMANTIC-INVENTORY.md) remains available for comparison.

## Verified in this implementation

- All 30 minimum cases in `reference/semantics.md` §12 execute with their expected outcomes. The strict bundle audit and the test suite form all 346 declarations across 19 standard-library and example sources without diagnostics (baseline: 249 of 346).
- The selected examples exercise finite `CoreExample.Narrow` coverage, `CoreExample.IdentityRefinement` for selected Int and String codes, and the fictional `QualityExample.Acceptable` point contract. They do not establish measured runtime acceptance, validity at every admitted valuation, or an unbounded theorem.
- The clean consumer uses the installed CLI for formation-only JSON and explicit claim verification. The graph progress tests compare the finite-model checker with a separate closure matrix and validate returned paths and cycles. MBT trace observations and bounded implementation progress observations are separate evidence.
- Parser regeneration check, build, 146 workspace tests, `pack:check`, the clean-consumer `test:pack`, and `git diff --check` passed. No tests were skipped. Run `node scripts/audit-semantics.mjs --strict` after building the libraries to repeat the formation gate.

## Progress after the closure run

- `256c7d3` adds reviewed semantic selections to Check. Review and evaluation now drift together if the selected judgment, valuation, scope or provenance, evaluator revision, or tracked observer inputs change. A passing reviewed selection is reported separately from artifact conformance.
- `cb6a9a6` propagates statically known variant labels through exact concatenation and admitted record fields. It still rejects arbitrary runtime strings as ambiguous labels.
- `92f8e76` gates every name in the normative core registry against a successful expression and a rejected use, plus applicable partiality cases and independently generated map lookups.

## Criteria still open

| Plan task | Remaining work before claiming completion |
| --- | --- |
| 3, 4 | Contextual formation covers known shapes, but not every context that needs inference. Examples include inferring exact labels from general closed computations and dependent projections that cannot recover sufficient rank/shape information from the source. Add regressions for these and define when ambiguity is an invalid judgment. |
| 5 | The implemented recursion proof uses a common fixed parameter position. Unannotated recursive truth families are supported; unannotated recursive families returning other domains and recursion with changing type arguments remain unsupported. Resolve the accepted termination and result-inference fragment explicitly. |
| 6 | Identity covers lexical captures, linked transitive definitions, and the implemented recursive encodings. It does not yet have evidence for equivalence of every admissible finite recursive graph representation (e.g. redundant states versus minimal graphs), or a general normalization proof. Do not equate extensional coincidence with identity. |
| 7, 11 | The registry matrix gates every name. It does not yet exhaust every overload and semantic boundary, nor establish execution parity of all bundled contracts. |

An explicit carrier is a host attestation, not a proof that the supplied scope was adequate for a real artifact. A bounded adapter result and finite model analysis do not establish implementation liveness. The standard library and CLI use the same linked AST and evaluator; the finite model progress checker is an explicit graph analysis, not a second language parser or semantics mode.
