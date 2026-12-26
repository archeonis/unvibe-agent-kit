# H01 release inventory

Paths and line numbers refer to the release commits in [baseline-pins.json](baseline-pins.json). The fixture column names the corresponding source test or an open baseline gap. Matching a source fixture does not establish a registry run.

## Package entry points and extension points

| Package | Public entry points | Fixture or gap | Successor task |
| --- | --- | --- | --- |
| `@archeonis/unvibe-agents` | `skills/`, `runtime/`, `.claude-plugin/plugin.json`, `plugin.json`, `compatibility.json`, `README.md` | scripts/codex-pack.test.mjs. Gap: installed Pi/Claude delegation launch. | U03 |
| `@archeonis/unvibe-cli` | `unvibe` | scripts/library-pack.test.mjs | U01–U03 |
| `@archeonis/unvibe-kernel` | `.`, `./typescript`, `./model`, `./property`, `./examples`, `./cli-observer`, `./cli-session`, `./Unvibe.g4` | scripts/library-pack.test.mjs | K01–K03 / V01–V05 |
| `@archeonis/unvibe-language` | `.`, `./packages`, `./Unvibe.g4`, `./stdlib/*.uv`, `./examples/*.uv`, `./reference/*` | scripts/library-pack.test.mjs | L01–L04 |
| `@archeonis/unvibe-plugin-api` | `.` | packages/kernel/tests/check/plugin-contract.test.ts | K01–K02 |
| `@archeonis/unvibe-sut-api` | `.` | packages/kernel/tests/check/sut-state-api.test.ts | C01 |
| `@archeonis/unvibe-plugin-alloy` | `./unvibe-plugin.json` | scripts/model-check-engines.test.mjs | V04 |
| `@archeonis/unvibe-plugin-fast-check` | `./unvibe-plugin.json` | scripts/library-pack.test.mjs | C02 |
| `@archeonis/unvibe-plugin-pi-judge` | `./unvibe-plugin.json`, `./provider` | scripts/managed-evidence-scenario.mjs | C03 |
| `@archeonis/unvibe-plugin-tlc` | `./unvibe-plugin.json` | scripts/model-check-engines.test.mjs | V03 |
| `@archeonis/unvibe-plugin-typescript` | `./unvibe-plugin.json` | scripts/static-plugin-scenario.mjs | C03 |

## CLI commands and flags

| Command | Options in addition to help | Fixture or gap | Successor task |
| --- | --- | --- | --- |
| `challenge` | `--root <dir>`, `--decisions <file>`, `--save <file>`, `--replay <file>`, `--compare-root <dir>`, `--compare-entry <file>`, `--compare-target <module.name>`, `--timeout <ms>`, `--json` | packages/kernel/tests/challenge/query.test.ts, packages/kernel/tests/challenge/compare.test.ts | U01 / W02 |
| `generate-sut` | `--root <dir>` | packages/cli/tests/generate.test.ts | W03 / U01 |
| `generate` | `--root <dir>`, `--module-source <module=file>`, `--entry <file>`, `--only <generator>`, `--list`, `--dry-run`, `--check`, `--sut <module.name>` | packages/cli/tests/generate.test.ts | W03 / U01 |
| `intent` | `--root <dir>`, `--file <file>`, `--json` | packages/kernel/tests/intent/evidence.test.ts | U01 / W01 |
| `lsp` | `--root <dir>`, `--module-source <module=file>` | scripts/library-pack.test.mjs | U02 |
| `mcp` | `--root <dir>`, `--module-source <module=file>`, `--enable-obligations` | scripts/library-pack.test.mjs | U03 |
| `install` | `--root <dir>`, `--locked` | Gap: clean registry authentication and locked package install through the public command. | U01 |
| `publish` | `--root <dir>` | Gap: live authorized OCI publication. | U01 |
| `parse <files...>` | — | scripts/library-pack.test.mjs | U01 / L01 |
| `validate` | `--root <dir>`, `--module-source <module=file>`, `--entry <file>`, `--semantics`, `--json` | packages/cli/tests/validate.test.ts | U01 / L01 |
| `verify` | `--root <dir>`, `--module-source <module=file>`, `--entry <file>`, `--request <file>`, `--changed`, `--list`, `--json`, `--binding <file>`, `--obligation <key-or-id>`, `--seed <n>`, `--path <path>`, `--trace-coverage <file>`, `--coverage-replay <file>`, `--scope-proof <obligation>`, `--model-replay <file>`, `--model-case-from <key-or-id>` | packages/cli/tests/verify.test.ts, scripts/verify-published-sampling.mjs | U01 / V02–V05 |

## Protocols, schemas and data

