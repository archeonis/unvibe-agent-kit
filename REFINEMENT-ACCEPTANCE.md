# Refinement migration acceptance record

The implementation and installed distribution were audited at `7ac40e9` (candidate 0.3 migration). The audit started and ended with a clean worktree. This records the repository checks, not publication or independent approval. See the [implementation plan](REFINEMENT-IMPLEMENTATION-PLAN.md), [language reference](packages/language/reference/README.md), [migration instructions](packages/language/reference/migration.md), and [host API](packages/language/reference/typescript-api.md). The [earlier validation report](packages/language/SEMANTIC-VALIDATION-STATUS.md) is historical.

## Acceptance by task

The commit column identifies the implementation or test change; the fixture column identifies its reproducible check or reviewed inventory. All required gates below passed in the documented scope.

| Task | Commit | Gate evidence |
| --- | --- | --- |
| 01 — Inventory | `2ec1150`, `adbe2bc`, `33065d3`, replay `7388e66` | [Migration inventory](packages/language/tests/fixtures/refinement-migration/INVENTORY.md), [candidate manifest](packages/language/tests/fixtures/refinement-migration/bundle.json), and [constructive baseline](packages/language/tests/fixtures/refinement-migration/constructive-baseline.json): 15 sources, 240 declarations, 165 library exports, 112 old annotations, and recorded trust/claim boundaries. The [exact delta ledger](packages/language/tests/fixtures/refinement-migration/deltas.json) maps renamed symbols and fields individually to executable checks, including `bindings` → `assignments` and `realization` → `roleRefinement`. The [ordered replay](#inventory-order-replay) verifies the exact freeze before dependent changes using the unmigrated sources. |
| 02 — Syntax | `9d72b27` | [AST tests](packages/language/tests/ast.test.ts) distinguish annotation kinds and spans, preserve binder syntax, and reject the versioned suffix. Comparison with the old AST accounted for all 112 constructive annotations before library replacement. ANTLR regeneration passed. |
| 03 — Annotation judgments | `f6a1175`, `8275603` | [Annotation fixtures](packages/language/tests/annotation-contracts.test.ts) check actual counterexamples outside the carrier, scope-relative inclusion, vacuity, dependent admission, budget/undefinedness, and smaller recursive prerequisites. [Endpoint quote regressions](packages/verification/tests/check/refinement-registration.test.ts) preserve the same prerequisites through claim instantiation and report them for valid cases. CLI scaffold and point oracle reject inclusion-only annotations. |
| 04 — Candidate bundle | `5aef55d`, `8b5eded`, replay `4ebecad` | `node scripts/audit-semantics.mjs --strict` matches the shipped paths, counts and exports and reports 240/240 formed. [Generated refinement fixtures](packages/language/tests/refinement-library.test.ts) check witness orientation and outcome coverage, loss of a visible offered input despite initial correspondence, and the difference between participant assignment, valid role refinement and assigned-plan membership. Removed modules are absent from installed tarballs. |
| 05 — Contextual formation | `07cd3c3` | [Semantic regressions](packages/language/tests/semantics.test.ts) check conflicting and inferred contexts, typed consumers, conditional branches, accumulators, dependent projections, quote ranks and carrier-independent formation. |
| 06 — Termination and identity | `beb3695`, `2e2ff30`, replay `bab1bef` | [Generated size-change tests](packages/language/tests/size-change.test.ts) exercise permutations, independently decreasing threads and unsafe cycles, and compare generated branching call graphs against an independent dense-matrix closure oracle. Generated recursive graph pairs check equivalent and inequivalent presentations in `semantics.test.ts`; evaluation and identity budget exhaustion are non-conclusive. The replay ran both suites before Task 07. |
| 07 — Model snapshots | `ec50f2a` | [Model snapshot tests](packages/language/tests/model-snapshot.test.ts) establish resolver parity, immutable source/AST, lexical references, model-handle drift, no filesystem fallback for an explicit source resolver, and retained unproved obligations. |
| 08 — Point transport and scope | `9a92e6b` | [Point transport properties](packages/language/tests/point-codec.test.ts) cover exact integers and UTF-16, canonical unordered structures, malformed/duplicate input, quote identity and rank, and scope/catalog identity independent of actual membership. |
| 09 — Registration | `6be6e39`, `0f179be`, `cd61569`, `80341bb`, `6e0bdb8`, `e7a8310`, `195df17`, `684d8bc`, `b9f01ee`, replay `3cf6227` | [Registration tests](packages/verification/tests/check/refinement-registration.test.ts) register model and artifact endpoints without executing them, reject wrong arity, rank, slots and operation orientation, and re-check nested endpoint correspondence when evidence arrives. A carrier-dependent endpoint records a pending admission; the tests exercise accepted and rejected carriers and prove a deferred operand cannot mask an independent static quote rank error in either position. Known H/G orientation is also rejected during registration when an unrelated quote is deferred. An excessive descriptor rank is rejected even if the argument needs a carrier: both a closed high-rank body and a conditional with two high-rank branches are rejected. The same rank check applies through structural descriptors, including lists, sets, maps, products, sums, tagged point constructors and recursive descriptors. The tagged regression uses both a parameter-only condition and a carrier-dependent condition. A conditional with one admissible branch remains deferred and can be verified under an admitted valuation. A slot whose possible sorts are disjoint from the claim argument is rejected before evidence is requested; the regression supplies an `Int` observation slot to a set argument. The Task 09 replay spies on both methods of the acquisition capability bound through the same host assembly as `createUnvibe`; registration and listing make zero calls. A later live test also spies on the real Node acquisition path. |
| 10 — Node acquisition | `9fe591d`, `15c68d2` | [Acquisition tests](packages/verification/tests/check/node-acquisition.test.ts) execute pinned synchronous and asynchronous builds, compare real results independently, reproduce receipts, reject source/build/adapter/export drift, and distinguish target throws, timeouts and harness faults. Both adapter calls receive immutable artifact/export identities but no expected result. |
| 11 — Policy verification | `b0cdd24`, `8275603`, `15c68d2`, `80341bb`, `57dfda5`, replay `28c4ed2` | [Live refinement tests](packages/verification/tests/check/refinement-verification.test.ts) show sample, refutation, incomplete, invalid, fault and scoped verdicts; omissions and unavailable providers fail closed. Operation witnesses use acquired outcomes, not supplied concrete outcomes. The runtime cannot verify a claim by losing an unaccepted premise while materializing a quoted operand. The verification test wraps real acquisition and removes exactly one receipt while preserving every input and outcome, then checks that the public `runtime.verify` rejects the complete-finite request. An input outside the independently authorized domain is rejected before acquisition, even when present in the carrier and capable of producing a sample counterexample. |
| 12 — Equivalence and coverage | `54f6745` | [Equivalence tests](packages/language/tests/equivalence.test.ts) confirm both directions and check distinguishing points independently. `npm run test:acceptance` requires 34 normative cases, 32 boundary checks and five named selections; [the manifest](packages/language/tests/fixtures/refinement-migration/acceptance.json) classifies all 240 declarations. |
| 13 — Evidence lifecycle | `57931e0`, replay `b6fe898` | [Evidence drift tests](packages/verification/tests/check/refinement-evidence.test.ts) mutate each tracked input independently, preserve unrelated reviews, bind the review to receipts, reject legacy locks, and avoid writing a current record after mid-run drift. Sample evidence remains open. |
| 14 — Public cutover | `47e7e6f`, `b1c5572`, `2416e7a`, `c0a5c3b`, replay `79a9939` | The [installed consumer](scripts/library-pack.test.mjs) type-checks retained public subpaths, compiles the entire typed host factory and public registration/verification client under `--strict`, executes synchronous and asynchronous TS exports, compares all seven CLI and library reports (including sample and scoped completion), and proves the former package cannot resolve and Language has one runtime instance. The negative install physically adds a nested Language copy; the consumer identity gate rejects it and the duplicate runtime rejects foreign points. `npm run validate` scans the workspace, generated code, skills and CI for old package identities. |
| 15 — Distribution audit | `22f40e9`, `b1c5572`, `2416e7a`, `c0a5c3b`, `6e0bdb8`, `7ac40e9` | [Final command results](#reproduce-the-final-audit): 265 workspace tests and one offline tarball integration test, zero failures or skips. The installed consumer distinguishes all required verdicts and reviews recorded receipts. CI provisions the lock-pinned Oxlint and runs an audit that rejects a missing suite, duplicate statistic or any skipped test. |
| 16 — Closure | [This record](#acceptance-by-task) | The record's own commit is discoverable with `git log -1 -- REFINEMENT-ACCEPTANCE.md`. The 16 rows, repository links, historical report pointer, and clean worktree were checked after writing. |

## Inventory order replay

The main lineage initially froze a grouped inventory at `2ec1150`; the exact ledger was added later at `adbe2bc`. Main history was not rewritten. In the separate `refinement-registration-replay` replay (`b4143b937`), the exact ledger at `7388e66` passed preflight against the unmigrated sources before syntax or bundle changes. The [replay script](scripts/replay-refinement-gates.sh) runs each stage's checks before committing its checkpoint. The full run preserved all 112 constructive annotations before replacing the bundle and ran the bundle's packed consumer before moving on. The registration gate (`3cf6227`) and the complete-input authorization gate (`28c4ed2`) passed under the pre-cutover package name, before artifact review (`b6fe898`) and cutover (`79a9939`). Task 06 ran the generated graph equivalence and inequivalence case before Task 07 (`bab1bef` → `f4d9d2f`). The replay tip is tree-identical to the distribution-audited `7ac40e9`.

```sh
git merge-base --is-ancestor 7388e66 4ebecad
git merge-base --is-ancestor bab1bef f4d9d2f
git merge-base --is-ancestor 3cf6227 28c4ed2
git merge-base --is-ancestor 28c4ed2 b6fe898
git merge-base --is-ancestor b6fe898 79a9939
git diff --exit-code 7ac40e9 79a9939
# Run from a disposable branch checked out at 7388e66:
git show 7ac40e9:scripts/replay-refinement-gates.sh | bash -s -- 7ac40e9
```

## Reproduce the final audit

The audit used Node.js 26.15.0 and the lock-pinned Oxlint 1.98.0 binary. CI and the local audit set `UNVIBE_TEST_OXLINT` to the workspace binary. On a prepared offline cache, use:

```sh
set -euo pipefail
npm ci --offline --ignore-scripts --no-audit --no-fund
npm run check:unvibe-parser -w @archeonis/unvibe-language
npm run build
node scripts/audit-refinement-baseline.mjs
node scripts/audit-semantics.mjs --strict
export UNVIBE_TEST_OXLINT="$PWD/node_modules/.bin/oxlint"
test -x "$UNVIBE_TEST_OXLINT"
npm test | tee /tmp/unvibe-workspace-tests.log
node scripts/audit-test-run.mjs /tmp/unvibe-workspace-tests.log
npm run pack:check
npm run prepare:pack-cache
npm run test:pack
git diff --check
git status --porcelain
```

All commands succeeded in the final audit (`b802ac646`). `npm test` comprises 180 language tests, 5 CLI tests, 74 verification tests and 6 scenarios. The independent acceptance inventory run within it reported all 34 minimum cases, 32 registry boundaries, five selected bundled declarations, 18 exact deltas, the independent termination oracle and two behavioral distinctions; it rejects missing, skipped or duplicate required test IDs. `npm run test:pack` installed the four local tarballs and passed its integration test, including an independently supported finite verification and a reviewed artifact obligation. The published package names and exact dependency pins were inspected locally; nothing was pushed or published.

## Evidence boundaries and deferred work

- **Formation** means a declaration is formed by the canonical frontend and evaluator. It does not assert inhabitation, universal truth or correctness at every admitted valuation. The five selected examples establish just their named judgments and supplied assumptions. The bundled withdrawal record is a fictional example, distinct from the integration tests that run actual compiled code.
- **Semantic comparison** keeps structural `=` separate from two-direction inclusion on an explicit finite carrier. Formation requires statically justified shapes, ranks and structural decreases; it does not infer arbitrary predicate consequences or prove termination for arbitrary programs. Budget exhaustion or missing premises are not successful judgments.
- **Artifact verification** supports trusted local Node builds and adapters, not untrusted-code isolation. Receipts identify actual attempts and outcomes; samples without a counterexample are `not-falsified` and cannot close a scoped proof obligation. Complete finite results require independent input and outcome coverage under the stated assumptions. They do not prove an unbounded claim or live liveness.
- **Deferred backends:** external proof engines, qualitative assessors, and independent complete LTS extraction are not provided. A plan requiring unavailable evidence remains incomplete. Source, Architecture and Quality are not distributed as standard modules; this migration did not replace them with project-specific copies. No required gate in the adopted scope is recorded as deferred.
