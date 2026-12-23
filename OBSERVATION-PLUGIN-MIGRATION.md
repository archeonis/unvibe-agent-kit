# Observation plugin migration inventory

The baseline is `77d0a89`. The plugin receives an observation request and returns typed evidence. The kernel applies the selected contract. Retained entry points keep their current outcome and evidence categories through compatibility bindings.

| Current Verification entry point | Destination | Regression evidence |
| --- | --- | --- |
| `typescript` facts and calls | TypeScript plugin and compatibility bindings | `typescript.test.ts` |
| `archunit` | Scoped TypeScript dependency observations and canonical static rules | `typescript-policy-scenario.mjs`, `typescript-policy.test.ts` |
| `oxlint`, `oxlint-policy`, `bindOxlint` | TypeScript syntax observations and direct .uv rules with exact finding fixtures | `typescript-policy-scenario.mjs`, `typescript-policy.test.ts` |
| `cli-observer`, `cli-session` | CLI plugin with one-shot and stateful observations | `cli-observer.test.ts`, `cli-session.test.ts`, `cli-session-closure.test.ts` |
| `bindNodeTest`, `nativeNodeTests` | Node test observations with existing named selection | `native-bindings.test.ts` |
| `examples`, `property`, `model` | Kernel evaluation and replay over observations, plus optional sampling | `observation-pipeline.test.ts`, `generated-verifiers.test.ts`, `spec-driven-sampling.test.ts` |
| `judge`, `pi-judge` | Replaced by the standalone Pi observer and a `.uv` predicate | `packages/plugin-pi-judge/tests`, shared CLI and tarball scenario |
| `pinnedArtifact` and trusted Node acquisition | Node runtime observations with existing receipt and coverage semantics | `refinement-verification.test.ts`, `node-acquisition.test.ts` |
| Manual `check`, `challenge`, `semanticVerifier`, planning and lock APIs | Existing kernel utilities and pure specification evaluation | `challenge.test.ts`, `binding-plan.test.ts`, `verifier-state.test.ts`, CLI request tests |

The CLI and packed-consumer gates also exercise public package entry points. Migration is complete when the old and new paths agree on applicable positive, negative, and unavailable controls, and a new static rule runs after editing only the consumer's `.uv` source.

## Task graph and acceptance

| Task | Depends on | Acceptance check |
| --- | --- | --- |
| T0 Inventory | | The table above maps the retained interfaces to an observation provider or kernel utility and names a regression test for each family. |
| T1 Package and load the observation API | T0 | A separate npm package defines manifests, sessions and row transport. The CLI rejects incompatible API versions, wrong payload types and locations outside the selection. Listing works with a plugin entry that would throw on import. |
| T2 Form the Unvibe library and rule evaluator | T1 | The strict formation audit includes the observation modules. The kernel checks argument and row membership, evaluates row and set predicates and records incomplete evidence separately from refutations. |
| T3 Implement TypeScript observations | T1, T2 | The TypeScript scenario checks an alias through a re-export, type-only imports, an unresolved import, syntax kinds and tokens, a numerical cohesion threshold and the difference between array and custom `push`. |
| T4 Route execution observations | T1, T2 | The same CLI-session, Node and existing example, property and model regressions run. The plugin scenario verifies one scratch session across commands and flips an actual named Node assertion. The pinned-artifact suite checks receipt and drift handling. |
| T5 Route static and qualitative observations | T1, T2, T3 | TypeScript observations refute the migrated lint and dependency rules on independent source mutations. The Pi fixture checks missing authorization, validates a cited result with a local SDK stub and makes a recorded check stale by changing only a setup helper. The TypeScript acceptance scenario replaces the retired tool-specific regressions. Pi retains its transport regressions in the plugin package. |
| T6 Add a rule in Unvibe | T3 | After the baseline run, the scenario adds a new declaration and rule in the same `.uv` file. No plugin, source or TypeScript configuration changes. The new rule accepts a multi-line statement with ASI and refutes two statements on one physical line or on ASI-separated lines. Listing reports stale evidence without modifying the lock. |
| T7 Verify distribution and regressions | T4, T5, T6 | Run the strict formation and no-skip workspace gates. Install only local npm archives in a clean consumer, check optional tools and concrete plugins stay absent from its core install, then install the plugins and rerun the scenarios alongside the PBT and MBT clean-consumer checks. |

The retained compatibility bindings preserve their entry points and evidence shapes. The standalone Judge entries were retired when the Pi plugin took over transport and evidence collection. PBT and MBT keep result evaluation, coverage and replay in the kernel. Trusted pinned-artifact acquisition keeps worker and receipt validation in its in-process provider. The new TypeScript dependency observer handles static ECMAScript imports and re-exports. The standalone ArchUnitTS and Oxlint adapters and the separate Oxlint observation plugin are retired. The logical-statement capability covers `if` branches and iteration bodies and uses the compiler's direct statement count. The cohesion predicate can choose any threshold over pairs of direct statements that read a shared variable or parameter.

## Static rule replacement

| Rule or contract | TypeScript observation and Unvibe policy | Discrimination in `scripts/typescript-policy-scenario.mjs` |
| --- | --- | --- |
| Disallow `debugger`, explicit `any`, or a named identifier | `typescript.ast`, `typescript.keywords`, `typescript.identifiers` and row predicates | Independent source mutations for each construct |
| Disallow an exact import specifier | `typescript.imports` and a string predicate | Unresolved and type-only literal matches, trailing-space control, unsupported dynamic import |
| Restrict dependency direction | `typescript.projectDependencies`, `Dependency.Scope` and a target predicate | Complete clean graph, forbidden empty re-export, unresolved or unselected target, unmatched source scope, new preferred resolution |
| Configure a parameter threshold or disallow a named direct call | `typescript.functions`, `typescript.directCalls` and predicates over the observed facts | Policy-only threshold change, independent function and member-call controls |
| Verify clean and violating witnesses with exact findings | Per-rule source selection, expected finding lists and messages declared in `.uv` | Missing finding, unexpected finding, wrong message, and two occurrences on one source line |

The TypeScript observer resolves local targets for architecture. The literal-import observer reads syntax without resolving the imported package. The kernel evaluates both sets of observations and applies the same `.uv` predicate to production files and selected rule fixtures.

Oxlint launcher/configuration conformance and tests of third-party JavaScript
lint engines are retired with those engines. The `.uv` fixtures exercise the
replacement policies, including missed, extra and mislocated findings, across
real source files. The dependency observer uses TypeScript's module resolution
and admits in-scope aliases. Its scoped mode inspects imports from the selected
source layer and fails on unresolved or out-of-selection targets. A transient
substitution of selected source bytes aborts the evidence update.
