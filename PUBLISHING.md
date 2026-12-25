# Publishing Unvibe packages

This workspace publishes its npm packages to [GitHub Packages](https://github.com/archeonis/unvibe-agent-kit/packages). Each package has its own version and workflow input.

| Package | Version source | Workflow input |
| --- | --- | --- |
| `@archeonis/unvibe-agents` | `packages/agents/package.json` | `agents` |
| `@archeonis/unvibe-language` | `packages/language/package.json` | `language` |
| `@archeonis/unvibe-kernel` | `packages/kernel/package.json` | `kernel` |
| `@archeonis/unvibe-verification` | `packages/verification/package.json` | `verification` |
| `@archeonis/unvibe-cli` | `packages/cli/package.json` | `cli` |
| `@archeonis/unvibe-sut-api` | `packages/sut-api/package.json` | `sut-api` |
| `@archeonis/unvibe-plugin-api` | `packages/plugin-api/package.json` | `plugin-api` |
| `@archeonis/unvibe-plugin-typescript` | `plugins/plugin-typescript/package.json` | `plugin-typescript` |
| `@archeonis/unvibe-plugin-pi-judge` | `plugins/plugin-pi-judge/package.json` | `plugin-pi-judge` |
| `@archeonis/unvibe-plugin-fast-check` | `plugins/plugin-fast-check/package.json` | `plugin-fast-check` |
| `@archeonis/unvibe-plugin-alloy` | `plugins/plugin-alloy/package.json` | `plugin-alloy` |
| `@archeonis/unvibe-plugin-tlc` | `plugins/plugin-tlc/package.json` | `plugin-tlc` |

Agents can be released independently. Publish Language first, then Plugin API and SUT API. Kernel pins all three versions. Each plugin depends on the exact Plugin API version. Publish the fast-check, Alloy and TLC plugins before CLI to enable the clean-registry check. Publish Kernel before the Verification compatibility package and CLI. The DSL reference version is separate from the npm package versions.

## Agent runtime checks

For Pi release verification, use a user-level agent-package registration
(`pi install /absolute/path/to/packages/agents`, without `-l`) if a project-local
registration lists roles but fails launch with `Unknown agent`. This difference
was observed on Pi 1.10.0 with pi-subagents 0.90.0. Record discovery and actual
launch separately; see the [Pi installation instructions](packages/agents/README.md#pi-with-pi-subagents).

## Optional tools are not peer dependencies

GitHub Packages serves the `peerDependencies` of a package but not its `peerDependenciesMeta`. Verification leaves optional tools to the consuming project. Install `@archeonis/unvibe-plugin-fast-check` for sampling, a TypeScript version with the program API for source observation, and the Pi runtime for Pi assessments. [Verification setup](packages/kernel/README.md)

## Prepare a release

Release Please runs after pushes to `main` and after successful **Merge to main**
runs. GitHub suppresses push-triggered runs for integrations pushed with
`GITHUB_TOKEN`, so Release Please also listens for workflow completion. It
reads Conventional Commits that touch each package directory and opens or
updates the release PR with version bumps and changelogs. The PR includes
pending package releases and dependent packages that need new exact workspace
pins. It also updates npm lockfiles and version metadata for the agent
integrations. Review the proposed versions, package changes and CI results
before merging the PR.

On merge, Release Please records component tags and draft GitHub Releases to
track the next version. The **Unvibe packages** workflow still requires a
separately authorized run to publish the chosen package to GitHub Packages.
Publish any newly pinned dependencies first.

The Release Please workflow uses `GITHUB_TOKEN`. Enable **Settings → Actions →
General → Allow GitHub Actions to create and approve pull requests** so it can
open PRs. Reviewers may need to approve CI runs triggered by a bot-created PR.

1. Confirm that the `archeonis` scope and repository are authorized to distribute the included references. Review applicable licenses. For agents, also run the [runtime smoke tests](packages/agents/README.md#runtime-smoke-tests) and behavioral evals separately from CI.
2. Review the stable versions and exact dependency pins in the release PR. Keep the installation examples and skill API references current. Verify the referenced APIs and run the local checks with Node.js 26.15.0 or later:

   ```sh
   npm ci
   npm run build
   npm test
   npm run pack:check
   npm run prepare:pack-cache
   npm run test:pack
   ```

   Merge the reviewed release PR to `main`. Pull requests and pushes to `main` run build, validation and local package tests.
3. When authorized to publish, open **Actions → Unvibe packages → Run workflow**, select `main` and choose the package. Alternatively, run:

   ```sh
   gh workflow run packages.yml --ref main -f package=language
   ```

   The [workflow](.github/workflows/packages.yml) reads package versions from their manifests and runs CI before publishing the verified tarballs. Select `release-set` to publish all workspace packages in dependency order after updating their versions. No Git tag is required. For Verification, it also verifies that the pinned language dependency is available in GitHub Packages. The publish job uses the built-in `GITHUB_TOKEN` with `packages: write`; no custom publishing secret is needed.
4. Check the workflow result and the package version in GitHub Packages before announcing the release. For Claude marketplace users, optionally tag the published agents run's commit (for example `v0.3.0`) so they can pin the matching generated marketplace manifest. This tag does not trigger a publication. GitHub Packages starts packages as private; manage visibility and access in the package settings. If publication of an existing package fails due to permissions, confirm that it is linked to this repository and that the repository has write access under **Manage Actions access**.
5. Test clean installation using the [registry setup instructions](README.md#github-packages-authentication). Use a previously published version for rollback; do not move a released tag or try to overwrite a published version.

The CLI and release-set publication workflows also run `scripts/verify-published-sampling.mjs`. Its clean consumer installs the exact CLI and Verification versions from GitHub Packages, adds the published fast-check plugin explicitly, and exercises the PBT and MBT bindings, the Step and ValidMachine counter replays, the bundled handshake the concrete operation and `--trace-coverage` through the installed packages. It also runs finite counter and handshake safety and simulation, rechecks saved witnesses and counterexample paths, and rejects an invalid simulation witness. Wait for **Verify published packages and model evidence** to pass before reporting clean-install verification. Select `registry-check` to repeat the clean install on `main` for the versions already published.
