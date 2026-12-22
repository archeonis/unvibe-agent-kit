# Task 01 inventory: HostProject CBD and code-quality verification coverage

> The `host-project-*.mjs` tools named below (inventory check, probes, demonstrations, support) were used only while this work was carried out. They are not part of this repository, its history or any remote.


Frozen inputs for [SPEC-DRIVEN-VERIFICATION-PLAN.md](SPEC-DRIVEN-VERIFICATION-PLAN.md). This is a coverage inventory, not an acceptance of any replacement. "Interim" means a local HostProject observer, verifier or test that exists in the worktree today and is expected to disappear under Tasks 02-07.

## Baseline identity and mechanical check

| Item | Value |
| --- | --- |
| HostProject worktree | `/var/home/oksanto93/Documents/git/host-project/app/.agents/git-worktrees/datavault-provisioning-activation` |
| Committed baseline | `HEAD` = `1d0e531`. Blob IDs of all 57 files under `packages/cbd`, `packages/code-quality` and `.github/scripts` are recorded in [`SPEC-DRIVEN-VERIFICATION-INVENTORY.map.json`](SPEC-DRIVEN-VERIFICATION-INVENTORY.map.json). |
| Uncommitted worktree | 62 files under `packages/cbd` and `packages/code-quality` (not counting `node_modules`), plus root `package.json`, `.github/scripts` and `proof-obligations.lock` changes. All uncommitted work is interim migration work. |
| Content digest | `9f86c8f49931a6abef54059b779c2984466330b51baba4070e05dc4382584553`. Recipe: SHA-256 over concatenated `<sha256>  <path>` lines, byte-ordered paths: every non-`node_modules` file under the two packages, then `proof-obligations.lock`, `package.json`, `.github/scripts/test-gate.sh`, `.github/scripts/check-test-inventory.mjs`. |
| Published tools in worktree | `@archeonis/unvibe-verification@0.13.0`, `@archeonis/unvibe-cli@0.3.3`. |
| Canonical run | `npm run verify`: accepted, 9 obligations, 21 checks (basis breakdown below). |

`node host-project-inventory-check.mjs <worktree>` is read-only. It recomputes the digest, file and check counts, the HEAD blob list, the CBD lint screen file count, and extracts every `test(` and `it(` name from the HEAD test files, the worktree test files and the transient evidence sources (`evidence/host-project-transient-cbd-tests`). It fails if any test has no row in the map file, if any map entry has no test, if any row ID has no table row in this document, or if any recorded number differs. Run result at the freeze: 38 HEAD tests, 36 worktree tests, 13 transient tests, 0 unmapped. Several worktree and HEAD tests share a row because they are the same test; the HEAD and worktree rows of one ID are listed separately in the map.

Counts in this document that the script does not compute (diagnostics per fixture, statements per fixture) were derived by reading the cited test sources.

## Classification and evidence basis

- **IMPL**: tests behavior of HostProject's own CBD or lint-plugin implementation. Coverage must be preserved.
- **FRAMEWORK**: tests HostProject's local verification adapter, catalog, lock or workflow. It is not product behavior. It may be retired only after the shared tool covers the equivalent behavior, or the loss is recorded.
- **PUBLIC-OUTPUT**: emitted by the scaffold for consumers. It stays product behavior.

Replacement status: `covered-interim` (an interim local verifier observes it), `reduced` (interim coverage is narrower than the baseline), `open` (no `.uv`-driven replacement yet), `retire-after` (framework infrastructure to retire after shared coverage).

Evidence basis of every `covered-interim` claim, the distinction that keeps these from being read as proof:

- **cli-observed**: a local observer ran the real CLI and the `.uv` point supplies the expected value. Independent of the checker under test.
- **checker-derived**: the observation is the pass/fail or error text of CBD's own architecture checker (`architectureChecks`), classified by a local observer. The oracle is the implementation under test. It shows regression stability, not independent correctness (G-C4).
- **witness-only**: `ruleContract` ran one clean fixture and one violating fixture and required a diagnostic on one named witness line. Case-level behavior (exemptions, positions, guidance text) is not observed.
- **native-alias**: a hand-authored Node test attached through `nativeNodeTests`. Hand-authored, not spec-derived.
- **static**: a lint run over the selected files with the plugin as the tool. A clean result is not proof that the plugin observes every construct.

