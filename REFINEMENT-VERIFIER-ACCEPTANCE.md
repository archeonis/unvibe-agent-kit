# Refinement verifier acceptance record

## Task 01 — Canonical contracts and migration inventory

Reviewed commit `b14b140`. Task acceptance self-review (no independent interim review required for Task 01).

| Criterion | Check and actual result | Covers | Does not cover |
|---|---|---|---|
| Binding, named specification-only obligation, claim, status, evidence and state contracts | Read `REFINEMENT-VERIFIER-CONTRACT.md` against the plan and goal; all are defined, including empty binding behavior and selected semantic versus qualitative evidence. | Public semantics and persisted-state requirements. | Runtime behavior, adapter isolation and drift; Tasks 02–04 and 09. |
| Exact static claim forms and allowed/forbidden fixtures | `npm run build:libraries` then `node scripts/check-verifier-contract.mjs` passed: all three document claims formed and their point contracts verified. Reviewed the positive/negative fixture recipes. | Canonical parsing, formation and evaluation of the claim values, and specified fixture outcomes. | Actual dependency analysis, lint execution and coverage of the subject files; Tasks 07–08. |
| Complete migration disposition | Compared the CLI help, Verification root exports and package subpaths, auto-configuration paths and lock to the migration table. Every current workflow entry point has a disposition. | Planned CLI, library, config and state cutover and retained utilities. | Removal and offline installed-consumer behavior; Tasks 11–12. |
| Positive and negative cases for all required verifiers | Compared the fixture matrix and static recipes to the required verifier list. Semantic, examples, Node tests, properties, model-based checks, ArchUnitTS, lint, judge/Pi and pinned artifact each have both paths. | Acceptance case inventory, not executed tests. | Adapter execution or independent review of their implementations. |

No open Task 01 criteria. This gate establishes the contract and inventory only.

## Task 02 — Explicit bindings and in-memory plan (accepted)

Independent interim review `db6881c300532c953a14978a06bc9b040` rejected `f46c2f6`. The initial three tests showed explicit symbol resolution, deterministic IDs, unbound and specification-only obligations, and no subject execution, but missed malformed planner inputs and realistic TS exports. Reproduction command: `node --test packages/verification/tests/check/binding-plan.test.ts` (after `npm run build:libraries`).

| Criterion | Reproducible counterexample and correction |
|---|---|
| Resolve real exported subjects without execution | A namespace containing only an interface was accepted as an executable export; a destructured runtime export and an explicitly named type re-export were missed. The regression checks rejection of `Types`, successful resolution of `increment`, and tracked provenance of `InputAlias` across `subject.ts` and `types.ts`. |
| Reject malformed binding data without verifier execution | A getter-backed binding entry ran when the planner read it. Regression adds getters both on the map entry and on binding options; both must be rejected and the call counter remain zero. |
| Require each required key to name a verifier | `require: new Array(1)` passed old iteration checks and silently made the only verifier optional. The regression requires rejection of that sparse array. |

The expanded fixture failed before the correction and all five tests pass after it. This covers direct and explicitly named local re-exports, not general TypeScript type checking, implicit package resolution or `export *` inference. Independent re-review `df9b61a2496fb85331de6303b8bc40e57` rejected `0ee84d2`. The same two criterion/root-cause families recurred: `defineRefinements` and `refinement` materialized accessor-backed data before planner validation, and literal-path export lookup did not resolve TypeScript source for a NodeNext `./impl.js` re-export. Sparse required-key validation passed source review.

