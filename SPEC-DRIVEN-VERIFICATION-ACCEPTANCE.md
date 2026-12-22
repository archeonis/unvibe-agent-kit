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

## Task 02 - One observation and case-generation pipeline (accepted)

### Baseline review (rejected)

Independent baseline review `2efa77ba-eded-4006-bad3-ab1fb0372b55` rejected candidate `0ddb9f5` with 11 findings, frozen as T02-F01 to T02-F11. The reviewer could read files but not run commands, so all test results at that candidate were supplied evidence for it.

### Repairs, mapped to the frozen findings (candidate `ecab17a`)

| Finding | Repair | Closure evidence |
| --- | --- | --- |
| T02-F01 model path replay and faults | `modelBased` reports a refutation only after rerunning the reported seed and path from fresh state (`replayed: true`); a replay that no longer violates is inconclusive. A throwing adapter and a non-point observation make the trace unavailable (inconclusive); the README states the difference from `examples` and `properties`, where a throwing observer is an execution fault. | `observation-closure.test.ts`: "traces use one point observer per command..." and "trace faults are inconclusive...". |
| T02-F02 model path did not share `PointObserver` | `traceObserver(observer)` and `modelBased(pointObserver)` derive the trace adapter from a point observer: each command is one observation of `[label, input]`. | The same test uses a two-label model; an observer that ignores the label is refuted (`triple` seen in the trace). |
| T02-F03 omitted cell | A CLI that is wrong in exactly one of the 8 cells is refuted at that cell (connector with the domain flag). A domain with a completeness contract (`cardinality = 8`) that is shrunk is inconclusive and runs no observation. Parameter-type-derived domains are unsupported and documented; a spec author can shrink an unconstrained domain, which is stated in the README. | "a defect in exactly one of the eight cells..." |
| T02-F04 bound after materialization | The enumeration cap is limited to 100000, the evaluator's own collection limit; a 10^6-element domain is rejected by the evaluator before any observation. No separate time budget exists beyond the evaluator's budgets and the per-run CLI timeout. | "an evaluator-bounded domain is rejected without running the observer". |
| T02-F05 executable subjects | Named and enumerated cases now classify a thrown exception as refuted, like short-form and sampled cases. One matrix test runs correct, wrong, throwing and async exports under short-form, named, enumerated and sampled modes, with bigint and `numbers: true`. | "an executable export is classified identically...". |
| T02-F06 staleness | Observer identity includes the text of its `observe` function and, for `cliObserver`, the text of the projection function; a manual `pipelineVersion` covers the helper modules. A test records state and shows `stale` after editing the domain element, domain name, `maxCases`, a regression, the observer version, settings, projection text, a tracked input or the subject. The manual bump is stated in the README. | "stored evidence goes stale...". |
| T02-F07 exhaustive basis | Tests show enumerated and sampled results remain `empirical` and leave `requireBasis: exhaustive` open; a domain on a parameterless claim is inconclusive. | "enumerated and sampled evidence stays empirical...". |
| T02-F08 unavailable and unadmitted cases | All cases are validated before the first observation (the observer is not called when element k is unadmitted); a missing subject file and a mismatched subject kind are inconclusive. | "an unavailable subject, a mismatched subject kind and an unadmitted element...". |
| T02-F09 weak second project | A second project with specifications in `specs/calc`, a domain declared in an imported module, a two-parameter list domain, a sampled refutation with replay and a model trace. | "a second project with specifications in another directory...". |
| T02-F10 type export | `PointObserver` is exported from the package root and from `/examples`; `ModelObserver` and `traceObserver` from `/model`. | The declaration-file test reads `dist/*.d.ts`. |
| T02-F11 overclaims and limits | This record is rewritten; the limits below state what is not covered. | This section. |

### Limits

- Enumerated domains are the declared scope, not the whole parameter type. A spec author who edits an unconstrained domain can shrink it.
- Stateful sessions inside one workspace are Task 03; trace observers here treat commands as independent.
- Keeping staleness correct depends on a manual `pipelineVersion` bump for helper-module changes and on declaring helper files of an observer as `inputs`.
- Model-trace faults are inconclusive, while observer faults in `examples` and `properties` are execution faults.
- Test results come from the author's runs unless an independent reviewer records re-running them.

### Closure review (approved)

Closure-only review `ab350236-7f5e-4bc9-8667-01b7d8b557da` closed T02-F01 to T02-F11 on candidate `ecab17a` and approved Task 02 without adding findings. The reviewer could not run commands. The author then ran the executable closures: `npm run build:libraries`, the four test files named in the closure request (`observation-closure`, `observation-pipeline`, `generated-verifiers`, `verifier-examples`) and `node scripts/check-verifier-boundary.mjs` all pass, and the full workspace suite passes (187 Language, 6 CLI, 163 Verification, 6 scenarios, no skips).

## Task 03 - Declarative shared CLI harness (accepted)

Candidate `0535d62`. Code: `packages/verification/src/cli-session.ts` and `cli-workspace.ts`; tests `cli-session.test.ts`, `cli-session-closure.test.ts`; evidence `evidence/cbd-cli-cases/`, `SPEC-DRIVEN-VERIFICATION-CLI-CASES.json` (7 CBD obligations accepted from bare bindings, 9 negative runs nonpassing, list mode launched nothing, provenance recorded).

