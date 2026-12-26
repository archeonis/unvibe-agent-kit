# H01 baseline evidence

## Published identities and coverage

[Package pins](baseline-pins.json) identify the Agents release and the newer production runtime cohort checked by GitHub Actions. Agents 0.13.0 shipped with documentation references to Language 0.12.0 and Kernel 0.1.0, alongside CLI 0.9.0. The published runner used Language 0.13.0, Kernel 0.2.0 and CLI 0.10.0. The older compatibility metadata describes documentation references. It does not record an installation test against the newer trio.

GitHub Actions recorded successful Agents 0.13.0 publication at `310dbb018f79ca30373de90b430326226343b545`. The logged npm integrity is abbreviated. The [registry check](https://github.com/archeonis/unvibe-agent-kit/actions/runs/51938220065/job/160582557524) ran `node scripts/verify-published-sampling.mjs` successfully at `d9468cff43ab6b3f33cb5290611bcbb57125b8eb`. The script verified the registry origin and integrity in its temporary npm lock. It invoked the installed `node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs verify --json` from the generated fixture directories. The registry check reports aggregate outcomes and removes its temporary consumer, including its lockfile. Full integrity values available in its log are carried into the pins. [Agents publication](https://github.com/archeonis/unvibe-agent-kit/actions/runs/51918584476/job/160523250148)

| Fixture | Source identity | Result or gap |
| --- | --- | --- |
| Counter, Step and ValidMachine | `Counter.ImplementationRefines` from `scripts/concrete-counter-scenario.mjs`, Git blob `40072c97f571571e1332defde0cde1f7d7bf42c0` | Registry runner succeeded, including direct refinements and independent prefix coverage. |
| Handshake | `Implementation.Protocol` from `scripts/communication-scenario.mjs`, blob `1fece78bab3bbe75b62ad0dc6e42e70e51b04d3b`. Installed `examples/handshake.uv` source blob `54fc20fec3a1a5b2a335d7156c487e63d75f3e9a`. | Registry runner succeeded for the bundled handshake and model-plugin smoke cases. |
| Static observations | `StaticChecks.no_debugger`, `StaticChecks.one_statement_body` from `scripts/static-plugin-scenario.mjs`, blob `b1f5429f0f5ed33deb2c4d9b011f67fd22e3fccc` | Registry execution open. The source fixture expects exit 0 for the admitted example and exit 1 for the refuted rule. |
| Evidence replay | `Fixture.CheckBad`, `Fixture.CheckLiveness` and the installed model-plugin smoke paths from `scripts/model-check-engines.test.mjs`, blob `dcd1a6e4833291f499652f39c1ad20978705fc58` | Registry runner succeeded for model replay, coverage replay and lock freshness as reported by its aggregate log. Individual invocation receipts were not retained. |

At runtime release commit `a11d5e68d5ba9763a5f40c6e621ffb2449c95549`, `npm ci --ignore-scripts`, `npm run prepare:pack-cache` and `npm run test:pack` each exited 0 on Node 26.15.0. The installed-consumer suite reported one pass and zero failures, including its TypeScript static observations. It installed locally packed tarballs. Optional external-engine paths did not run in this local check.

## Locked registry installation

GitHub Packages authentication succeeded. The [consumer manifest](registry-consumer/package.json) and [lockfile](registry-consumer/package-lock.json) pin the published release cohort and fixture tools. Lock SHA-256 `e813bb78f9df5fdcb1626cbf4f28c79534692e43644bb696b01a0cb3db8fdcd0`. I generated the lock with `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` using [registry configuration](registry-consumer/registry.npmrc). Then I copied the manifest and lock into a second empty directory and ran `npm ci --ignore-scripts --no-audit --no-fund` with a separate empty cache. Both commands exited 0 using Node 26.15.0 and npm 11.21.3. The second command installed 125 packages and preserved the lock bytes.

[Installed package metadata](registry-consumer/installed-packages.json) records the verified GitHub Packages URLs, versions, full integrities and resolved realpaths for ten directly installed Unvibe packages and the nested API used by the static observation plugin. Each installed manifest matched the lock and authenticated registry metadata. The five integrities retained by the historical registry run also matched.

The registry lists TypeScript and Pi Judge through 0.2.0. Their source-tag 0.3.0 versions appear in the inventory as publication gaps. The static observation fixture uses the latest published TypeScript plugin, 0.2.0. Its nested plugin API is 0.2.0, while the baseline CLI and kernel retain the pinned API 0.4.0. The installed TypeScript plugin advertises manifest API 4. Pi Judge is outside the four H01 fixture groups.

## Registry fixture executions

The fixture inputs and assertions came from release source `a11d5e68d5ba9763a5f40c6e621ffb2449c95549`. All executions used the published CLI and dependencies from the same clean locked installation. Child processes received a restricted environment without npm or GitHub credentials. Expected rejection cases counted as passing assertions when the observed verdict and exit status matched the fixture.

[Fixture outcomes](registry-consumer/fixture-outcomes.json) record the commands and exit statuses. The counter, handshake and static fixture harnesses each exited 0 after 37, 8 and 8 recorded CLI invocations respectively. The installed handshake example matched Git blob `54fc20fec3a1a5b2a335d7156c487e63d75f3e9a`.

The focused `reachability distinguishes target paths` fixture exited 0 with one pass and zero skips. `Fixture.AtFinish` produced a saved checked path, and `--model-replay saved.json` reproduced the same evidence. The deliberate insufficient-depth and absent-target cases returned the expected exit 1 outcomes. The two supplementary wider model suites were stopped once the focused replay met the H01 requirement. No result is claimed for those wider runs.

## Public inventory

[Release inventory](baseline-inventory.md) records the release command and package surfaces, versioned data contracts, plugin capabilities, stdlib inventory, examples and direct production evaluator invocations. Each entry has a source fixture or a visible gap and names the successor task that owns it. A fixture reference gives an expected baseline observation. Runtime results are recorded separately.

## Candidate isolation

The subject is `923670fc5484f8f67b2479de39f50769e62ffb50` plus this H01 specification and evidence. The observation uses repository-relative workspace paths from `npm query .workspace` at the root and in `next/`. The `next/` result agrees with its own lockfile and contains five paths, all under `next/packages/`. The root command listed 12 workspaces under `packages/` and `plugins/`. Root `npm pack --dry-run --json --workspaces --ignore-scripts --offline` selected those same 12 workspace names at their root versions. No archive entry included a `next/` path.

The existing [npm workflow](https://github.com/archeonis/unvibe-agent-kit/blob/923670fc5484f8f67b2479de39f50769e62ffb50/.github/workflows/packages.yml) checks a fixed release input and root-relative manifest patterns. It packs from the root workspace selection and publishes only the resulting archives selected by its release job. The existing [Release Please configuration](https://github.com/archeonis/unvibe-agent-kit/blob/923670fc5484f8f67b2479de39f50769e62ffb50/release-please-config.json) also names only root package and plugin components.

Using Node 26.15.0 and npm 11.21.3, `npm ci --ignore-scripts` in each workspace and `npm run check:layout` in `next/` completed successfully. The selected `UnvibeArchitecture.IsolatedCandidate` judgment returned `verified` with exit 0 for the actual sets. It returned `refuted` with exit 1 when a candidate path was inserted into either observed root or publication set, and for an empty candidate set. The publication inputs came from the workflow's root packing selection and Release Please component paths. The selected evaluations cover these observations and the three distinguishing examples. Review of the projection and workflow is a self-review.