Second-finding approach change: validate and copy descriptor-backed data through a shared decoder used at both the public helper boundary and the planner boundary, rather than adding checks after helper reads. Resolve the module leg of each named export independently of declaration classification, with bounded NodeNext source substitutions and canonical provenance, rather than applying a declaration lookup to the emitted path. A real binding-module fixture will call the public helpers; a source-only NodeNext fixture will name the emitted extension and require both files in the result. These probes distinguish the new approaches from the prior ones. Review `d400873eacba52f3a06eb46fd8552e1c1` confirmed both prior reproducers fixed, but predicted that `import { run } from "./leaf.mjs"; export { run };` would fail in a three-file named export chain. A fresh build of `a4e8fe8` resolved all three files without a code change: Oxc emits the imported module and name directly in its static-export metadata for this syntax. Commit `5d1e7e7` records this as a test; all five binding-plan tests passed. This checks named local import/export provenance, not general TypeScript type checking or star-export inference. The predicted failure was not reproduced. Independent reconciliation `d44c06c8b006c2db30dae355d97adc442` approved the five-test evidence and the resolver explanation; the reviewer inspected the code and did not execute it. The imported re-export fixture exercises the planner via an injected module loader; the separate default-discovery fixture covers actual binding module loading without importing the selected implementation.

## Task 03 — Tool-neutral verifier kernel (accepted)

Candidate `b93c62d`. `npm run build:libraries`, `node scripts/check-verifier-contract.mjs`, and `node --test packages/verification/tests/check/{binding-plan,verifier-kernel}.test.ts` passed. The kernel fixture failed to import the new interface before implementation.

| Criterion | Check and actual result | Covers | Does not cover |
|---|---|---|---|
| New plugins, normalized outcomes and unavailable combinations | Unknown-plugin fixture returned all five verdicts; unadvertised subject/claim did not invoke it; throw and malformed output were classified distinctly. | Dispatch and declared evidence validation. | Correctness of a concrete adapter or the truth of claims made by trusted plugin code. |
| Specification-only evaluation | Real canonical evaluator passed a true selected judgment and refuted a false one; implementation obligation rejected that verifier's capability. | Semantic judgment and basis separation. | General logical consistency or behavior of an implementation. |
| Acceptance and strength | Plan fixture resolved `requireBasis`; policy fixture left absent, empirical and qualitative records open against a required exhaustive result, then accepted exhaustive evidence and honored an optional verifier's refutation. | Required basis and counterexample precedence on admitted current records. | Freshness, state persistence and independently checked coverage of concrete adapters. |
| Tool-neutral imports | Source AST fixture traversed runtime imports/re-exports of the kernel and semantic verifier and found only allowed neutral modules; dynamic imports prohibited there. | Local static dependency graph up to the canonical Language package and Node builtin boundary. | Other Verification subpaths, installed package contents or external dependency implementation. |

Independent interim review `validate-5e0109f45d8049a137a380c0d8b7f48b` rejected `b93c62d` by source inspection. The parent reproduced the detached plugin receiver (fault instead of pass), the rejection of a canonical local quote, and the dependency probe missing a bare import. Commit `dd7d370` retains the method receiver, uses tagged portable or local argument identity, preserves canonical prerequisites, rejects non-project-relative descriptor path syntax, and covers bare imports. The build, three contract fixtures and 12 planner/kernel tests passed.

The new fixtures check a plugin's `this.descriptor`, reject parent traversal and absolute path syntax without calling the verifier, compare a local quote judgment and its prerequisites to the real evaluator, and demonstrate that a side-effect import is detected even with an empty import specifier list. An integrated fixture carries an explicit named specification binding through plan, dispatch and acceptance. These checks do not prove filesystem containment after symlink resolution, freshness or persistence (Task 04), unrestricted quote serialization, installed distribution boundaries, or concrete adapter correctness. Independent re-review `validate-f32605eb8a95df718f6c5557a3a36011` confirmed the five original fixes but rejected the candidate: class instances were excluded by the plain-data check on the plugin wrapper, and inline type-only specifiers can leave a runtime import after compilation. The class fixture reproduced `invalid` instead of `passed` before correction. Commit `2936ee2` separates method/descriptor lookup on the plugin instance from plain-data validation of the descriptor, preserving the receiver. For the recurring import-boundary issue, the second-finding approach change is to traverse emitted JavaScript instead of trying to infer compiler emission from TypeScript syntax. Synthetic direct and transitive fixtures inject an empty-brace import into the walker and both are rejected; the real emitted graph passes. The build, contract fixtures, and 12 focused tests passed. This checks emitted ESM dependencies up to the canonical Language and Node boundaries, not all package subpaths or installation. Independent re-review `validate-c742f4b705d81d1ef4b34197d06fbefe` accepted both remaining criteria at `a4614cb`, based on inspection of source and emitted modules plus the supplied passing checks. It did not independently rerun the tests or inspect installed dependencies.