### Baseline review (rejected)

Review 133e51b8 recorded T03-F01..F09 (tracked project inputs, workspace symlink containment, absent handling, limits and `link`/`copy`, session deadline and descendants, selector semantics, real-CLI negative gaps, record provenance, traversal tests).

### Closure reviews

- 98e9cb4e: F01–F03 and F05–F09 Closed; F04 Open (copied entries not counted toward the entry limit).
- a2809df1 (approved): F04 Closed at `0535d62`; no regression in the other IDs.

### Limits

- A temporary directory is not a sandbox; trusted subjects only.
- Process-group kill stops descendants that remain in the group; detached descendants are not stopped (documented). The test uses an `sh` background descendant because Node-spawned grandchildren are not reliably in the group in this sandbox.
- The second application evidence is synthetic; CBD is the only independent real CLI. Registered package names and the private flag are not observed by the CBD registration claim.
- Three Oxlint tests are env-gated (`UNVIBE_TEST_OXLINT`) and belong to Task 04.

## Task 04 - Shared lint execution and rule verification (candidate)

Candidate code commit `d56676f`. Adapter: `packages/verification/src/oxlint-policy.ts` (`lintScreen`, `lintObserver`, `lintInventory`), built on the shared Oxlint core in `bindings/oxlint.ts` (`oxlintVerifier` gained exact effective-option confirmation; `launcherOf` is shared with the derived verifier) and on `specification/named-point.ts` and `case-template.ts` (shared with the Task 02 domain and the Task 03 CLI session). Tests: `packages/verification/tests/check/oxlint-policy.test.ts` (independent `acme` plugin; run with `UNVIBE_TEST_OXLINT`). Evidence: `evidence/host-project-lint-cases/` (`lint-cases.uv`, `host-project-lint.refinement.ts`), `scripts/host-project-lint-cases-demo.mjs`, record `SPEC-DRIVEN-VERIFICATION-LINT-CASES.json`.

### Criteria and evidence

| Criterion | Evidence |
| --- | --- |
| An independently authored plugin and HostProject's plugin through the same adapter, with no project lint config, wrapper, fixture files or test runner | `oxlint-policy.test.ts` (acme plugin, rules `no-todo` and `max-params`); record: 6 HostProject obligations accepted from `host-project-lint.refinement.ts`, which holds data only |
| Unexpected diagnostic on a clean case, and a missed or wrong diagnostic, are refutations | tests "a missed diagnostic and an unexpected diagnostic..."; record N1 (rule never reports), N2 (clean Node built-in contract diagnosed), N3 (one mutator ignored), N9 (wrong expected line) |
| Editing a `.uv` policy value changes effective options without a TypeScript edit | test "a source screen takes its requirements and policy values from the specification"; record `policyEdit` (`internalPackages` `["@host-project/"]` to `["@host-project/","@other/"]`, 0 TypeScript edits, effective options confirmed by `--print-config`) |
| Unknown requirements, incomplete file coverage, inline overrides and tool faults are nonpassing | test "unknown requirements, incomplete coverage, ..."; record N4 (violation, refuted), N5 (override), N6 (unknown requirement), N7 (missing plugin), N8 (unavailable tool) |
| Existing coverage inventory: external/internal package policy, ambient declarations, layout rules, syntactic vs receiver-type mutation | `lint-cases.uv`: 17 declaration cases (Q13-Q17), 25 construct cases (Q18-Q23, Q20, Q22), 4 block cases (Q25-Q28), 54 enumerated mutation cases (Q24: 9 mutators x 2 spellings x 3 receivers, exhaustive in its scope instead of 20 samples), plus the receiver-type claim below |
| Install without the adapter's dependencies still works; the consuming project opts in | the adapter is a separate export, Oxlint is an executable path and not an import, the boundary check allows it only in `oxlint-policy.js`; the pack test imports the export |
| Closure (G-Q1) | `lintInventory` + `PluginInventory`: mapped identifiers equal the specified `lintRequirements` (including `ConformingConstructs` identifiers), no unmapped plugin rule (N10), no mapped rule missing (N11) |
| List mode launches nothing | test "listing verification state never launches the tool"; record `list` (all `not-run`, then `current`) |

### Open gaps and limits

- **G-Q4 stays open.** The syntactic plugin diagnoses `queue.push(1)` on a non-array receiver. `ReceiverTypedMutationLines` states the semantic requirement, is refuted and is recorded as a gap, not accepted. A receiver-type observation belongs to Task 05.
- **G-Q5 (diagnostic message and replacement text)** is not modeled in `.uv`; the adapter can observe messages (`report: "diagnostics"`) but no requirement states them. The baseline message assertions are therefore not replaced. Needs a user decision (Task 07).
- **G-Q6 (re-export chains for external contracts)** is not stated or tested.
- **G-Q3 (README consistency)** is a Task 07 decision.
- Property mode over lint cases is shown in `oxlint-policy.test.ts` with the independent plugin; the HostProject mutation space is enumerated instead.
- A clean screen is not proof that the plugin observes every construct. The plugin is trusted code; `lintInventory` imports it in the verifying process. The tool is pinned to Oxlint 1.98.0.