## CBD baseline tests (`packages/cbd/tests/scaffold-cbd.test.ts` at `HEAD`)

The worktree has deleted this file. The same names also appear in a transient uncommitted state (`evidence/host-project-transient-cbd-tests`).

| ID | Baseline check | Class | `.uv` claim, or missing requirement | Distinct positive and negative observations | Interim replacement and basis | Status |
| --- | --- | --- | --- | --- | --- | --- |
| C01 | CLI lists both subcommands and rejects an unknown command without changing files | IMPL | **Missing requirement.** No `.uv` claim states the command surface. | +: `--help` lists `scaffold` and `add`. -: unknown command exits nonzero with an empty cwd. | fixture `cli-dispatch` in `fixtureBehavior`. cli-observed. Expected exit status is now exactly 1 (SC1). | `covered-interim`, spec gap G-C1 |
| C02 | Scaffold raw units: 4 kinds x application/domain on and off, with one nested destination containing a space (relative when off, absolute when on) | IMPL | `CbdTypeScriptScaffold.paths` and `sourcePaths` | +: exact relative inventory for 8 shapes with no writes outside the destination. +: boundary files type-only and `index.ts` forwards both sides, for each of the 8 shapes. -: wrong tree. | `paths` (8-case inventory, cli-observed). Boundary content only in fixture `raw-spaced-path` (1 composite shape) and 2 workspace shapes. | `reduced`: boundary content observed for 1 raw shape instead of 8. Relative nested destination under an existing parent is not observed (G-C2). |
| C03 | Invalid arguments and a missing parent create nothing | IMPL | `rejectedScaffold` | +: 7 argument cases (no args, missing destination, unknown kind, unknown option, duplicate option, missing parent, missing workspace name) leave the tree empty. -: any write. Baseline required only a nonzero status. | `rejectedScaffold` (cli-observed). The `.uv` point demands exactly status 1 (SC1). | `covered-interim` |
| C04 | Occupied destination directory or file is not overwritten, raw and workspace | IMPL | `rejectedScaffold` | +: 4 cases keep contents and tree. -: overwrite. Baseline used absolute destination paths. | `rejectedScaffold` with relative destinations (cli-observed). | `reduced`: absolute occupied paths not observed (G-C2) |
| C05 | Workspace scaffold for `component` and `composite-connector`: layout, manifest, `tsconfig`, wrapper | IMPL | `workspacePaths`; metadata fields only in the aggregate fixture point | +: exact inventory, name, private, version, metadata, test script, shared dependency, compiler sources, wrapper import. -: root manifest unchanged and no registration. | `workspacePaths` (8 shapes) plus fixtures `workspace-component` and `workspace-composite`. cli-observed. | `covered-interim` |
| C06 | Generated unit test rejects a value in its own boundary and missing metadata | PUBLIC-OUTPUT + IMPL | `ComponentBasedDesign.boundaryContainsOnlyTypeDefinitions` | +: clean unit passes. -: added `export const` fails with a diagnostic naming the file. -: missing `cbd` metadata fails. | fixture `unit-boundary`. checker-derived (npm test runs `registerCbdTest`). | `covered` by Task 05 (verdict classes `boundary-value`, `missing-metadata`; the message that names the file is not asserted: reduced) |
| C07 | Composite workspace checks its own files and defers child units | IMPL | `workspacePaths` prose only | +: broken child source deferred. -: forbidden `internal` to facade edge fails. | fixture `composite-scope`. checker-derived. | `covered` by Task 05 (`scopeUnitVerdict`, `scopeProjectVerdict`) |
| C08 | Nested project selection, ownership, boundary binding and layout | IMPL | `ComponentBasedDesign` ownership and `Layer` | +: 3 nested units with kinds, then structure, boundary and layers accepted. -: copied boundary, wrong side, missing child contract, composite owning adapters, missing child metadata, wrong child kind. | fixture `nested-project`. checker-derived. | `covered` by Task 05 (binding cases: correct, wrong side, copied, missing name, composite adapters, missing child metadata, wrong child kind) |
| C09 | Attachment wiring and the two declared child contracts | IMPL | `ComponentBasedDesign.Attachment` | +: `attach` returns 3, valid attachment and layers accepted. -: missing provided contract, same child, wrong value type, incompatible contract types, misplaced attachment. Compile-time: a wrong-typed value is a `tsc` error (`@ts-expect-error`). | fixture `attachment`. checker-derived. The same-child negative is not a distinct accept/reject observation (G-C5). The compile-time negative is observed only by the `typecheck` step (CI3). | `covered` by Task 05; G-C3 and G-C5 closed; the result of `attach` is observed (`attachReturn`, `attachDelivers`) |
| C10 | Structure check requires complete facade forwarding and rejects misplaced source | IMPL | `boundaryEntries`, facade prose | +: clean structure. -: missing forward, shadowed contract, 3 misplaced-source classes (hidden boundary file, test file in source, `.js` in adapters). | fixture `structure`. checker-derived. | `covered` by Task 05 (hidden boundary file, test file in source, `.js` in adapters, incomplete and shadowed facade are separate classes) |
| C11 | Root `npm run cbd:*` places and registers top-level and nested workspaces | IMPL | **Missing requirement**; the expectation lives in the aggregate fixture point | +: 4 creations register ordered paths with metadata, parent dependencies unchanged. -: 3 invalid adds leave the manifest unchanged. | fixture `root-registration`. cli-observed. Expected exit status now exactly 1 (SC1). | `covered-interim`, spec gap G-C1 |
| C12 | Registration accepts another source root and package prefix | IMPL | **Missing requirement** | +: registered path and package name use the supplied root and prefix. | fixture `custom-registration`. cli-observed. | `covered-interim`, spec gap G-C1 |
| C13 | Package is a private local workspace exporting only its facade | PUBLIC-OUTPUT | **Missing requirement** | +: name, private, lock link, installed path. -: internal subpath fails with `ERR_PACKAGE_PATH_NOT_EXPORTED`. | fixture `package-facade`. cli-observed (file and module-resolution reads). | `covered-interim`, spec gap G-C1 |