| Boundary | Source and fixture or gap | Successor task |
| --- | --- | --- |
| CLI JSON request and result, scalar judgments, report and exit outcomes | `packages/cli/bin/verify.mjs`, `packages/cli/tests/verify.test.ts` | U01 / V01 |
| Bound verification requests and results, obligation config and evidence, model replay, coverage versions 1–3 | `packages/kernel/src/obligations/config.ts`, `packages/kernel/src/refinement/sampling-coverage.ts`, `packages/kernel/src/refinement/model-evidence.ts`. Sampling, concrete counter and managed evidence scenarios. | K01 / V02 / C02 |
| Manifest capabilities, trusted loading, typed observations and SUT lifecycle | `packages/plugin-api/index.d.mts`, `packages/sut-api/index.d.mts`, `packages/kernel/tests/check/plugin-contract.test.ts`, `sut-state-api.test.ts` | K01–K03 / C01 |
| Model and descriptor identity, source spans, encoded points and scopes | `packages/language/src/runtime/model.ts`, `point-codec.ts`, `packages/language/tests/model-snapshot.test.ts` | L01 / V01–V02 |
| Intent register and report, challenge query, saved witnesses and replay comparisons | `packages/kernel/src/intent/decisions.ts`, `evidence.ts`, `packages/kernel/src/challenge/query.ts`, `traces.ts`. The `examples/permit-intent` reference cases. | W01–W02 |
| Generators, configured targets, dry-run, checks and generated TypeScript SUT binding | `packages/cli/tests/generate.test.ts`, `packages/cli/tests/fixtures/generation` | W03 |
| OCI language packages and lockfile, resolution and integrity | `packages/cli/bin/package-registry.mjs`, `packages/cli/bin/packages.mjs`. Gap: authenticated installed release round trip. | U01 |
| LSP stdio, UTF-16, diagnostics, symbol tree, definitions, semantic tokens, open buffers and file watching | `packages/cli/bin/lsp.mjs`, `scripts/library-pack.test.mjs`. Gap: client-specific behavior beyond the protocol fixtures. | U02 |
| MCP stdio, `unvibe_validate`, opt-in `unvibe_obligations_list` and `unvibe_obligations_status` | `packages/cli/bin/mcp.mjs`, `mcp-obligations.mjs`, `scripts/library-pack.test.mjs` | U03 |

## Manifest capabilities

| Manifest path | Capability IDs | Fixture or gap | Successor task |
| --- | --- | --- | --- |
| `plugins/builtin/unvibe-plugin.json` | `docs.markdown`, `typescript.sut`, `checked-induction` | library-pack.test.mjs / lean-proof-scenario.mjs | W03 / V02 |
| `plugins/plugin-alloy/unvibe-plugin.json` | `alloy` | model-check-engines.test.mjs | V04 |
| `plugins/plugin-fast-check/unvibe-plugin.json` | `fast-check` | sampling-scenario.mjs | C02 |
| `plugins/plugin-pi-judge/unvibe-plugin.json` | `pi.assessment` | managed-evidence-scenario.mjs | C03 |
| `plugins/plugin-tlc/unvibe-plugin.json` | `tlc` | model-check-engines.test.mjs | V03 |
| `plugins/plugin-typescript/unvibe-plugin.json` | `typescript.identifiers`, `typescript.directCalls`, `typescript.imports`, `typescript.projectDependencies`, `typescript.ast`, `typescript.keywords`, `typescript.controlBodies`, `typescript.dependencies`, `typescript.functions`, `typescript.memberCalls` | static-plugin-scenario.mjs | C03 |
| `plugins/plugin-z3/unvibe-plugin.json` | `scalar` | Source workspace only in this inventory. The release manifest and individual publication inputs omit it. | V04 |

## Standard library and examples

The released [stdlib inventory](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/language/reference/stdlib-verification-inventory.json) is the member-level index. It records 186 declarations including historical rows, with role, check suite and evidence class. Its source fixture is `scripts/audit-stdlib-verification.mjs`. An open claim in that inventory stays open. L04 owns all exported members, with V03 for behavior and C03 for static observations.