## Task 04 — State, fingerprints and drift (open)

Candidate `52296f5`. `npm run build:libraries`, `node scripts/check-verifier-contract.mjs`, and `node --test packages/verification/tests/check/{binding-plan,verifier-kernel,verifier-state}.test.ts` passed: 16 focused tests, including four state tests. Before implementation the state fixture failed to import the missing API.

| Criterion | Fixture and result | Covers | Does not cover |
|---|---|---|---|
| Current-plan view and independent freshness | Two file-backed obligations start `not-run`; each passes. Editing one linked import, subject, support file, binding, tool version or run setting makes only that check stale. Filtered runs preserve the other record; removed bindings are omitted from current view. | Stable check identity and independent invalidation in a real project on disk. | Future CLI formatting, installed distribution, and dependencies not declared in the plan or adapter descriptor. |
| No write after drift or state conflict | A verifier changes a tracked input; the run rejects and original bytes remain. An overlapping selected run commits a new revision first and the earlier writer is rejected without replacing its bytes. | Observed persistent input drift, competing cooperating writers and preserved state bytes. | Filesystem crash durability, external writers that disregard the mutex, or transient changes not observed by a snapshot or verifier. |
| Read-only view and fail-closed parsing | Reading an unrun plan creates no file. Invalid JSON and an old schema are rejected byte-for-byte; an out-of-project symlink is rejected before the verifier executes. | Common corrupt/legacy state and canonical path checks for tracked inputs. | Hostile filesystem/process isolation; binding modules and verifiers are trusted. |
| Binding re-import | A real default-discovered binding edited within the same process exposes its new key on the next plan. | Cache identity of the selected binding module's own bytes. | Reloading a binding module's imported helpers in a long-lived process; callers should use a fresh process for changed executable dependencies. |

Independent interim review `validate-8ecae88f6f0515bb09bcbc86692658c7` rejected this candidate. Commit `825588a` addresses the counterexamples, verified with `npm run build:libraries` and `node --test packages/verification/tests/check/{binding-plan,verifier-kernel,verifier-state,verifier-examples,generated-verifiers}.test.ts` (24 passed). New coverage:

- A cached binding helper previously could execute its old function under new file bytes. Default discovery now reloads the project-local module graph and records the actual loaded local inputs. A real helper edit changes a freshly recorded verdict; an adjacent verifier remains current when only the other verifier's declared settings change. Shared imported helpers are treated as shared inputs, not assumed independent.
- Both a reused plan and a late mutation while the final plan loads another binding now fail because the workflow rechecks linked source bytes separately from the reported model digest. Existing state bytes remain unchanged. This does not claim detection of transient changes that no read or verifier can observe.
- Existing state with `detail: 1e400` now fails validation without rewriting. A disappeared support match stales its own check without blocking an independent filtered run; overlapping globs are allowed and generated output is excluded. A recorded refutation survives a transition to stale.

The earlier module-cache limitation is superseded for the default loader's observed project-local graph. An injected host loader is responsible for fresh executable values it supplies, and runtime-only helper dependencies must be declared. This does not audit installed third-party libraries, guarantee crash recovery, or substitute for each adapter's immutable acquisition checks. Independent re-review pending.

## Task 05 — Examples and native Node tests (accepted)

Reviewed candidate `a2fb16e`. Separate task self-review; independent interim review is not required for Task 05. `npm run build:libraries` and `UNVIBE_TEST_OXLINT="$PWD/node_modules/.bin/oxlint" node --test packages/verification/tests/check/{binding-plan,verifier-kernel,verifier-state,verifier-examples,property,native-bindings}.test.ts` passed: 28 tests, no failures or skips.

