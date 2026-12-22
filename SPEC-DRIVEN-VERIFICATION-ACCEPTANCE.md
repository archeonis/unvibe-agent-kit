# Specification-driven verification acceptance record

> The `host-project-*.mjs` tools named below (inventory check, probes, demonstrations, support) were used only while this work was carried out. They are not part of this repository, its history or any remote.


Records for [SPEC-DRIVEN-VERIFICATION-PLAN.md](SPEC-DRIVEN-VERIFICATION-PLAN.md). Review protocol: one comprehensive independent baseline per gate, one frozen finding list, closure-only follow-ups.

## Task 01 - Freeze the migration and executable coverage inventory (accepted)

### Baseline review (rejected)

Independent baseline review `cb9b2d7e-3c2c-4acf-bd9c-f2bd8920ccb2` rejected candidate `1bc97f6` with 11 findings, frozen as T01-F01 to T01-F11. The reviewer could read files but not run commands, so every HEAD-only claim was supplied evidence for it.

### Repairs, mapped to the frozen findings

| Finding | Repair | Closure evidence |
| --- | --- | --- |
| T01-F01 baseline not traceable | `host-project-inventory-check.mjs` and `SPEC-DRIVEN-VERIFICATION-INVENTORY.map.json` record the HEAD commit and 57 blob IDs, recompute the digest, extract every `test(` and `it(` name from HEAD, the worktree and the transient evidence, and fail on any unmapped test, stale map entry, undocumented row ID or changed count. Transient sources are kept in `evidence/host-project-transient-cbd-tests`. Rows W06 and W07 record the two fake-CLI tests. | `node host-project-inventory-check.mjs <worktree>` exits 0: 38 HEAD, 36 worktree, 13 transient tests, 0 unmapped. |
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

Closure-only review `11636b0f-e1f0-46cf-a89b-059fc47e9ac2` closed T01-F01 to T01-F11 on candidate `7ed7ccd` and approved Task 01 without adding findings. The reviewer could not run commands. The two executable closures were then run by the author: `node host-project-inventory-check.mjs <worktree>` exited 0 (38 HEAD, 36 worktree and 13 transient tests, 0 unmapped, digest `9f86c8f4...4553`), and the SHA-256 of `SPEC-DRIVEN-VERIFICATION-PROBES.json` equals `d3097932...a5cd`.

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

## Task 04 - Shared lint execution and rule verification (accepted)