| Source | Fixture or gap | Successor task |
| --- | --- | --- |
| `packages/language/examples/account.uv` | packages/language/tests/link.test.ts. Gap: standalone registry execution of this entry. | L04 / V03 |
| `packages/language/examples/choice.uv` | packages/language/tests/link.test.ts. Gap: standalone registry execution of this entry. | L04 / V03 |
| `packages/language/examples/code-refinement.uv` | packages/language/tests/link.test.ts. Gap: standalone registry execution of this entry. | L04 / V03 |
| `packages/language/examples/core.uv` | packages/language/tests/link.test.ts. Gap: standalone registry execution of this entry. | L04 / V03 |
| `packages/language/examples/handshake.uv` | scripts/communication-scenario.mjs | L04 / V03 |
| `examples/architecture.md` | Gap: each documentation example as a standalone installed release check. | U03 |
| `examples/claims.md` | Gap: each documentation example as a standalone installed release check. | U03 |
| `examples/percentage.md` | Gap: each documentation example as a standalone installed release check. | U03 |
| `examples/permit-intent/README.md` | Gap: each documentation example as a standalone installed release check. | W01–W02 |
| `examples/refinement.md` | Gap: each documentation example as a standalone installed release check. | U03 |
| `examples/sampling-coverage.md` | Gap: each documentation example as a standalone installed release check. | U03 |
| `examples/solver-comparison-report.json` | Gap: each documentation example as a standalone installed release check. | V04 |
| `examples/solver-comparison.md` | Gap: each documentation example as a standalone installed release check. | V04 |

## Production evaluator call sites

Direct invocations of the release language evaluator and formation adapters. Runtime internals are grouped by their entry point. References identify the exact call line and a source fixture or explicit gap. The canonical evaluator must be reached through the successor route at each consumer.