CBD verification infrastructure at `HEAD`: `tools/obligation-plan.ts`, `tools/write-lock.ts` and the committed lock workflow. They are deleted in the worktree and not replaced one for one.

## Code-quality baseline tests

### Framework tests of the local adapter, catalog and lock

| ID | Baseline check | Class | Equivalent behavior the shared tool must cover before retirement | Status |
| --- | --- | --- | --- | --- |
| Q01 | A built-in rule binds with no plugin; evidence records version, plugin set and config digest | FRAMEWORK | Version pin, config digest and plugin identity in evidence | `retire-after` Task 04 |
| Q02 | A plugin rule binds and records the plugin digest | FRAMEWORK | Plugin identity and digest in evidence | `retire-after` Task 04 |
| Q03 | Six rejected configurations: two rules, a different rule, a warning, a default category on, an unsupported key, an unresolved plugin | FRAMEWORK | The generated config enables exactly the selected rules at error level; an unconfirmed tool or plugin is nonpassing | `retire-after` Task 04 |
| Q04 | Source-set admission: empty, duplicate, absolute path, missing, non-JS, suppressed, parse error, ignored file | FRAMEWORK | Exactly the selected files are linted; inline overrides, parse errors and ignored files are nonpassing | `retire-after` Task 04 |
| Q05 | An absolute local executable path is required and found | FRAMEWORK | Tool location | `retire-after` Task 04 |
| Q06 | Plan corroborates, challenges and detects stale bindings with a reviewable lock (HEAD only) | FRAMEWORK | Replaced by the canonical workflow and `proof-obligations.lock` | `retire-after` Task 07 |
| Q07 | Obligation identities are unique | FRAMEWORK | Catalog integrity; vanishes with the catalog | `retire-after` Task 04 |
| Q08 | Every claim is bound to at least one rule. The test hard-codes three claims and omits the fourth claim, `ConformingConstructs`, so an unbound claim would not be detected. | IMPL contract | Every spec requirement has an observing rule | `open` (G-Q1) |
| Q09 | Every plugin rule is bound, and every bound plugin rule exists | IMPL contract | No shipped rule without a spec requirement; no requirement names a missing rule | `open` (G-Q1) |
| Q10 | The README documents every bound rule | documentation | Documentation consistency, not product behavior | `open` (G-Q3) |
| Q11 | The committed lock matches the library plan; each rule has a dedicated config (HEAD only) | FRAMEWORK | Replaced by workflow state and adapter-generated per-rule configs | `retire-after` Tasks 04 and 07 |
| Q12 | Controls: every rule binding corroborated on a compliant fixture and challenged on a violating one, with a run report (HEAD only; 16 rule bindings) | FRAMEWORK + IMPL | One clean and one violating fixture across all bound rules | `covered-interim`, witness-only (G-Q2) |
| Q29 | Every rule is configured alone (worktree only) | FRAMEWORK | The generated config enables exactly one rule | `retire-after` Task 04 |
| Q30 | Every witness occurs exactly once in the violating fixture (worktree only) | FRAMEWORK | Fixture integrity for `ruleContract`; disappears with handwritten fixtures | `retire-after` Task 04 |
| Q31 | The binding module groups required rule witnesses under their selected claims (worktree only). It asserts each obligation is an implementation obligation, has the right claim identity, has one required verifier per grouped rule and lists the plugin entry among its subject files. | FRAMEWORK | Binding-plan shape | `retire-after` Task 07 |

