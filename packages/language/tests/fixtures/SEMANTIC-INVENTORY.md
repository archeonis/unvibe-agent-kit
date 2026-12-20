# Semantic acceptance inventory

Baseline implementation: `c6fc051`. This is a formation and fixture inventory, not verification evidence for artifacts or unselected claims.

- `semantic-acceptance.uv` and `../semantic-acceptance.test.ts`: all 30 cases in semantics §12, ordered as in the reference. Case 23 tracked a heterogeneous-union formation gap at baseline and now asserts the intended membership judgment. The test names and result discriminants identify the actual observed judgment.
- `bundled-formation-baseline.tsv`: all 346 declarations in the 19 shipped examples and library sources; run `node scripts/audit-semantics.mjs` for a current inventory, or add `--strict` for the completion gate. Do not equate the 249 formed declarations with successful executions or update the baseline to hide regressions.
- The five symbols listed in `reference/verification-selections.json` are checked for presence and reported without execution by the audit. §12/28–30 exercises model-level refinement and totality with an independent explicit carrier. Task 9 must execute the named core example claims and the illustrative quality case separately; the latter cannot establish measured runtime evidence. Annotated contracts that take parameters still need admitted valuations or independent proofs.

## Current checkpoint

After fixing contextual formation and structural recursion, `node scripts/audit-semantics.mjs --strict` reports **346/346** bundled declarations formed. `link.test.ts` now gates formation of the full bundle and independently exercises `Session.TreeOK` and `Role.Peers` over generated finite trees. Formation does not certify execution of all contracts or the selected verification claims.

## Blocked bundled declarations at baseline

Every blocked declaration maps to a plan task by its first diagnostic (see the TSV for exact owners and locations). Re-run the audit after each closure; first diagnostics can conceal later gaps. `invalid-model` here is an observed diagnostic, not yet a judgment that a normative bundled declaration is invalid.

| Diagnostic | Count | Owner / closure |
| --- | ---: | --- |
| Expected a finite collection point | 68 | Tasks 3 and 7: trace admitted shapes at the call site and validate collection use, including empty seeds and resolved names. All dependent bundled declarations must form without weakening shape checks. |
| El requires a statically known quoted descriptor shape or universe bound | 5 | Tasks 3 and 4: propagate admitted quote shape/rank through the dependency; confirm `QualityExample.Acceptable` can be evaluated under its selected fixture. |
| Recursive call does not descend into the first parameter | 12 | Task 5: recognize the standard library's decreasing structural arguments and cycle measures without accepting non-decreasing calls. |
| Recursive calls require explicitly annotated point families without type parameters | 12 | Task 5: form recursive descriptor, point and truth families where the normative requirements hold; validate the session declarations against finite independent cases. |

## Rule and registry coverage map

| Semantics | Governing cases or existing tests | Remaining owner |
| --- | --- | --- |
| §2.1, §3: points, domains, formation and judgment separation | §12/1–2, 6–11, 13, 18–21; `semantics.test.ts` validates dependent parameter admission and exact outputs | Tasks 2, 3, 7 and 9 |
| §2.2: ordered universe classifiers and dependencies (`Uᵢ`, `Quote`, `El`) | §12/3–5, 21; `semantics.test.ts` covers higher-universe and machine specialization examples | Tasks 3 and 4 |
| §2.3: structural identity (`Union`, `Intersect`, `Difference`, `Restricted`, recursive identities and keys) | §12/14, 19, 22–23; `semantics.test.ts` covers alpha-renaming and closures. General linked-call normalization and heterogeneous `Union` are gaps; add direct `Difference` membership and normalization cases | Tasks 3, 6 and 7 |
| §4.1–2: primitive descriptors (`Never`, `Unit`, `Null`, `Bool`, `Int`, `String`), `List`, `Set`, `Map`, product, sum, `Variant` and `TagIs` | §12/1, 10, 18–25; `semantics.test.ts` covers flat and nested collections, maps, `match`, exact records, and sum tags | Tasks 3, 4 and 7; contextual bare sum tags are not covered by explicit `Variant` |
| §4.3: recursive descriptor and computation graphs | §12/27; `semantics.test.ts` covers guarded named graphs and mutually recursive annotated point families | Tasks 5 and 6; existing fixtures are not a complete analysis of all groups |
| §5: truth algebra, partiality and finite binders (`defined`, `DefinedTruth`, `Members`) | §12/12–17, 24–26; `semantics.test.ts` covers explicit-carrier enumeration | Tasks 2, 7 and 8 |
| §6: collection computations, `cardinality`, `keys`, `entries`, `codeUnits`, `fromCodeUnits`, `fold`, `repeat` | `semantics.test.ts` and §12/15, 25 exercise independent generated models and partial indexing | Tasks 3 and 7; close the inventory with operation-specific positive, invalid and partiality cases |
| §7–8: scoped refinement, host profiles, and evidence | §12/24–26, 28–30 and `evals/scenarios.test.mjs` | Tasks 8–10; named selections are not executed by the formation audit |
| §9–10: module authority, surface grammar and registry | `parse.test.ts`, `resolve.test.ts`, `link.test.ts`, `ast.test.ts`; this table accounts for all registry names including the universe family | Tasks 2, 3, 7 and 9; gate registry and clean-install conformance in task 11 |
| §11–13: migration, minimum acceptance and closure | The §12 matrix above; current implementation supports only the subset documented in `SEMANTICS.md` | Task 11. The historical migration does not add another executable language version. |