Adapter: `packages/verification/src/oxlint-policy.ts` (`lintScreen`, `lintObserver`, `lintInventory`) on the shared Oxlint core `bindings/oxlint.ts`, `specification/named-point.ts` and `case-template.ts`. Tests: `packages/verification/tests/check/oxlint-policy.test.ts` (independent `acme` plugin; defaults to the repository's Oxlint 1.98.0 and no longer skips). Evidence: `evidence/host-project-lint-cases/`, `host-project-lint-cases-demo.mjs`, record `SPEC-DRIVEN-VERIFICATION-LINT-CASES.json`.

### Baseline review (rejected)

Review 1ceaf73b recorded T04-F01..F11. Repairs, mapped to the frozen findings:

| ID | Repair | Closing evidence |
| --- | --- | --- |
| F01 | `lintInventory({ caseSets })` observes `cleanCovered` and `violatingCovered`; `PluginInventory` expects every selected requirement in both | test "T04-F01"; record N12 (all violating `FT-TRY` cases removed: refuted) |
| F02 | Identity holds only the launcher mode and digest and a package digest, with no executable or project path | test "T04-F02/F03": copied tree stays `current`; record asserts no `/` in the tool identity |
| F03 | Package digest covers the package of the launcher and the sibling `@oxlint` scope; a run recomputes it and refuses a changed tool | same test: implementation behind a stub changes the identity; a tool changed after load never passes |
| F04 | Decision: the plugin's guidance messages are part of its contract and are modeled in `.uv` (`messageCases`, `MessageLines`, 18 cases); messages of built-in rules (`no-var`, `consistent-type-assertions`) are tool text and are not asserted. `report: "diagnostics"` is executed | record: `messages` accepted; N13 (changed message) refuted |
| F05 | Named case `reexportCases` states the open question; it is refuted and recorded as gap G-Q6 | record `gaps` |
| F06 | Tests for a missing rule, a throwing plugin, a missing and an empty subject, exit 1 with stderr, malformed output, timeout (new `timeoutMs`) and a decoy project configuration | test "T04-F06" |
| F07 | Plugin paths with glob or control characters are rejected; spaces, `#` and Unicode work and are tracked | tests "T04-F06" and "T04-F07" |
| F08 | Tests for a transitive plugin file, a `$point` policy edit on a stored screen and a different tool | test "T04-F08" |
| F09 | Clean declaration cases run every rule of the group over the full baseline sources (`cleanDeclarationCases`, `cleanContractCases` by `collect`) | record: `declarations` 20 and `constructs` 26 enumerated cases, both accepted |
| F10 | The record lists the screened files (22: src 11, tools 1, adapters 9, refinements 1) and the tool and plugin identities | record `screen` |
| F11 | The test defaults to the repository's Oxlint | `oxlint-policy.test.ts` |

### Limits and open items

- **G-Q4** (receiver-type mutation) stays a refuted, recorded gap for Task 05. **G-Q6** is a refuted, recorded gap pending a decision on re-export chains. **G-Q3** is a Task 07 decision.
- A clean screen is not proof that the plugin observes every construct. The plugin is trusted code; `lintInventory` imports it in the verifying process. Oxlint is pinned to 1.98.0.
- Messages of built-in Oxlint rules are not asserted. `identifyVerifier` hashes the verifier text, descriptor and settings, so a change in the adapter's helpers needs a `version` bump.

### Closure review (approved)

Review 14aa7b93 closed T04-F01..F11 at `00f24c3` (code `0039bb8`). It noted, without reopening: N13 (message refutation) is shown on the HostProject plugin only; no test uses a quote or `%` in a plugin path; the tool-change test compares settings rather than reloading a stored result. The author's decisions on F04 (plugin messages are contract) and F05 (G-Q6 recorded as a refuted gap) stand until the user decides otherwise. G-Q4 goes to Task 05, G-Q3 to Task 07.

## Task 05 - Shared TypeScript and architecture observations (accepted)

Adapter: `packages/verification/src/typescript.ts` (`typescriptFacts`: statements, exports, forwards, imports, program files, diagnostics, calls of a tracked export, calls of a named method with the receiver's type; `callSession`: calls in a child process with a deadline, stub arguments, result reporting), `typescript-call-runner.ts`, `specification/named-point.ts` and `case-template.ts`. `ArchUnitTS` stays the edge observer (`archunit.ts`, unchanged). Tests: `packages/verification/tests/check/typescript.test.ts` (14 tests, an independent `acme` project with its own vocabulary: `wire`, `slot`, `give`; unsupported and incomplete cases; identity). Evidence: `evidence/cbd-ts-cases/`, `evidence/cbd-cli-cases/` (`rawBoundary`), `evidence/host-project-lint-cases/` (`receiverFacts`), record `SPEC-DRIVEN-VERIFICATION-TS-CASES.json` (canonical `unvibe verify` over the three bindings, 38 obligations accepted and two refuted gaps).

### How the oracle stays independent of the checker

Every fixture is built in `.uv` from a small description. Each description feeds a **verdict** claim, whose expected `{outcome, classes}` is a predicate over the described attributes (`attachmentClass`, `unitClass`, `bindingClass`, `layerAllows`, `selectClass`) and whose observation is what the implementation under verification did (`callSession`), and, where a compiler can observe the fixture, a **facts** claim, whose expected value follows from the description and whose observation is what the compiler reports. No expected value is read from the checker, and the checker's output is never an accepted label.

### Criteria and evidence

| Criterion | Evidence |
| --- | --- |
| Representative positive and each recorded negative class distinguished with concrete observations | `cbd-ts` obligations: attachment (8 cases), unit (10), binding (7), edge (4 fixed, 16 layer pairs, 3 library), nested targets (3), domain (3, also checked as one unit), selection (6), selected pairs (2), composite scopes (3 each for unit and project scope), `attach` result and delivery. Each verdict claim names the class that the checker reported, as a set |
| Negative classes | the claims are the negative controls: a checker that stops rejecting a class, or that rejects another one, is refuted at the case of that class, because the expected class set comes from `.uv`. No hand-built mutants are kept (user decision) |
| Each supported claim has an explicit unsupported or incomplete case | `typescript.test.ts`: file not in the program, files argument not a map, absent module directory, absent tracked export module, compiler without an API, absent compiler, limits, unreadable arguments, invalid protocols, a reference to the tracked export other than a direct call, a computed member name; call session: missing export or method, a hang, an exit, a malformed pattern |
| A second TypeScript project shows that the observation code has no CBD semantics | the `acme` tests use `wire`, `slot`, `give` and `@acme/wire`, for every query and every argument form; `typescript.ts` names no architecture term |
| No precomputed accepted label replaces an observation | accepted only when the call returned; classes come from patterns matched against what was thrown |

### Baseline review (rejected)

Independent baseline review `cb9b2d7e-3c2c-4acf-bd9c-f2bd8920ccb2` rejected candidate `1bc97f6` with 11 findings, frozen as T01-F01 to T01-F11. The reviewer could read files but not run commands, so every HEAD-only claim was supplied evidence for it.

### Repairs, mapped to the frozen findings

| Finding | Repair | Closure evidence |
| --- | --- | --- |
| T01-F01 baseline not traceable | `host-project-inventory-check.mjs` and `SPEC-DRIVEN-VERIFICATION-INVENTORY.map.json` record the HEAD commit and 57 blob IDs, recompute the digest, extract every `test(` and `it(` name from HEAD, the worktree and the transient evidence, and fail on any unmapped test, stale map entry, undocumented row ID or changed count. Transient sources are kept in `evidence/host-project-transient-cbd-tests`. Rows W06 and W07 record the two fake-CLI tests. | `node host-project-inventory-check.mjs <worktree>` exits 0: 38 HEAD, 36 worktree, 13 transient tests, 0 unmapped. |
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

Closure-only review `11636b0f-e1f0-46cf-a89b-059fc47e9ac2` closed T01-F01 to T01-F11 on candidate `7ed7ccd` and approved Task 01 without adding findings. The reviewer could not run commands. The two executable closures were then run by the author: `node host-project-inventory-check.mjs <worktree>` exited 0 (38 HEAD, 36 worktree and 13 transient tests, 0 unmapped, digest `9f86c8f4...4553`), and the SHA-256 of `SPEC-DRIVEN-VERIFICATION-PROBES.json` equals `d3097932...a5cd`.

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

## Task 04 - Shared lint execution and rule verification (accepted)

Adapter: `packages/verification/src/oxlint-policy.ts` (`lintScreen`, `lintObserver`, `lintInventory`) on the shared Oxlint core `bindings/oxlint.ts`, `specification/named-point.ts` and `case-template.ts`. Tests: `packages/verification/tests/check/oxlint-policy.test.ts` (independent `acme` plugin; defaults to the repository's Oxlint 1.98.0 and no longer skips). Evidence: `evidence/host-project-lint-cases/`, `host-project-lint-cases-demo.mjs`, record `SPEC-DRIVEN-VERIFICATION-LINT-CASES.json`.

### Baseline review (rejected)

Review 1ceaf73b recorded T04-F01..F11. Repairs, mapped to the frozen findings:

| ID | Repair | Closing evidence |
| --- | --- | --- |
| F01 | `lintInventory({ caseSets })` observes `cleanCovered` and `violatingCovered`; `PluginInventory` expects every selected requirement in both | test "T04-F01"; record N12 (all violating `FT-TRY` cases removed: refuted) |
| F02 | Identity holds only the launcher mode and digest and a package digest, with no executable or project path | test "T04-F02/F03": copied tree stays `current`; record asserts no `/` in the tool identity |
| F03 | Package digest covers the package of the launcher and the sibling `@oxlint` scope; a run recomputes it and refuses a changed tool | same test: implementation behind a stub changes the identity; a tool changed after load never passes |
| F04 | Decision: the plugin's guidance messages are part of its contract and are modeled in `.uv` (`messageCases`, `MessageLines`, 18 cases); messages of built-in rules (`no-var`, `consistent-type-assertions`) are tool text and are not asserted. `report: "diagnostics"` is executed | record: `messages` accepted; N13 (changed message) refuted |
| F05 | Named case `reexportCases` states the open question; it is refuted and recorded as gap G-Q6 | record `gaps` |
| F06 | Tests for a missing rule, a throwing plugin, a missing and an empty subject, exit 1 with stderr, malformed output, timeout (new `timeoutMs`) and a decoy project configuration | test "T04-F06" |
| F07 | Plugin paths with glob or control characters are rejected; spaces, `#` and Unicode work and are tracked | tests "T04-F06" and "T04-F07" |
| F08 | Tests for a transitive plugin file, a `$point` policy edit on a stored screen and a different tool | test "T04-F08" |
| F09 | Clean declaration cases run every rule of the group over the full baseline sources (`cleanDeclarationCases`, `cleanContractCases` by `collect`) | record: `declarations` 20 and `constructs` 26 enumerated cases, both accepted |
| F10 | The record lists the screened files (22: src 11, tools 1, adapters 9, refinements 1) and the tool and plugin identities | record `screen` |
| F11 | The test defaults to the repository's Oxlint | `oxlint-policy.test.ts` |

### Limits and open items

- **G-Q4** (receiver-type mutation) stays a refuted, recorded gap for Task 05. **G-Q6** is a refuted, recorded gap pending a decision on re-export chains. **G-Q3** is a Task 07 decision.
- A clean screen is not proof that the plugin observes every construct. The plugin is trusted code; `lintInventory` imports it in the verifying process. Oxlint is pinned to 1.98.0.
- Messages of built-in Oxlint rules are not asserted. `identifyVerifier` hashes the verifier text, descriptor and settings, so a change in the adapter's helpers needs a `version` bump.

### Closure review (approved)

Review 14aa7b93 closed T04-F01..F11 at `00f24c3` (code `0039bb8`). It noted, without reopening: N13 (message refutation) is shown on the HostProject plugin only; no test uses a quote or `%` in a plugin path; the tool-change test compares settings rather than reloading a stored result. The author's decisions on F04 (plugin messages are contract) and F05 (G-Q6 recorded as a refuted gap) stand until the user decides otherwise. G-Q4 goes to Task 05, G-Q3 to Task 07.

## Task 05 - Shared TypeScript and architecture observations (accepted)

Adapter: `packages/verification/src/typescript.ts` (`typescriptFacts`, `callSession`), with `specification/named-point.ts` (evaluates a `point` declaration on the case arguments, so fixtures come from `.uv`) and `case-template.ts`. `ArchUnitTS` stays the edge observer (`archunit.ts`, unchanged). Tests: `packages/verification/tests/check/typescript.test.ts` (an independent `acme` project with its own vocabulary: `wire`, `slot`, `give`; unsupported and incomplete cases; identity). Evidence: `evidence/cbd-ts-cases/` (`cbd-ts.uv`, `cbd-ts.refinement.ts`), `host-project-ts-cases-demo.mjs`, record `SPEC-DRIVEN-VERIFICATION-TS-CASES.json`.

### How the oracle stays independent of the checker

Every fixture is built in `.uv` from a small description. Two claims share each description: a **facts** claim, whose expected value follows from the description and whose observation is what the compiler reports about the generated files (so a fixture that does not realize its description is refuted), and a **verdict** claim, whose expected `{outcome, class}` follows from the description alone and whose observation is what the implementation under verification did (`callSession`). No expected value is read from the checker, and the checker's output is never an accepted label for a fact.

### Criteria and evidence

| Criterion | Evidence |
| --- | --- |
| Representative positive and each recorded negative class distinguished with concrete observations | 12 HostProject obligations accepted on the unmodified checker: attachment (8 cases: accepted, same child, absent provided contract, absent required contract, wrong value type, incompatible contracts, connect mismatch, misplaced attachment), unit (8: accepted, incomplete facade, shadowed facade, boundary value, three misplaced-source classes, internal to facade), binding (4: correct, wrong side, copied, missing name), edge (7: accepted internal, cycle, sibling private layer, sibling boundary, descendant to ancestor facade, driven to driving, boundary to internal), application/domain opt-in (3: sound, missing directories, domain uses application; U02). Each facts claim reports the compiler's own observation of the same fixture |
| Negative controls | record N1..N34 (N20 to N34 in the table below): the checker's same-child test, assignability, a precomputed acceptance, the shadow test, the boundary-value test, the layer rule, the wrong-side test, the cycle check, the descendant rule, the private-layer rule and the test-file rule are each removed in the copy and the owning claim is refuted at the case named in the record; N12 changes the `attach` signature and the compile-error claim (no checker involved) is refuted; N13 and N14 break a fixture constructor and the facts claims are refuted; N15 to N17 remove the compiler, its API and the checker's export; N18 and N19 remove the domain-to-application rule and the opt-in directory requirement |
| G-C5 (same child) | every child exposes both contracts, so with N1 the only thing left to reject the case is the same-child check: `expected "same-child"`, `actual "accepted"` |
| G-C3 (compile-time negative) | `AttachmentErrors`: the compiler reports code 2322 at the attach call exactly when the value does not fit what `connect` accepts; observed with no checker (N12) |
| G-C4 (observations were the checker's own output) | verdicts come from `callSession` against `.uv`-derived expectations; facts come from the compiler |
| Each supported claim has an explicit unsupported or incomplete case | `typescript.test.ts`: file not in the program, files argument not a map, absent module directory, absent tracked export module, compiler without an API, absent compiler, file and byte limits, unreadable call arguments, invalid protocols; call session: missing export, missing method; record N15 to N17 |
| A second TypeScript project with different identifiers shows that the observation code has no CBD semantics | `typescript.test.ts` (`acme`, `wire`, `slot`, `give`, `@acme/wire`); the source of `typescript.ts` names no architecture term (checked by the boundary script allowing no tool names and by review) |
| No precomputed accepted label replaces an observation | N3 (precomputed acceptance) is refuted |

### Baseline review (rejected)

Review c8c02a49 froze T05-F01..F15. Repairs, mapped to the findings:

| ID | Repair | Closing evidence |
| --- | --- | --- |
| F01 | U01, U04 (cycle, private layer, descendant to facade, library to and from layers) and U05 (all 16 ordered layer pairs) are observed; U02 observed for the unit rules. U07 (selection errors: unknown kind, not a directory, unmapped source, no layer, syntax error, duplicate roots, two units for a unit check), C07 (composite scopes), C02 (`rawBoundary`, all 8 shapes), the nested target of U04, the unit-scope `applicationDomain` run of U02, the `attach` result of C09 and G-Q4 (`receiverFacts`) are observed. U03 (symlinks) and U08 (`registerCbdTest` with a string root) are not observed by user decision | inventory rows; obligations `selectionVerdict`, `pairVerdict`, `scopeUnitVerdict`, `scopeProjectVerdict`, `nestedVerdict`, `domainUnitVerdict`, `attachReturn`, `attachDelivers`, `rawBoundary`, `receiverFacts` |
| F02 | Row-by-row status in the inventory (C06 to C10, U01 to U05, U07, U08). Separate classes for hidden boundary file, test file in source and `.js` in source; missing metadata, composite adapters and wrong child kind added | inventory; `cbd-ts.uv` unit and binding cases |
| F03 | Each class is its own case with its own class name, so a checker that stops rejecting it is refuted at that case. Hand-built mutants are not kept (user decision, canonical `unvibe verify` only) | record: all verdict obligations accepted on the unmodified checker |
| F04 | Every expected class is a predicate over the described attributes in `.uv` (`attachmentClass`, `unitClass`, `bindingClass`, `layerAllows`); the 16 layer pairs are generated, not listed; a multi-fault unit case exists (shadowed facade with a boundary value). The classes trace to the inventory rows named in each table above. Author decision: this is the independent oracle; the first-failure order is stated in `.uv`, and the observation is the set of all matching classes | `cbd-ts.uv`; test T05-F05 |
| F05 | `classes` is the set of every matching pattern | test T05-F05/F12 |
| F06 | Own files are decided by location, not by a name prefix | test T05-F06 |
| F07 | `assignable` is the compiler's raw answer; `isAny` is a separate fact | test T05-F13 |
| F08 | `typeOnly` is tested for inline `type` specifiers, `import type = require`, `export {}` and local and re-exporting type exports under both `verbatimModuleSyntax` settings | test T05-F08 |
| F09 | Compiler identity hashes `package.json` and `lib/typescript.js`; a project compiler is tracked | test T05-F09; N17 replaces the entry module by a stub |
| F10 | Callee modules and linked module directories are tracked; `callSession` settings carry the limits | test T05-F10/F11 |
| F11 | Module specifiers are package names; `include` and a supplied `tsconfig.json` cannot leave the workspace; the callee path must resolve inside its root | test T05-F10/F11 |
| F12 | `callSession` runs in a child process per observation, with a deadline, its own process group, a fresh module graph and a pattern restriction | test T05-F05/F12 |
| F13 | Second-fixture tests for `declared`, `exists`, `isAny`, a workspace callee, `include` and every argument form | test T05-F13 |
| F14 | A name that resolves to the tracked export (an alias, a renamed import used as a value, a namespace element access) other than in a direct call is inconclusive; a renamed import that is called directly is observed | test T05-F14 |
| F15 | The facts claims (compiler on the fixtures) and the verdict claims (the checker) are named separately in the section above; the record is a canonical `unvibe verify` run; it holds the last commit that changed the evidence or the adapter, the worktree's HEAD and dirty state, the digest of all checker sources (`packages/cbd/src`) and the digests of the evidence files | script the record names the command and the digests of the specifications and bindings |

The record is regenerated by `unvibe verify` on each of the three evidence bindings (cbd-ts 76 s, cbd-cli, host-project-lint 59 s on this machine). `receiverTypedMutation` (G-Q4 for the plugin) and `reexportedContract` (G-Q6) stay refuted: they state requirements the HostProject plugin does not meet, which is Task 07's finding to resolve.

### Open items (not silently dropped)

- **U03** (symlinks inside a unit cannot be written as a file map) and **U08** (`registerCbdTest` registers tests and has no accept or reject outcome) are not observed, by user decision.
- The CBD CLI's `--application-domain` flag on a raw scaffold is observed by `rawScaffold`; the unit-scope check that the generated test runs is `domainUnitVerdict`.
- TypeScript 7 has no program API, so fixtures need a 5.4 to 6.x compiler that the project supplies.
- Fixture constructors live in the project's own `.uv`; no shared constructor library is shipped.

### Closure reviews (approved)

Review f1c9c171 closed T05-F01..F13 and kept F14 and F15 open. Review 704f8129 closed F14 and F15 at `d8dffdf` and approved Task 05 without adding findings. Reviewers could not run commands; the author ran `typescript.test.ts` (14 of 14), the verification package suite (198 pass, 0 fail), the verifier boundary check, the acceptance audit, the inventory check and the canonical `unvibe verify` on the three evidence bindings (record `SPEC-DRIVEN-VERIFICATION-TS-CASES.json`). Non-blocking residuals: the record cannot be reproduced from this repository alone (it needs a copy of the HostProject worktree, which was dirty); the unit precedence order in `unitClass` mirrors the checker's first-failure order by the author's statement; U03 and U08 are not observed by user decision.

## Task 06 - Verify, push and publish every required Agent Kit package (candidate)

Verified release commit: `a4b097ecac2fffd1f1c95088da2a0193451c97f8` (`a4b097e`) on `origin/main`. Release authorization: the user's goal states the push and the publication of Task 06 explicitly. The pushed range is `73d4196..a4b097e`: the Task 01 to 05 commits, the two release commits `3660266` (first release candidate, superseded) and `a4b097e`, and the record commit `70e1032`. All verification gates ran at `a4b097e`.

### Release set and rationale

| Package | Version | Rationale |
| --- | --- | --- |
| `@archeonis/unvibe-verification` | 0.13.0 to **0.14.1** | shared adapters (`cli-session`, `oxlint-policy`, `typescript`), the observation and case-generation pipeline, `named-point`, changes to the Oxlint, property and examples adapters; no peer dependencies (see below) |
| `@archeonis/unvibe-cli` | 0.3.3 to **0.3.5** | no source change; its exact Verification pin is 0.14.1 |
| `@archeonis/unvibe-agents` | 0.11.3 to **0.11.5** | shipped guidance (`verification-api.md` names the new adapters and 0.14.1), `compatibility.json`, `plugin.json`, the Codex profiles, install commands |
| `@archeonis/unvibe-language` | 0.5.0, **not released** | its last change (`f7f46ec`) is before the previous `origin/main`; 0.5.0 is published and is what Verification and the CLI pin |

Versions 0.14.0, 0.3.4 and 0.11.4 were published from `3660266` and are superseded: a clean registry install showed that GitHub Packages serves `peerDependencies` but not `peerDependenciesMeta`, so npm installed the optional peers (fast-check, ArchUnitTS, the Pi agent package, TypeScript) with the neutral workflow. The same holds for the earlier 0.13.0. Verification now declares no peer dependencies and the optional tools are installed explicitly (README and PUBLISHING.md say so). The superseded versions stay published and are not to be used.

### Verification before the push (Node 26.15.0, at `a4b097e`)

parser generation check, `npm run build`, `node scripts/audit-semantics.mjs --strict` (240 of 240 bundled declarations formed), `npm test` with `audit-test-run` (400 tests across 4 suites, no skips), `npm run pack:check` (56 files), `npm run prepare:pack-cache`, `npm run test:pack` and `npm run test:pack:codex`. The clean-consumer tarball test asserts that no package declares peer dependencies, that the neutral install holds none of Oxlint, fast-check, ArchUnitTS, the Pi agent package, pure-rand and TypeScript, and then runs `scripts/shared-paths-scenario.mjs`. Local tarball tests are preflight evidence.

### Shared paths scenario

One binding, one specification and four implementation files (`shared/tool.mjs`, `impl.mjs`, `plugin.mjs`, `shared.uv`) exercise: `cliSession` (fixtures `dir`, `file` and `json`, `spread` arguments, the `exit`, `stdout`, `tree`, `file`, `json` and `unchanged` selectors), `lintObserver` (lines and `diagnostics` reports), `lintScreen`, `lintInventory`, `typescriptFacts` (`statements`, `exports`, `forwards`, `imports`, `memberCalls` with the receiver relation, `diagnostics`, `programFiles` and `record`) and `callSession` (a plain call, a `stub` argument, `result`, a `ref` and method step with `as`). Each of the ten obligations is accepted, and then refuted by a deviating implementation, plugin or expectation. The scenario compares the test files of the project before and after and asserts that verification generated none. Features of `calls` and `cliSession` that need a tracked module or a second application are covered by the package tests, which use two applications.

### Publication

| Step | Run | Result |
| --- | --- | --- |
| push to `main` (CI: build, validation, tests, tarball install, no publish) | https://github.com/archeonis/unvibe-agent-kit/actions/runs/51066195152 | success, head `a4b097e` |
| publish Verification 0.14.1 | https://github.com/archeonis/unvibe-agent-kit/actions/runs/51066911776 | success, head `a4b097e` |
| publish CLI 0.3.5 | https://github.com/archeonis/unvibe-agent-kit/actions/runs/51067716559 | success, head `a4b097e` |
| publish Agents 0.11.5 | https://github.com/archeonis/unvibe-agent-kit/actions/runs/51068342707 | success, head `a4b097e` |

`npm view` lists Verification 0.14.1, CLI 0.3.5 and Agents 0.11.5. `node scripts/registry-consumer-check.mjs <empty directory> 0.3.5 0.14.1 0.11.5 <record>` installed the three packages from GitHub Packages into an empty directory (resolved URLs on `npm.pkg.github.com`, Language 0.5.0 from the registry), asserted that the neutral install held none of the optional tools, installed Oxlint 1.98.0, fast-check 4.11.0 and ArchUnitTS 2.5.5 explicitly (compiler 5.9.3 comes with ArchUnitTS) and ran the scenario with the published CLI: all ten obligations accepted and refuted by deviation. Record: `SPEC-DRIVEN-VERIFICATION-REGISTRY-CONSUMER.json` (versions, resolved URLs, integrity values, tool lists).

### History and distribution hygiene

`git log --all -- 'scripts/host-project-*'` is empty and `git ls-tree -r a4b097e` holds no `scripts/host-project-*`. The tracked `evidence/host-project-*` directories hold the HostProject specifications, bindings and the frozen coverage inventory sources (test sources of the old application), not tooling; they are not part of any published package (`files` of each package).

### Baseline and closure reviews (approved)

Baseline review 7f62d894 rejected the first candidate (`3660266`) and froze T06-F01..F09 (F07 and F09 satisfied). Repairs: F01 and F03 by `scripts/shared-paths-scenario.mjs`; F02 by `scripts/registry-consumer-check.mjs` and the record, which exposed that GitHub Packages drops `peerDependenciesMeta` (fixed by declaring no peer dependencies and releasing 0.14.1, 0.3.5 and 0.11.5 from `a4b097e`); F04 to F06 and F08 by the statements above. Closure-only review b20958bc closed F01 to F06 and F08 and approved Task 06 without adding findings. The reviewer had no shell; the author ran and confirmed the unchecked claims: `git log --all -- 'scripts/host-project-*'` empty, `f7f46ec` an ancestor of `73d4196`, the four runs concluded `success` with head `a4b097e`, `npm view` lists 0.14.1, 0.3.5 and 0.11.5, and the registry consumer check passed (20 s).