### Plugin behavior tests (IMPL)

Q20, Q23 and Q24 are working-tree additions absent from `HEAD`. Q15 has two extra statements in the worktree (see Q15). Replacement for all rows is `open`: the current `ruleContract` checks one fixture pair per rule and requires only that the witness line is diagnosed. The handwritten tests may be removed only after case-level replacements pass.

| ID | Baseline check | Rules | Positive and negative observations |
| --- | --- | --- | --- |
| Q13 | Type aliases, functions and library or built-in class use pass | `no-classes`, `no-interfaces`, `no-enums`, `no-module-declarations` | +: no diagnostic on a source mixing aliases, factories and `new Base()` |
| Q14 | Local class, interface, enum and namespace rejected anywhere | same four | -: 6 diagnostics in one source (3 class: declaration, class expression, nested class; interface; enum; namespace), each with line and guidance text |
| Q15 | Classes and interfaces in an external or Node built-in contract are exempt | `no-classes`, `no-interfaces`, `no-enums`, `no-module-declarations` | +: HEAD source has 6 exempt shapes (3 classes extending an external, Node built-in or qualified base; 1 interface extending an external; `declare module` and `declare global` augmentations with an inner interface). The worktree adds 2 more (`declare global { namespace NodeJS ... }`, `declare module 'ext-lib' { namespace Inner ... }`), 8 in total. |
| Q16 | Standard globals, local modules and unrelated declarations are not external | same | -: 6 diagnostics (classes `Failure` and `Unrelated`; interfaces `Fresh`, `Plain` and the interface inside the local module augmentation; the namespace or module of the local augmentation) |
| Q17 | `internalPackages` makes a workspace import local | `no-classes` | +: an external-looking specifier passes by default. -: the same source fails when the prefix is internal |
| Q18 | `for...of`, `const`, expressions and non-array mutators pass | `no-loops`, `no-let`, `no-var`, `no-reassignment`, `no-mutation` | +: clean idioms including `Map.set`. `set` is not in the mutator list, so this does not exercise receiver-type dependence. No baseline observation has a non-array receiver for `push`, `pop` and the like (G-Q4). |
| Q19 | Loops other than `for...of`, `let`, `var`, reassignment and mutation rejected with replacements | five rules | -: 4 loop kinds, 2 `let`, `var`, 3 reassignments, 2 property writes, `delete`, 2 array mutator calls, each with line and guidance text. The array mutator calls are classified by method name only. |
| Q20 | `for...of` and `for...in` headers that assign existing targets | `no-reassignment`, `no-mutation` | -: header assigns a variable (reassignment) or a property (mutation); a header that declares a new binding passes |
| Q21 | `this`, `throw`, `try`, `any`, assertions and mutable shapes rejected with replacements | `no-this`, `no-throw`, `no-try`, `no-any`, `consistent-type-assertions`, `readonly-types` | -: mutable members, arrays, tuples, mapped types, Set and Map, `any`, 2 assertion forms, `this`, `throw`, `try` |
| Q22 | Readonly shapes, `unknown`, `satisfies` and `as const` pass; external contracts exempt | six rules | +: allowed forms and exempt external contract class and interface |
| Q23 | `var` rejected except in an ambient augmentation | `no-var` | +: ambient `declare global` and `declare module` forms. -: `var` in a function and an exported `var` |
| Q24 | Mutation screen: static spelling and ignored keys (hand-authored seeded fast-check test) | `no-mutation` | +/-: a seeded fast-check property (seed 7381, 20 runs) samples 9 mutator names x dot or string-literal form x 31 receiver suffixes. It samples and does not guarantee all 18 name and form combinations. Dynamic keys and `slice` are ignored. This evidence is hand-authored and bound through `nativeNodeTests` (native-alias). |
| Q25 | One logical statement per non-function block: multiline call, ASI, empty block, arrow body pass | `single-statement-blocks` | + |
| Q26 | Nested blocks reject two statements even on one line or by ASI | same | - |
| Q27 | Switch blocks count statements across cases | same | - |
| Q28 | Braced compound statements rejected as the sole statement of a block | same | - |