| Criterion | Fixture and result | Covers | Does not cover |
|---|---|---|---|
| Run actual sync/async exports using expected points from `.uv` | The example fixture resolves and calls both exports; independently expects 5 from `(8,3)`, and checks the exact encoded counterexample 11 for the wrong export. Editing only the selected declaration reverses which exports pass. Empty or inadmissible cases are inconclusive. | End-to-end binding plan → kernel → selected point oracle → real export; no handwritten expected values in adapter settings. | Exhaustiveness, pinned acquisition, untrusted execution or CLI/state integration. The fixture explicitly supplies the project root to kernel dispatch. |
| Explicit Node test selection and provenance | A real subprocess executes the named Node test. Passing and assertion-violating cases yield `passed` and `refuted`; absent, skipped, duplicate and harness/error cases are nonpassing. Results are marked `hand-authored`, not specification-derived. | Existing Node event-selection engine behind the neutral verifier contract without JSDoc. | Correctness of handwritten assertions, generic test framework support or exhaustive evidence. |

The existing property tests exercised the shared host-point codec after extraction, including numbers, collections, records, maps and variants. Task 06 adds the property/model-based verifier adapters; no claim of completion for those adapters follows from these tests.

## Task 06 — Property and model-based adapters (open)

Candidate `5a54a97`. `npm run build:libraries`, `node scripts/check-verifier-contract.mjs`, and `node --test packages/verification/tests/check/{generated-verifiers,property,model-based,verifier-examples,verifier-kernel}.test.ts` passed: 20 tests without skips.

| Criterion | Fixture and result | Covers | Does not cover |
|---|---|---|---|
| Generated point checks and replay | A real correct export passes as empirical; a separate incorrect export yields shrunk canonical arguments, seed and path, and replays the same arguments. No admitted input is inconclusive. | Public planner and verifier dispatch; point oracle from the immutable selected model; Fast-check adapter generation and shrinking. | Exhaustive conformance, fresh Node processes per run or every point shape. |
| Model trace, driver and reset | Real wallet allows two steps. The defective export changes the second result; two-step refutation reproduces with its seed/path and a fresh reset. Missing driver output is inconclusive. Existing model tests cover nondeterministic successors and silent transitions. | Selected LTS through real executable subject and driver, execution and replay; passing is empirical. | Driver correspondence in general, liveness or arbitrary traces. |
| Tool isolation | The emitted kernel dependency test remains green; Fast-check version is recorded in concrete adapter descriptors. | Kernel module boundary and adapter tool identity. | Installed distribution, CLI or OS-level isolation. |

Independent interim review pending.

## Task 07 — ArchUnitTS adapter support for .uv claims (open)

Candidate `010f430`. Before implementation the fixture failed because the adapter subpath was missing. `npm run build:libraries`, `node scripts/check-verifier-contract.mjs`, and `node --test packages/verification/tests/check/{archunit-verifier,verifier-kernel,verifier-state}.test.ts` passed: 15 tests without skips.

| Criterion | Fixture and result | Covers | Does not cover |
|---|---|---|---|
| Real ArchUnitTS with rules from .uv | A permitted dependency passes, a forbidden re-export gives the exact graph edge, and changing only the specification permits that same edge. Tool version and file set are reported. | Canonical point claim translated through the adapter to ArchUnitTS 2.5.5 graph inspection; normalized re-exports exist only in the temporary analysis copy. | Arbitrary architecture policies, package/alias resolution, or a claim that the project architecture satisfies a new requirement. |
| Fail closed for incomplete or unsupported inputs | Missing target from the bound files, unresolved import, dynamic import and unsupported rule all produce `inconclusive`. | Explicit source-set boundary and supported static relative ES import/re-export fragment. | CommonJS loading, dynamic dependency inference, or arbitrary TypeScript project configuration. |

No production architecture requirement or architecture check was added. Independent interim review pending.
