# Specification-driven verification acceptance record

Records for [SPEC-DRIVEN-VERIFICATION-PLAN.md](SPEC-DRIVEN-VERIFICATION-PLAN.md). Review protocol: one comprehensive independent baseline per gate, one frozen finding list, closure-only follow-ups.

## Task 01 - Freeze the migration and executable coverage inventory (accepted)

### Baseline review (rejected)

Independent baseline review `cb9b2d7e-3c2c-4acf-bd9c-f2bd8920ccb2` rejected candidate `1bc97f6` with 11 findings, frozen as T01-F01 to T01-F11. The reviewer could read files but not run commands, so every HEAD-only claim was supplied evidence for it.

### Repairs, mapped to the frozen findings

| Finding | Repair | Closure evidence |
| --- | --- | --- |
| T01-F01 baseline not traceable | `scripts/host-project-inventory-check.mjs` and `SPEC-DRIVEN-VERIFICATION-INVENTORY.map.json` record the HEAD commit and 57 blob IDs, recompute the digest, extract every `test(` and `it(` name from HEAD, the worktree and the transient evidence, and fail on any unmapped test, stale map entry, undocumented row ID or changed count. Transient sources are kept in `evidence/host-project-transient-cbd-tests`. Rows W06 and W07 record the two fake-CLI tests. | `node scripts/host-project-inventory-check.mjs <worktree>` exits 0: 38 HEAD, 36 worktree, 13 transient tests, 0 unmapped. |
| T01-F02 omitted tests | Rows Q29, Q30, Q31 (tests), S01, S02 (fixtures and helpers); Q08 records the omitted `ConformingConstructs` claim (G-Q1). | Script reports 0 unmapped tests. |
| T01-F03 CI gate steps | Rows CI1-CI5 (validate, test, typecheck, test map, root verify). G-C3 corrected: at HEAD the gate did not typecheck cbd. | Inventory section "CI gate steps and package scripts". |
| T01-F04 wrong counts | All counts re-derived. Lint screen files are 22 (script-computed and checked against the lock). Q14 6 diagnostics, Q15 6 shapes at HEAD and 8 in the worktree, Q16 includes `Plain`, Q24 recorded as a seeded sample, Q18 states no non-array receiver is observed. | Script checks the 22 and the 21; the rest are stated in the rows. |
| T01-F05 TypeScript information level | Table "TypeScript information level of each observation" with AST, options or resolution, and checker columns, with source citations. Q15, Q16 and Q22 state what the plugin observes (local import specifiers) versus what the claim requires (G-Q6). | Inventory table. |
| T01-F06 same-child negative and P3 | P3 now mutates the assignability check and shows an accept/reject flip. P3d records the same-child blind spot: with the check removed the checker still rejects, only the diagnostic changes (G-C5). | `SPEC-DRIVEN-VERIFICATION-PROBES.json`, P3 and P3d. |
| T01-F07 probes did not verify the reason | Every probe decodes the expected and actual points and asserts the exact differing key, expected and actual; the diffs are recorded. | Probe record. |
| T01-F08 unsafe probe harness | Probes run on a temporary copy; the original worktree is never written; its digest is computed before and after and the script fails on a difference. The output is stored in the repository. | Record shows `worktreeDigestBefore` equals `worktreeDigestAfter` equals the inventory digest. |
| T01-F09 probe set gaps | P2b (a write during argument rejection), P3b (corrupted observer classification) and P3c (observer blind spot, accepted, recorded as G-O1) added. | Probe record. |
| T01-F10 unobserved implemented behavior | Table "Implemented behavior with no baseline observation", rows U01-U12 with owner tasks. | Inventory table. |
| T01-F11 `covered-interim` risk | Every `covered-interim` row states its basis (cli-observed, checker-derived, witness-only, native-alias, static). Basis breakdown of the 21 checks added. SC1-SC3 record spec changes (exit status exactly 1, FT-MUTATION re-bound, diagnostic text). | Inventory sections. |

