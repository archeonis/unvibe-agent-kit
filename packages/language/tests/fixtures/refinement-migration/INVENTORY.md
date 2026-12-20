# Candidate 0.3 migration inventory

Inputs: repository `23ea1dc`; candidate bundle `Unvibe_v8_Refinement_Specification`, revision `8-candidate-0.3` (2026-12-20), specifically grammar, semantics §§3, 7–12, standard library and examples, TypeScript API sketch, and host selection example. Preserve `../bundled-formation-baseline.tsv` as historical evidence only. `bundle.json` is the independently read candidate inventory expressed with repository `.uv` paths (15 sources, 240 declarations, 10 library modules and 165 library exports). `constructive-baseline.json` was produced with the old parser over all 29 tracked `.uv` files and lists all 112 explicit constructive annotations, including those in modules that will be removed. Convert every old annotation still present in task 02 before removing sources in task 04.

The [delta ledger](deltas.json) pins the supplied bundle's checksum manifest and records exact old → new symbol and field mappings, added exports and examples, and removed files. Each row has a unique executable case and a task owner. [The delta tests](../../migration-deltas.test.ts) check export and declaration names and both the declared and exact field sets. Field renames are also checked in the corresponding HandshakeExample record constructors.

## Required host selections and decisions

- Evaluate `CoreExample.Narrow` on the explicit finite carrier `{1,2,11,(1,1),(2,2),(11,11)}` using the example's `concrete`/`abstract` record representation for the pairs; expect verified. No carrier is incomplete. Evaluate `CoreExample.IdentityRefinement` for the supplied Int and String quote catalog, with the corresponding point and diagonal-record candidates; expect verified for each selected valuation only.
- `CoreExample.PositiveWithinInt` requires selected inclusion evidence for a finite integer carrier (and incomplete without a carrier). `CodeRefinementExample.Step` is selected for inclusion with a carrier containing both an admitted withdrawal and an otherwise shape-correct wrong result. The observation record's exact result is checked separately by `FixtureClaim`; this fixture must never be reported as a live observation. Check both the correct and an incorrect observation, including outside scope.
- Require generated finite `ActualIncluded`/`Witnesses`/`CoversActual`, Operation and Behavior coverage fixtures, and preserve the existing Session/Role and model-progress tests. Require real synchronous and asynchronous withdrawal exports, pin mismatch, target throw, timeout, sample counterexamples, and an independently supported complete finite case. No general proof of all library parameter valuations is required.
- Scope of execution: trusted local Node.js build snapshots and trusted registered adapters. Reject untrusted execution explicitly. Do not claim a sandbox. Proof and qualitative provider contracts fail closed; no external proof engine or qualitative backend is required. No project-specific copies of Source, Architecture or Quality are needed for the selected claims; remove those libraries and component/quality examples from the distribution. Historical documentation is not a runtime dependency.

## Delta ownership and acceptance IDs

| Delta | Owner | Required fixture or gate ID |
| --- | --- | --- |
| Canonical extension/ANTLR grammar, AST result discriminants/spans, reserved `point`, tracked and inline fixtures | 02 | `annotation-syntax`, `constructive-migration`, `extension-rejection` |
| Inclusion, point contracts, scopes, actual singletons and accepted conditional prerequisites; recursive annotations are not execution guards | 03 | `annotation-judgments`, `prerequisite-drift`, `point-only-tools` |
| New coverage families, retained stronger Operation/Behavior obligations, Role/Composition assignment names/fields, qualified collisions, dropped modules | 04 | `candidate-bundle`, `actual-witnesses`, `operation-coverage`, `behavior-coverage`, and all IDs in `deltas.json` |
| Contextual tags, expected shapes and empty collections, dependent projections, heterogeneous keys, rank diagnostics | 05 | `contextual-constraints`, `rank-boundaries`, `scope-independent-formation` |
| Multi-position structural decrease, result shape/specialization, guarded recursive graph identity and budget failures | 06 | `size-change`, `recursion/dense-matrix-oracle`, `recursive-identity`, `recursion-budgets` |
| Canonical model/resolver, immutable graph digest, source spans/lexical identities and unresolved obligations | 07 | `resolver-parity`, `snapshot-immutability`, `formation-only-load` |
| Point codec and quote handles, canonical key/label/admission, scope and catalog identity | 08 | `point-roundtrip`, `point-invalid`, `scope-identity` |
| Model/artifact endpoints, roles of generic and project-specific claims, slot identities and no execution at registration | 09 | `registration`, `claim-correspondence`, `slot-admission` |
| Trusted source/build/export resolution, adapter receipts, real call lifecycle and trust boundary | 10 | `node-acquisition`, `pinned-build-drift`, `acquisition-failures` |
| Model/sample/complete finite policies, attempts/outcomes integrity, evidence strength and fail-closed providers | 11 | `withdrawal-live`, `complete-coverage`, `provider-unavailable` |
| Explicit extensional equivalence, registry overloads and error/partiality boundaries, selected bundled claims | 12 | `scoped-equivalence`, `registry-boundaries`, `bundle-selections` |
| Review/evidence schema, subject/spec/verifier/scope/observer drift and mid-run changes | 13 | `refinement-evidence-drift`, `stale-evidence`, `mid-run-drift` |
| Package rename, CLI, public TS types, scaffolds, skills, workspace and publication manifests | 14 | `clean-verification-consumer`, `removed-package-name`, `cli-library-parity` |
| Parser regeneration, build, strict inventory, tests, pack checks and no skipped required cases | 15 | `distribution-audit`, `required-check-inventory` |
| Reproducible closure table and superseded status documentation | 16 | `closure-record` |

Candidate review scripts are independent finite checks, not a working parser/TS library. A scratch migration found unqualified collisions (such as `Behavior.Integrity` with wildcard imports) and four formation failures attributable to two inclusion annotations. Qualify affected local references in task 04; retain the ambiguity diagnostic itself.