## Interim framework and support, not baseline behavior

| ID | Item | Class | Disposition |
| --- | --- | --- | --- |
| W01 | `packages/code-quality/src/adapter/*`, `src/verifier/*`, `src/bindings/*` (adapter, rule-contract verifier, source-conformance verifier, catalog, config helpers) | FRAMEWORK | Removed under Tasks 04 and 07 |
| W02 | `tests/verifier.test.ts`, 5 tests of `ruleContract` (accepted, witness missed, clean diagnosed, invalid witness, unverifiable evidence) | FRAMEWORK | Retire after Task 04 shared tests cover the same negative cases |
| W03 | `packages/cbd/adapters/*` (scenario runner, scenario data, observation functions, scaffold inventory and rejection observers, domain helper) | FRAMEWORK | Removed under Task 07 after Tasks 02, 03 and 05 |
| W04 | `cbd.refinement.ts` and `rules.refinement.ts` bindings. `rules.refinement.ts` binds `FT-MUTATION` through `nativeNodeTests` (native-alias, counted in the 21 checks). | binding | Kept as bindings in reduced form; the native alias is removed |
| W05 | `lintScreen` (`CleanLintScreen`, `lintRequirements`, internal prefixes) | IMPL contract | Interim static check of 22 CBD source files (`src` 11, `tools` 1, `adapters` 9, `refinements` 1) with 16 rules and effective options; shared lint verifier in Task 04. A test of the lint screen itself does not exist apart from W08. |
| W06 | Transient `verifier.test.ts` test: a fake CLI produces the wrong path inventory and the local verifier refutes it | FRAMEWORK | Hermetic ancestor of probe P1. Replaced by P1 and Task 03 shared tests |
| W07 | Transient `verifier.test.ts` test: a fake CLI writes despite the expected failure status and the verifier refutes it | FRAMEWORK | Ancestor of probe P2. Replaced by P2 and Task 03 shared tests |
| W08 | `tests/verifier.test.ts`, 3 tests of the source screen (config generated without the project config, `.uv` policy edit changes the lint run, unsupported or empty policy, invalid syntax or suppressed lint) | FRAMEWORK | Retire after Task 04 shared tests cover the same negative cases |
| W09 | Transient `architecture.test.ts`, `cli-workspace.test.ts` and `cli-fixture.ts` (earlier relocation of C01-C13 before conversion to fixtures) | superseded | Rows C01-C13 carry their disposition; the sources are kept as evidence |
| S01 | `tests/support/fixtures/compliant.ts` (5 lines) and `violating.ts` (15 lines, one witness per rule) | FRAMEWORK fixtures | Disappear with handwritten fixtures in Task 04 (replaced by spec-derived cases) |
| S02 | `tests/support/project.ts` helpers (`createProject`, `bound`, `observe`, `reported`) | FRAMEWORK support | Retire with the handwritten tests that use them (Task 04) |

## CI gate steps and package scripts

