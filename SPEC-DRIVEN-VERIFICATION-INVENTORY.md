# Task 01 inventory: HostProject CBD and code-quality verification coverage

Frozen inputs for [SPEC-DRIVEN-VERIFICATION-PLAN.md](SPEC-DRIVEN-VERIFICATION-PLAN.md). This is a coverage inventory, not an acceptance of any replacement. "Interim" means a local HostProject observer or test that exists in the worktree today and is expected to disappear under Tasks 02–07.

## Baseline identity

| Item | Value |
| --- | --- |
| HostProject worktree | `/var/home/oksanto93/Documents/git/host-project/app/.agents/git-worktrees/datavault-provisioning-activation` |
| Committed baseline (`HEAD`) | `1d0e531`. CBD has one Node test file; code-quality has Node tests plus a committed `proof-obligations.lock`. |
| Uncommitted worktree | 62 changed files under `packages/cbd` and `packages/code-quality`, plus root CI and lock changes. All uncommitted work is treated as interim migration work. |
| Content digest | `6b7cb520cb712795145e6a4a3b0b1a9969580017b0587c9d37308e2c1bc22fc9` is SHA-256 over the sorted per-file SHA-256 lines of all non-`node_modules` files in `packages/cbd` and `packages/code-quality`, then `proof-obligations.lock`, root `package.json`, `.github/scripts/test-gate.sh`, `.github/scripts/check-test-inventory.mjs`. |
| Published tools in worktree | `@archeonis/unvibe-verification@0.13.0`, `@archeonis/unvibe-cli@0.3.3`. |
| Current canonical run | `npm run verify`: accepted, 9 obligations, 21 checks. These are interim local checks, not the end state. |

## Classification

- **IMPL** tests behavior of HostProject's own CBD or lint-plugin implementation. Its coverage must be preserved.
- **FRAMEWORK** tests HostProject's local verification adapter, catalog, lock or workflow. It is not product behavior and may be retired only after the shared tool covers the equivalent admission and negative behavior, or the loss is recorded here.
- **PUBLIC-OUTPUT** is emitted by the scaffold for consumers. It stays product behavior; it is not a test of the CBD package.
- `Needs TS type info` marks observations that cannot be obtained by reading files or by an untyped AST. They need compiler symbols, aliases or assignability.

Replacement status values: `covered-interim` (an interim local verifier observes it), `reduced` (interim coverage is narrower than the baseline), `open` (no `.uv`-driven replacement yet), `retire-after` (framework infrastructure to retire after shared coverage).

## CBD baseline tests (`packages/cbd/tests/scaffold-cbd.test.ts` at `HEAD`)

The current worktree has deleted this file and replaced it with `.uv` data plus local observers under `packages/cbd/adapters`.