Probe record SHA-256: `d3097932a32519a802c88d5228cd7d7dd669326549ed9104671dfb565da7a5cd`.

### Closure review (approved)

Closure-only review `11636b0f-e1f0-46cf-a89b-059fc47e9ac2` closed T01-F01 to T01-F11 on candidate `7ed7ccd` and approved Task 01 without adding findings. The reviewer could not run commands. The two executable closures were then run by the author: `node scripts/host-project-inventory-check.mjs <worktree>` exited 0 (38 HEAD, 36 worktree and 13 transient tests, 0 unmapped, digest `9f86c8f4...4553`), and the SHA-256 of `SPEC-DRIVEN-VERIFICATION-PROBES.json` equals `d3097932...a5cd`.

T01-F06 was closed by substitution: P3 now shows a real accept/reject flip and the same-child blind spot is an explicit open gap (G-C5, probe P3d) owned by Task 05. This satisfies the Task 01 criterion ("explicitly open gap") and avoids changing the frozen HostProject baseline. Extending the HostProject fixture is a Task 05 deliverable.

Limits: the red probes show that specific defects are detected, not that every defect is. P3c documents an observer defect that hides an implementation defect (G-O1). Coverage rows marked `covered-interim` are not acceptance of any replacement.

## Task 02 - One observation and case-generation pipeline (open)

Candidate `0ddb9f5` (code in `packages/verification/src/{observation,examples,model}.ts`, `src/property/{property,verifier}.ts`; tests `tests/check/observation-pipeline.test.ts`, updated `verifier-examples.test.ts`).

| Criterion | Evidence | Limits |
| --- | --- | --- |
| The same observer works for named, finite and sampled cases | One `cliObserver` instance serves `examples({cases:[...]})`, `examples({cases:{domain}})`, `properties({observe})` and `modelBased(observer)` (test 1 and the model test). `PointObserver` in `observation.ts` is the single interface. | Model-based sharing is through `ModelObserver.adapter(request)`, which calls a `PointObserver` per step; stateful sessions in one workspace are Task 03. |
| A spec-only change changes the selected cases and the expected results | Test 2 edits only the `.uv` source: widening the domain changes the cases run from 3 to 5; changing the point changes the refutation (expected 3, actual 2). | Domains are finite sets of points. |
| Four kinds x two flags are enumerated deterministically; an omitted case cannot pass | Test 3 reproduces the CBD `scaffoldCases` fragment (4 kinds x Bool via `collect set`). 8 cases run in structural-key order, identically on two runs. A cap below the domain size, an empty domain, a non-set, a missing declaration, an element outside the parameter domain and an arity mismatch are inconclusive; a domain case colliding with a regression name is invalid. | The test uses a copy of the CBD domain fragment in an independent project, not the HostProject files (Task 07 applies it there). |
| A sampled failure reports seed, path, input, expected and actual; replay uses fresh state and corroborates it | Test 5: shrunk input 50, expected 100, actual 101, seed, replay path, shrinks, `replayed: true`. Every observation asserts an empty before-tree; replay with `{seed, path}` reproduces the same input. | Replay corroborates by a second run from fresh observer state; it is not an OS sandbox. |
| Unsupported generation, unadmitted fixtures, empty selection, faults and unavailable observations cannot pass | Tests 4 and 6: `Quote` parameter (no generator), non-point observation, throwing observer (`execution-fault`), wrong subject kind, empty and over-limit domains, unadmitted element. | |
| Exhaustiveness only for a complete explicit scope | Enumerated runs have basis `empirical` and `coverage.kind = "enumerated-domain"`; no check reports `exhaustive`. | The enumerated domain is the declared scope, not the whole parameter type. |
| A two-project fixture shows no dependence on either layout | Test 7 runs named, enumerated and sampled cases in a second project with a different directory layout, spec module, argument grammar and arithmetic, using the same pipeline code. | |

Verification run at the candidate: workspace tests 187 Language, 6 CLI, 153 Verification, 6 scenario tests, no failures or skips; `node scripts/check-verifier-boundary.mjs` passes.

Reviewer decision: pending.