| ID | Step | At `HEAD` | In the worktree | Disposition |
| --- | --- | --- | --- | --- |
| CI1 | `validate:spec` for both packages (syntax, linkage, formation) | `unvibe-validate --root ...` with the old package | `unvibe validate --semantics` with explicit entries | Kept as the formation step; formation is not a conformance check |
| CI2 | cbd `npm test` and code-quality `npm test` | cbd ran `node --test` on one file; code-quality ran its `node --test` suite | cbd `test` is an alias for `npm run verify`; the cbd step was removed from the gate; code-quality still ran its Node tests | The code-quality step ends with Q01-Q31; the cbd alias is retired in Task 07 |
| CI3 | `typecheck` | **Not in the gate at HEAD for either package.** cbd's `tsconfig` included `tests/**`, so the `@ts-expect-error` compile-time negative in C09 was typechecked only by a manual `npm run typecheck`. | `typecheck --workspace @host-project/cbd` added to the gate. It checks `adapters/**`, which holds the `@ts-expect-error` in `architecture-observations.ts`. code-quality typecheck is in neither state. | **Correction of G-C3:** deleting `adapters` in Task 07 drops the only gated compile-time negative unless a replacement exists |
| CI4 | Test inventory map (`check-test-inventory.mjs`) | lists `scaffold-cbd.test.ts` | lists `verifier.test.ts`, adds `proof-obligations.lock` as an allowed root entry | The map shrinks as tests are removed (Task 07) |
| CI5 | Root `npm run verify` and its state file | none | added to the gate; state at `proof-obligations.lock` | Canonical workflow step; kept |

## Implemented behavior with no baseline observation

Each row exists in the code but no baseline or interim check observes it. None is silently dropped: it is an open gap and must either be observed in the named task or be recorded as out of scope by a user decision.

| ID | Behavior (source) | Owner |
| --- | --- | --- |
| U01 | Dependency cycles, including type-only references (`cbd-rules.ts` `cycles`) | Task 05: observed in Task 05 (edge case `cycle`) |
| U02 | Opt-in application/domain: required directories and no domain-to-application edge (`applicationDomain`), and the generated unit's `--application-domain` path in `registerCbdTest` | Task 05: observed in Task 05 (`domainVerdict`, `domainUnitVerdict`, `rawScaffold`) |
| U03 | Layout: symlinks inside a selected unit, missing or non-physical source directory, missing composite child directory (`cbd-project.ts`) | Task 05: not observed (user decision): a symlink cannot be written as a file map |
| U04 | Cross-unit edge rules: library to owned source, layer to library, cross-unit edge to a private layer, descendant to ancestor facade, nested target outside its parent subtree (`forbiddenEdge`). Only `internal to facade within unit` is observed (C07). | Task 05: observed in Task 05 (`edgeVerdict`, `nestedVerdict`) |
| U05 | Same-unit layer direction table `sameOwner` (driving and driven may use boundary and internal; boundary and internal only themselves) | Task 05: observed in Task 05: all 16 ordered layer pairs |
| U06 | `add`: `.gitkeep` placeholders for empty directories, physical-source-directory check, parent validation (one registered parent, parent must be a composite), duplicate name and path rejection, package-name length limit and slug validation | Task 03 |
| U07 | Project selection errors: duplicate physical unit roots, unit scope with more than one unit, selected units with no TypeScript files, unmapped project source, no scaffold layer mapping, malformed project configuration (`cbd-project.ts`) | Task 05: observed in Task 05 (`selectionVerdict`: unknown kind, not a directory, unmapped source, no layer mapping, syntax error; `pairVerdict`: duplicate roots, unit scope with two units). Not observed: a selection with no TypeScript files and an invalid compiler option, which the checker accepts (recorded limit) |
| U08 | `registerCbdTest` with a string root rather than a URL | Task 05: not observed (user decision): `registerCbdTest` registers tests and has no accept or reject outcome |
| U09 | Rule option schema rejection (`additionalProperties: false`) for rules that accept `internalPackages` | Task 04 |
| U10 | Unprefixed Node built-in specifiers (`fs`, `events`) counted as external | Task 04 |
| U11 | `internalPackages` prefix matching by `startsWith` (a prefix without the trailing slash also matches sibling scopes) | Task 04, needs a decision |
| U12 | `internalPackages` for rules other than `no-classes` (only `no-classes` is observed, in Q17) | Task 04 |

## TypeScript information level of each observation

"AST only" means syntax with no program. "Options or resolution" means compiler options or module resolution without the checker. "Checker" means symbols, aliases or assignability from the type checker. The last column states what the current implementation observes where it differs from what the `.uv` claim states.