| ID | Baseline check | Class | `.uv` claim, or missing requirement | Target | Distinct positive and negative observations | Interim replacement | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| C01 | CLI lists both subcommands and rejects an unknown command without changing files | IMPL | **Missing requirement.** No `.uv` prose or claim states the command surface. | `tools/cbd.ts` | +: `--help` status 0 and lists `scaffold` and `add`. −: unknown command status nonzero and cwd empty. | fixture `cli-dispatch` observed by `fixtureBehavior`. | `covered-interim`, spec gap |
| C02 | Scaffold raw units for 4 kinds × application/domain on/off, including one nested destination with a space | IMPL | `CbdTypeScriptScaffold.paths` and `sourcePaths` | `tools/cbd.ts` | +: exact relative inventory for each of 8 shapes, no writes outside the destination. +: every boundary file is type-only and `index.ts` forwards both sides. −: a wrong tree. | `paths` (finite 8-case inventory). Boundary content only in `raw-spaced-path` (1 composite shape) and 2 workspace shapes. | `reduced`: **boundary content for raw shapes was 8 shapes, now 1**; relative nested path under an existing parent is not observed. |
| C03 | Invalid arguments and a missing parent create nothing | IMPL | `rejectedScaffold` (`.uv` expects status 1 and unchanged tree) | `tools/cbd.ts` | +: 7 rejection cases leave tree unchanged. −: any write or wrong status. Baseline accepted any nonzero status; the `.uv` point is stricter (exactly 1). | `rejectedScaffold` | `covered-interim` |
| C04 | Occupied destination directory or file is not overwritten, raw and workspace | IMPL | `rejectedScaffold` | `tools/cbd.ts` | +: 4 cases keep directory and file bytes and tree. −: overwrite or partial write. Baseline used absolute destination paths. | `rejectedScaffold` uses relative destinations. | `reduced`: absolute occupied paths not observed |
| C05 | Workspace scaffold for `component` and `composite-connector`: layout, manifest, `tsconfig`, wrapper | IMPL | `workspacePaths`, metadata fields (partly in `.uv`) | `tools/cbd.ts` | +: exact inventory, name, private, version, metadata, test script, shared dependency, wrapper import and compiler sources. −: root manifest unchanged and no registration. | `workspacePaths` (8 shapes) plus fixtures `workspace-component` and `workspace-composite` | `covered-interim`. Needs the TypeScript compiler's `--showConfig` and a source-level wrapper import check. |
| C06 | Generated unit test rejects a value in its own boundary and missing metadata | PUBLIC-OUTPUT + IMPL | `ComponentBasedDesign.boundaryContainsOnlyTypeDefinitions` | `tools/cbd.ts`, `src` architecture checks | +: clean unit passes. −: added `export const` makes npm test fail and the diagnostic identifies the file. −: missing `cbd` metadata fails with an identifying diagnostic. | fixture `unit-boundary`. The oracle is the CBD checker under test. | `covered-interim`. **Needs TS type info:** value versus type-only distinction. |
| C07 | Composite workspace checks its own files and defers child units | IMPL | `workspacePaths` prose (child deferral); no executable claim | `src` checks | +: broken child source is deferred. −: forbidden `internal` to facade edge in the composite's own source fails. | fixture `composite-scope` | `covered-interim`. **Needs TS type info:** import resolution. |
| C08 | Nested project selection, ownership, boundary binding and layout | IMPL | `ComponentBasedDesign` ownership and `Layer` types | `src` checks | +: 3 nested units with kinds discovered, structure, boundary and layers accepted. −: copied boundary, wrong side, missing child contract, composite owning adapters, missing child metadata, wrong child kind. | fixture `nested-project` | `covered-interim`. **Needs TS type info:** alias resolution for re-exported contracts. |
| C09 | Attachment wiring and the two declared child contracts | IMPL | `ComponentBasedDesign.Attachment` | `src` (`attach`, attachment check) | +: `attach` returns the consumer result 3, and valid attachment and layers accepted. −: missing provided contract, same child, wrong value type, incompatible contract types, misplaced attachment. **Compile-time:** a value of the wrong type is a `tsc` error (`@ts-expect-error`). | fixture `attachment`. The compile-time negative is a `tsc` typecheck assertion inside local adapter code, not evidence recorded by the workflow. | `covered-interim` except the compile-time negative (`open`). **Needs TS type info:** assignability and symbol resolution. |
| C10 | Structure check requires complete facade forwarding and rejects misplaced source | IMPL | `boundaryEntries`, facade prose in `.uv` | `src` checks | +: clean structure. −: missing forward, shadowed contract, and 3 misplaced-source classes (hidden boundary file, test file in source, JS in adapters). | fixture `structure` | `covered-interim`. **Needs TS type info:** symbol shadowing. |
| C11 | Root `npm run cbd:*` places and registers top-level and nested workspaces | IMPL | **Missing requirement.** `.uv` only says npm membership is separate. The expectation lives in the aggregate fixture point. | `tools/cbd.ts` `add` | +: 4 creations register ordered paths with metadata, parent dependencies unchanged. −: 3 invalid adds leave the manifest unchanged. | fixture `root-registration` | `covered-interim`, spec gap |
| C12 | Registration accepts another source root and package prefix | IMPL | **Missing requirement** | `tools/cbd.ts` `add` | +: path and package name use the supplied root and prefix. | fixture `custom-registration` | `covered-interim`, spec gap |
| C13 | Package is a private local workspace exporting only its facade | PUBLIC-OUTPUT | **Missing requirement** | `package.json`, lockfile, install layout | +: name, private, lock link, installed path. −: internal subpath resolution fails with `ERR_PACKAGE_PATH_NOT_EXPORTED`. | fixture `package-facade` | `covered-interim`, spec gap |