| Source call | Adapter | Fixture or gap | Successor task |
| --- | --- | --- | --- |
| [`packages/cli/bin/commands/validate.mjs:32`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/cli/bin/commands/validate.mjs#L32) | `validateFormation` | packages/cli/tests/validate.test.ts | U01 / L02 |
| [`packages/cli/bin/verify.mjs:62`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/cli/bin/verify.mjs#L62) | `verifySelection` | packages/cli/tests/verify.test.ts | V01 / U01 |
| [`packages/kernel/src/challenge/query.ts:113`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/challenge/query.ts#L113) | `compileDeclaration` | packages/kernel/tests/challenge/query.test.ts | W02 |
| [`packages/kernel/src/examples.ts:49`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/examples.ts#L49) | `compileDeclaration` | packages/kernel/tests/examples.test.ts | W03 / U03 |
| [`packages/kernel/src/model/runtime-monitor.ts:71`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/model/runtime-monitor.ts#L71) | `compileDeclaration` | scripts/runtime-monitor-scenario.mjs | V03 |
| [`packages/kernel/src/model/simulation-projection.ts:51`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/model/simulation-projection.ts#L51) | `compileDeclaration` | scripts/model-check-engines.test.mjs | V03 |
| [`packages/kernel/src/model/simulation-projection.ts:65`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/model/simulation-projection.ts#L65) | `compileDeclaration` | scripts/model-check-engines.test.mjs | V03 |
| [`packages/kernel/src/obligations/finite.ts:38`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/obligations/finite.ts#L38) | `compileDeclaration` | packages/kernel/tests/obligations/finite.test.ts | V01 / V04 |
| [`packages/kernel/src/refinement/concrete-behavior.ts:33`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/concrete-behavior.ts#L33) | `compileDeclaration` | scripts/concrete-counter-scenario.mjs | C02 |
| [`packages/kernel/src/refinement/concrete-observation.ts:65`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/concrete-observation.ts#L65) | `compileDeclaration` | scripts/static-plugin-scenario.mjs | C03 |
| [`packages/kernel/src/refinement/concrete-plan.ts:80`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/concrete-plan.ts#L80) | `formRefinement` | packages/cli/tests/concrete-refinement.test.ts | C01 |
| [`packages/kernel/src/refinement/concrete-traces.ts:133`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/concrete-traces.ts#L133) | `formRefinement` | packages/cli/tests/concrete-refinement.test.ts | C02 |
| [`packages/kernel/src/refinement/finite-model-plan.ts:110`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/finite-model-plan.ts#L110) | `compileDeclaration` | scripts/model-check-engines.test.mjs | V03 / V04 |
| [`packages/kernel/src/refinement/generate-sut.ts:71`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/generate-sut.ts#L71) | `formRefinement` | packages/cli/tests/generate.test.ts | W03 |
| [`packages/kernel/src/refinement/linked-point.ts:8`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/linked-point.ts#L8) | `compileDeclaration` | Gap: dedicated observation of the linked-point adapter. | V01 |
| [`packages/kernel/src/refinement/model-check.ts:166`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/model-check.ts#L166) | `compileDeclaration` | scripts/model-check-engines.test.mjs | V03 / V04 |
| [`packages/kernel/src/refinement/model-check.ts:190`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/model-check.ts#L190) | `compileDeclaration` | scripts/model-check-engines.test.mjs | V03 / V04 |
| [`packages/kernel/src/refinement/model-check.ts:211`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/model-check.ts#L211) | `compileDeclaration` | scripts/model-check-engines.test.mjs | V03 / V04 |
| [`packages/kernel/src/refinement/model-check.ts:242`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/model-check.ts#L242) | `compileDeclaration` | scripts/model-check-engines.test.mjs | V03 / V04 |
| [`packages/kernel/src/refinement/model-check.ts:280`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/model-check.ts#L280) | `compileDeclaration` | scripts/model-check-engines.test.mjs | V03 / V04 |
| [`packages/kernel/src/refinement/model-check.ts:345`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/model-check.ts#L345) | `compileDeclaration` | scripts/model-check-engines.test.mjs | V03 / V04 |
| [`packages/kernel/src/refinement/registration.ts:217`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/registration.ts#L217) | `resolveModelDescriptor` | packages/kernel/tests/check/refinement-registration.test.ts | V01 / C01 |
| [`packages/kernel/src/refinement/registration.ts:248`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/registration.ts#L248) | `compileDeclaration` | packages/kernel/tests/check/refinement-registration.test.ts | V01 / C01 |
| [`packages/kernel/src/refinement/registration.ts:358`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/registration.ts#L358) | `resolveModelDescriptor` | packages/kernel/tests/check/refinement-registration.test.ts | V01 / C01 |
| [`packages/kernel/src/refinement/registration.ts:472`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/registration.ts#L472) | `withAnnotationPrerequisites` | packages/kernel/tests/check/refinement-registration.test.ts | V01 / C01 |
| [`packages/kernel/src/refinement/sampling-coverage.ts:28`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/sampling-coverage.ts#L28) | `compileDeclaration` | scripts/sampling-coverage-scenario.mjs | C02 |
| [`packages/kernel/src/refinement/semantic-verifier.ts:19`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/semantic-verifier.ts#L19) | `verifySelection` | packages/kernel/tests/check/verifier-kernel.test.ts | V01 |
| [`packages/kernel/src/refinement/verification.ts:207`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/refinement/verification.ts#L207) | `verifySelection` | packages/kernel/tests/check/refinement-verification.test.ts | V05 |
| [`packages/kernel/src/specification/named-point.ts:13`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/specification/named-point.ts#L13) | `compileDeclaration` | Gap: dedicated observation of the named-point adapter. | V01 |
| [`packages/kernel/src/specification/point-oracle.ts:54`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/kernel/src/specification/point-oracle.ts#L54) | `compileDeclaration` | packages/kernel/tests/check/point-oracle.test.ts | C02 |
| [`packages/language/src/runtime/equivalence.ts:29`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/language/src/runtime/equivalence.ts#L29) | `withAnnotationPrerequisites` | packages/language/tests/equivalence.test.ts | V05 |
| [`packages/language/src/runtime/equivalence.ts:34`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/language/src/runtime/equivalence.ts#L34) | `resolveModelDescriptor` | packages/language/tests/equivalence.test.ts | V05 |
| [`packages/language/src/runtime/formation.ts:15`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/language/src/runtime/formation.ts#L15) | `compileDeclaration` | packages/language/tests/refinement-declaration.test.ts | L02 / L03 |
| [`packages/language/src/runtime/formation.ts:20`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/language/src/runtime/formation.ts#L20) | `formRefinement` | packages/language/tests/refinement-declaration.test.ts | L02 / L03 |
| [`packages/language/src/runtime/model.ts:131`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/language/src/runtime/model.ts#L131) | `validateFormation` | packages/language/tests/model-snapshot.test.ts | L01 / L03 |
| [`packages/language/src/runtime/model.ts:152`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/language/src/runtime/model.ts#L152) | `compileDeclaration` | packages/language/tests/model-snapshot.test.ts | L01 / L03 |
| [`packages/language/src/runtime/point-codec.ts:115`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/language/src/runtime/point-codec.ts#L115) | `resolveModelDescriptor` | packages/language/tests/model-snapshot.test.ts | L03 / V02 |
| [`packages/language/src/runtime/refinement.ts:20`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/language/src/runtime/refinement.ts#L20) | `compileDeclaration` | packages/language/tests/refinement-declaration.test.ts | L03 / V05 |
| [`packages/language/src/runtime/scalar.ts:974`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/language/src/runtime/scalar.ts#L974) | `withAnnotationPrerequisites` | packages/language/tests/semantic-acceptance.test.ts | L02 / L03 |
| [`packages/language/src/runtime/verify.ts:39`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/language/src/runtime/verify.ts#L39) | `withAnnotationPrerequisites` | packages/language/tests/semantic-acceptance.test.ts | L02 / L03 |
| [`packages/language/src/runtime/verify.ts:41`](https://github.com/archeonis/unvibe-agent-kit/blob/a11d5e68d5ba9763a5f40c6e621ffb2449c95549/packages/language/src/runtime/verify.ts#L41) | `compileDeclaration` | packages/language/tests/semantic-acceptance.test.ts | L02 / L03 |