| Rows | AST only | Compiler options or module resolution | Checker (symbols, aliases, assignability) | Citation and note |
| --- | --- | --- | --- | --- |
| C06 value vs type-only boundary | yes: statements and modifiers | `verbatimModuleSyntax` setting | no | `cbd-boundary.ts` and `cbd-rules.ts:68`. No checker. |
| C05 generated `tsconfig`, wrapper import | wrapper import via AST | `tsc --showConfig` (configuration resolution) | no | observer in worktree only |
| C07, C08 owner and edge discovery | no | `ts.resolveModuleName` | no | `cbd-dependencies.ts:54`, `cbd-project.ts` program creation |
| C10 facade forwarding completeness, shadowed contract | export statements | module resolution of the re-export target | `getExportsOfModule`, `getAliasedSymbol` (shadowing) | `cbd-public-surface.ts:9-12,47-55` |
| C09 attachment contract lookup and assignability | no | no | `getExportsOfModule`, `getAliasedSymbol`, `getDeclaredTypeOfSymbol`, `isTypeAssignableTo` | `cbd-attachment-check.ts:20,39,88-91,99,105` |
| C09 compile-time wrong-type negative | no | no | the whole-program typecheck itself (`tsc`) | CI3 |
| Q13-Q16, Q22 external contract detection | yes: matches the local import specifier of the extended name within the file | no resolution | no | `contract.ts` `importedSources`. The plugin does not resolve a re-export chain, so a class extending a base re-exported through a relative module is treated as local. The `.uv` claim says "a symbol imported from an external library". Whether the claim needs resolution is untested (G-Q6). |
| Q14, Q18-Q21, Q23, Q25-Q28 | yes | no | no | plugin rules are AST-only |
| Q24 and G-Q4 semantic mutation | the name screen is AST-only | no | **yes for the semantic claim**: the receiver must be known to be an array | `bindings.ts` `noMutation` matches the method name and ignores the receiver type |

## Spec changes already made by the interim migration

| ID | Change | Where |
| --- | --- | --- |
| SC1 | Failure statuses tightened from "nonzero" to exactly 1: unknown command (C01), invalid argument and occupied cases (C03, C04) and invalid `add` (C11) | `rejectedScaffold` and `expectedFixtureObservations` in `cbd-typescript-scaffold.uv` |
| SC2 | FT-MUTATION re-bound from `ConformingConstructs` to the narrower `ConformingMutationScreen`; `ConformingNonMutationConstructs` added; the semantic `ConformingConstructs` requirement is no longer observed by any check | `functional-typescript.uv` |
| SC3 | Diagnostic text changed from "mutating array method" to "method ... matches an array mutator" | `bindings.ts`, Q19 |

## Evidence basis of the 21 canonical checks

| Basis | Checks | Count |
| --- | --- | --- |
| cli-observed with `.uv` oracle | `paths`, `workspacePaths`, `rejectedScaffold` | 3 |
| mixed: 7 cli-observed cases and 5 checker-derived cases (the 5 architecture fixtures) | `fixtureBehavior` | 1 |
| static | `lintScreen` | 1 |
| witness-only | 4 `FT-DECL-*`, 10 non-mutation constructs, `BLOCK-SINGLE` | 15 |
| native-alias | `FT-MUTATION` | 1 |
| **Total** | | **21** |

## Syntax screen versus semantic mutation

`ConformingMutationScreen` is the narrower, syntax-only requirement implemented by `host-project/no-mutation`: property writes, `delete`, and member calls whose static name is an array mutator. It does not know the receiver's type, so `queue.push(1)` on a non-array is diagnosed and `values[method]()` with a dynamic key is not. `ConformingConstructs` still contains the semantic requirement, and no interim binding claims it for `FT-MUTATION` (SC2). The semantic requirement is open (G-Q4). The screen's evidence is a hand-authored seeded fast-check Node test (Q24, native-alias) and a witness-only check, not a spec-derived check.

## Open gaps recorded by this inventory