CBD verification infrastructure at `HEAD`, not product behavior: `tools/obligation-plan.ts`, `tools/write-lock.ts` and the committed lock workflow. These are deleted in the worktree and not replaced one-for-one.

## Code-quality baseline tests (`packages/code-quality/tests` at `HEAD`)

### Framework tests of the local adapter, catalog and lock

| ID | Baseline check | Class | Equivalent behavior the shared tool must cover before retirement | Status |
| --- | --- | --- | --- | --- |
| Q01 | A built-in rule binds with no plugin; evidence records version, plugin set and config digest | FRAMEWORK | Version pin, config digest and plugin identity in evidence | `retire-after` Task 04 |
| Q02 | A plugin rule binds and records the plugin digest | FRAMEWORK | Plugin identity and digest in evidence | `retire-after` Task 04 |
| Q03 | Six rejected configurations: two rules, a different rule, a warning, a default category on, an unsupported key, an unresolved plugin | FRAMEWORK | The generated config enables exactly the selected rules at error level and rejects tool or plugin that cannot be confirmed | `retire-after` Task 04 |
| Q04 | Source-set admission: empty, duplicate, absolute path, missing, non-JS, suppressed, parse error, ignored file | FRAMEWORK | Exactly the selected files are linted, inline overrides, parse errors and ignored files are nonpassing | `retire-after` Task 04 |
| Q05 | Absolute local executable path is required and found | FRAMEWORK | Tool location | `retire-after` Task 04 |
| Q06 | Plan corroborates, challenges and detects stale bindings with a reviewable lock | FRAMEWORK | Replaced by the canonical verify workflow and `proof-obligations.lock` | `retire-after` Task 07 |
| Q07 | Obligation identities are unique | FRAMEWORK | Catalog integrity, vanishes with the catalog | `retire-after` Task 04 |
| Q08 | Every `.uv` claim is bound to at least one rule | IMPL contract | Every spec requirement has an observing rule | `open`: needs a closure check over spec requirements and bindings (G-Q1) |
| Q09 | Every plugin rule is bound, and every bound plugin rule exists | IMPL contract | No shipped rule exists without a spec requirement, and no requirement names a missing rule | `open` (G-Q1) |
| Q10 | The README documents every bound rule | documentation | Documentation consistency, not product behavior | `open`: disposition needs a user decision (G-Q3) |
| Q11 | The committed lock matches the library plan; each rule has a dedicated config | FRAMEWORK | Replaced by workflow state and per-rule configs generated by the adapter | `retire-after` Task 04 and 07 |
| Q12 | Controls: all rule bindings corroborated on a compliant fixture and challenged on a violating one, with a run report | FRAMEWORK + IMPL | One clean and one violating fixture across all bound rules, each rule diagnosing its witness | `covered-interim` (`rule` witness checks), reduced to witness line only (G-Q2) |

### Plugin behavior tests (IMPL)

Q20, Q23 and Q24 are working-tree additions absent from `HEAD`; the other rows are in the `HEAD` test files. Replacement for all rows is `open`: the current `ruleContract` checks one fixture pair per rule and only that the witness line is diagnosed. The handwritten tests still run in the worktree. They may be removed only after case-level replacements pass.