| ID | Gap | Resolves in |
| --- | --- | --- |
| G-C1 | CLI command surface, workspace registration and package facade (C01, C11, C12, C13) have no requirement in `.uv`; expectations are an aggregate fixture point | Task 03 |
| G-C2 | Raw boundary content observed for 1 raw shape instead of 8; relative nested destination and absolute occupied destination not observed | Task 03 |
| G-C3 | The compile-time `attach` negative (`@ts-expect-error`) is observed only by the `typecheck` gate step on `adapters/**` (CI3); at HEAD the gate did not typecheck cbd at all. It is not workflow evidence | Task 05: closed |
| G-C4 | Architecture and attachment observations (C06-C10) are the CBD checker's own output, so they are not independent of the implementation under test | Task 05: closed |
| G-C5 | The same-child negative cannot distinguish a checker that accepts a same-child attachment: the fixture exposes `Input` only on the consumer and `Output` only on the producer, so with the same-child check removed the checker still rejects with `No provided contract` (probe P3d). A fixture where one child exposes both contracts is required | Task 05: closed |
| G-Q1 | No closure check that every spec requirement has a rule and every plugin rule has a spec requirement; Q08 omits `ConformingConstructs` | Task 04 |
| G-Q2 | Case-level plugin behavior (Q13-Q28: exemptions, ambient forms, positions, guidance text) has no replacement. `ruleContract` checks only one witness line | Task 04 |
| G-Q3 | README-to-catalog consistency (Q10) needs a decision whether it is retired, generated or kept | Task 07, user decision |
| G-Q4 | FT-MUTATION: the `.uv` observation is semantic mutation, only a syntactic screen is implemented, and no baseline observation has a non-array receiver | Tasks 04 and 05: the receiver type is observed by the compiler (`receiverFacts`); the plugin's behavior on it is the refuted claim `receiverTypedMutation`, for Task 07 |
| G-Q5 | Diagnostic message and replacement text is asserted by the baseline but not modeled in `.uv` | Task 04, decision on whether it is a requirement |
| G-Q6 | Whether external-contract detection must resolve re-export chains (Q15, Q16, Q22) is not stated or tested | Task 04 |
| G-O1 | Observer defects can hide implementation defects: with the tree comparison disabled the rejected-CLI probe is accepted (probe P3c) | Tasks 02 and 03 |

## Red probes

`host-project-red-probes.mjs` copies the worktree into a temporary directory (sources, bindings and specs; `node_modules` entries are symlinked except `@host-project`), applies one mutation at a time **in the copy**, runs the canonical verifier there and compares it with an unmutated control run. The original worktree is never written; the script records its digest before and after and fails on any difference. Output is kept in [`SPEC-DRIVEN-VERIFICATION-PROBES.json`](SPEC-DRIVEN-VERIFICATION-PROBES.json), with its SHA-256 in the acceptance record. Each probe states the exact differing observation (key, expected, actual) and asserts it.

| Probe | What it tests | Mutation in the copy | Asserted outcome |
| --- | --- | --- | --- |
| P1 | wrong scaffold output | scaffold also writes `stray.txt` | `paths` and `workspacePaths` refuted; actual path set contains `stray.txt`, expected does not |
| P2 | rejected CLI that writes (occupied destination) | writes `<destination>.partial` before refusing | `rejectedScaffold` refuted at an `occupied-*` case; `unchanged` expected true, actual false; status unchanged |
| P2b | rejected CLI that writes (argument rejection) | writes a file at the start of `scaffold` before argument validation | `rejectedScaffold` refuted at the first case (`no-arguments`); `unchanged` expected true, actual false |
| P3 | bad attachment observation (assignability) | assignability check always true | `fixtureBehavior` refuted at `attachment`; `incompatibleContracts` and `wrongValueType` expected as rejections, actual `returned` |
| P3b | corrupted observer classification | `classifyDiagnostic` returns `unclassified` | `fixtureBehavior` refuted; a diagnostic key expected a class, actual `unclassified` |
| P3c | observer blind spot | P2b implementation defect plus the rejection observer's tree comparison forced true | **accepted** (false acceptance). Recorded as the known limit G-O1 |
| P3d | same-child blind spot | same-child check removed | `fixtureBehavior` refuted at `attachment` only because `sameChild` changes from `same-child` to `missing-provided-contract`; the checker still rejects (G-C5) |
| P4 | plugin misses a required diagnostic | `host-project/no-let` never reports | `FT-LET` refuted with `The rule did not diagnose the witness`; the 9 other checks of that obligation pass |

Probes P1 to P4 test the implementation under verification. P3b and P3c test the observation layer.