| ID | Baseline check | Rules | Positive and negative observations | Needs TS type info |
| --- | --- | --- | --- | --- |
| Q13 | Type aliases, functions and library or built-in class use pass | `no-classes`, `no-interfaces`, `no-enums`, `no-module-declarations` | +: no diagnostic on a source mixing aliases, factories and `new Base()` | no |
| Q14 | Local class, interface, enum, namespace rejected anywhere | same four | −: 7 positions with line and replacement guidance text, including a class expression and a nested class | no |
| Q15 | Classes and interfaces in an external or Node built-in contract are exempt | `no-classes`, `no-interfaces` | +: 7 exempt shapes: extends external, Node built-in, qualified name, interface extends external, ambient module and global augmentation | partly: import resolution to an external symbol |
| Q16 | Standard globals, local modules and unrelated declarations are not external | same | −: `extends Error`, local interface extension, unrelated class constructor parameter, local module augmentation | partly |
| Q17 | `internalPackages` makes a workspace import local | `no-classes` | +: external-looking specifier passes by default. −: same source fails when the prefix is internal | no |
| Q18 | `for...of`, `const`, expressions and non-array mutators pass | `no-loops`, `no-let`, `no-var`, `no-reassignment`, `no-mutation` | +: clean idioms including `Map.set` | needs receiver type for the `Map.set` versus array mutator distinction (current rule is syntactic) |
| Q19 | Loops other than `for...of`, `let`, `var`, reassignment and mutation rejected with replacements | five rules | −: 4 loop kinds, 2 `let`, `var`, 3 reassignments, 2 property writes, `delete`, 2 array mutator calls, each with line and guidance text | `items.push` and `items.sort` classification needs receiver type to be semantic; current rule is a name-based screen |
| Q20 | `for...of` and `for...in` headers that assign existing targets | `no-reassignment`, `no-mutation` | −: header assigns variable or property | no |
| Q21 | `this`, `throw`, `try`, `any`, assertions and mutable shapes rejected with replacements | `no-this`, `no-throw`, `no-try`, `no-any`, `consistent-type-assertions`, `readonly-types` | −: readonly members, arrays, tuples, mapped types, Set and Map, `any`, 2 assertion forms, `this`, `throw`, `try` | no (AST only) |
| Q22 | Readonly shapes, `unknown`, `satisfies`, `as const` pass; external contracts exempt | six rules | +: allowed forms and exempt external contract class and interface | partly |
| Q23 | `var` rejected except in an ambient augmentation (working-tree addition) | `no-var` built-in | +: ambient `declare global` and `declare module` forms. −: `var` in a function and an exported `var` | no |
| Q24 | Mutation screen observes both spellings and ignores non-static keys (working-tree addition, hand-authored fast-check test) | `no-mutation` | +/−: 9 mutator names × dot and string-literal member forms; dynamic keys and `slice` ignored | **yes for the semantic claim.** Only a syntax screen is verified (see below) |
| Q25 | Single logical statement per non-function block: passes with multiline call, ASI, empty block, arrow body | `single-statement-blocks` | + | no |
| Q26 | Nested blocks reject two statements even on one line or by ASI | same | − | no |
| Q27 | Switch blocks count statements across cases | same | − | no |
| Q28 | Braced compound statements rejected as sole statement | same | − | no |

## Interim verification added in the worktree (not baseline behavior)

| ID | Item | Class | Disposition |
| --- | --- | --- | --- |
| W01 | `packages/code-quality/src/adapter/*`, `src/verifier/*`, `src/bindings/*` (local adapter, rule-contract verifier, source-conformance verifier, catalog, config helpers) | FRAMEWORK | Removed under Tasks 04 and 07 |
| W02 | `packages/code-quality/tests/verifier.test.ts` (8 tests of the local verifiers) | FRAMEWORK | Retire after Task 04 shared tests cover its negative cases (witness missing, clean diagnosed, invalid witness, suppressed, absent, unknown rule, policy edit changes lint, unsupported or empty policy) |
| W03 | `packages/cbd/adapters/*` (scenario runner, scenario data, observation functions, scaffold inventory and rejection observers, domain helper) | FRAMEWORK | Removed under Task 07 after Tasks 02, 03 and 05 |
| W04 | `packages/cbd/refinements/cbd.refinement.ts` and `packages/code-quality/refinements/rules.refinement.ts` | binding | Kept as bindings in reduced form |
| W05 | `lintScreen` (`CleanLintScreen`, `lintRequirements`, internal prefixes) | IMPL contract | Interim: static check of 20 CBD source files with 16 rules and effective options. Shared lint verifier in Task 04 |

## Observation inventory for the current `fixtureBehavior` aggregate

`expectedFixtureObservations` in `cbd-typescript-scaffold.uv` is one aggregate point over 12 scenarios. The expected values are in `.uv`, but they are keyed by observation-label strings, not by named requirements. The 12 scenarios are `cli-dispatch`, `raw-spaced-path`, `root-registration`, `custom-registration`, `package-facade`, `workspace-component`, `workspace-composite`, `unit-boundary`, `composite-scope`, `nested-project`, `attachment`, `structure`. A failure reports the first failing scenario, not every violated requirement (G-C1).

## Open gaps recorded by this inventory

| ID | Gap | Resolves in |
| --- | --- | --- |
| G-C1 | CLI command surface, workspace registration and package facade have no prose requirement in `.uv`; expectations are an aggregate fixture point | Task 03 |
| G-C2 | Raw boundary content (type-only, forwarding) observed for 1 shape instead of 8; relative nested destination and absolute occupied destination not observed | Task 03 |
| G-C3 | Compile-time negative for `attach` (`@ts-expect-error`) is not workflow evidence | Task 05 |
| G-C4 | Architecture and attachment observations are produced by the CBD checker itself (`architectureChecks`), so they are not independent of the implementation under test | Task 05 |
| G-Q1 | No closure check that every spec requirement has a rule and every plugin rule has a spec requirement | Task 04 |
| G-Q2 | Case-level plugin behavior (Q13–Q28: exemptions, ambient forms, line positions, guidance text) has no replacement. `ruleContract` checks only one witness line | Task 04 |
| G-Q3 | README-to-catalog consistency (Q10): needs a decision whether it is retired, generated or kept | Task 07, user decision |
| G-Q4 | FT-MUTATION: the `.uv` observation is the semantic mutation (array receiver). Only a syntactic screen is implemented. The semantic requirement needs receiver type information (typed lint or compiler) | Task 04 and 05 |
| G-Q5 | Diagnostic message and replacement text is asserted by the baseline but not modeled in `.uv` | Task 04, decision on whether it is a requirement |

## Syntax screen versus semantic mutation

`ConformingMutationScreen` is the narrower, syntax-only requirement implemented by `host-project/no-mutation`: property writes, `delete`, and member calls whose static name is an array mutator. It does not know the receiver's type, so `queue.push(1)` on a non-array can be diagnosed and `values[method]()` with a dynamic key cannot. `ConformingConstructs` still contains the semantic requirement, and the interim bindings no longer claim it for `FT-MUTATION`. The semantic requirement is open (G-Q4). The screen's only evidence is a hand-authored fast-check Node test (Q24), not a spec-derived check.

## Red probes

`node scripts/host-project-red-probes.mjs <worktree>` mutates one implementation file at a time, runs the canonical verifier and restores the file and state. For each probe the unmutated control is accepted and the mutated run is refuted.

| Probe | Mutation | Obligation | Observed result |
| --- | --- | --- | --- |
| P1 wrong scaffold output | scaffold writes a stray file | `paths`, `workspacePaths` | `refuted`, example observed a different point |
| P2 rejected CLI that writes | scaffold writes `<destination>.partial` before refusing | `rejectedScaffold` | `refuted` at an `occupied-*` case |
| P3 bad architecture or attachment observation | attachment check no longer rejects the same child | `fixtureBehavior` | `refuted` at case `attachment` |
| P4 plugin misses a required diagnostic | `host-project/no-let` never reports | `FunctionalTypeScript.ConformingNonMutationConstructs`, check `FT-LET` | `refuted` (`The rule did not diagnose the witness`), 9 neighbor checks still pass |

The recorded run restored every mutated file and the worktree state digest was unchanged before and after.
