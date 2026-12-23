# Publishing Unvibe packages

This workspace publishes its npm packages to [GitHub Packages](https://github.com/archeonis/unvibe-agent-kit/packages). Each package has its own version and workflow input.

| Package | Version source | Workflow input |
| --- | --- | --- |
| `@archeonis/unvibe-agents` | `packages/agents/package.json` | `agents` |
| `@archeonis/unvibe-language` | `packages/language/package.json` | `language` |
| `@archeonis/unvibe-verification` | `packages/verification/package.json` | `verification` |
| `@archeonis/unvibe-cli` | `packages/cli/package.json` | `cli` |
| `@archeonis/unvibe-plugin-api` | `packages/plugin-api/package.json` | `plugin-api` |
| `@archeonis/unvibe-plugin-typescript` | `packages/plugin-typescript/package.json` | `plugin-typescript` |
| `@archeonis/unvibe-plugin-cli` | `packages/plugin-cli/package.json` | `plugin-cli` |
| `@archeonis/unvibe-plugin-node` | `packages/plugin-node/package.json` | `plugin-node` |
| `@archeonis/unvibe-plugin-pi-judge` | `packages/plugin-pi-judge/package.json` | `plugin-pi-judge` |

Agents can be released independently. Publish Language and Plugin API first. Verification, the TypeScript plugin and the Pi plugin depend on their exact versions. Publish Verification before CLI and the CLI and Node plugins. The DSL reference version is separate from the npm package versions.

## Refinement release migration

The project integration package is now `@archeonis/unvibe-verification`. The former package is not installed or re-exported. Publish the exact pinned Language dependency before Verification and CLI, only after release approval. Language retains its name and canonical `.uv` files. Migrate former constructive result contracts to `: point T` and replace old workflow configuration with named TypeScript bindings. Old locks and reviews do not transfer; run `unvibe verify` to record new evidence. Local tarballs are sufficient for pre-release testing.

For Pi release verification, use a user-level agent-package registration
(`pi install /absolute/path/to/packages/agents`, without `-l`) if a project-local
registration lists roles but fails launch with `Unknown agent`. This difference
was observed on Pi 1.10.0 with pi-subagents 0.90.0. Record discovery and actual
launch separately; see the [Pi installation instructions](README.md#pi-nicobailonpi-subagents).

## Optional tools are not peer dependencies

GitHub Packages serves the `peerDependencies` of a package but not its `peerDependenciesMeta`. A registry install of a package that declares an optional peer therefore installs it, together with everything it brings. Verification declares none: `archunit`, `fast-check`, `@earendil-works/pi-coding-agent`, `oxlint` and a TypeScript compiler are installed explicitly by the project that uses the adapter. `scripts/registry-consumer-check.mjs` installs published versions from the registry into an empty directory, asserts that the neutral install holds none of them and then runs the shared-paths scenario.

## Prepare a release

1. Confirm that the `archeonis` scope and repository are authorized to distribute the included references. Review applicable licenses. For agents, also run the [runtime smoke tests](README.md#smoke-test-after-installing) and behavioral evals separately from CI.
2. Set the intended stable version in the relevant manifest. If the language version changes, update the exact language dependency in `packages/verification/package.json` as well. If a library dependency changes, bump the dependent package's version before releasing it. Keep the installation examples and skill API reference versions current; when the Verification version changes, update `verificationApiReferenceVersion` in `packages/agents/compatibility.json` to match and verify the referenced API. Refresh `package-lock.json` with `npm install --package-lock-only`, then verify with Node.js 26.15.0 or later:

   ```sh
   npm ci
   npm run build
   npm test
   npm run pack:check
   npm run prepare:pack-cache
   npm run test:pack
   ```

   Commit the source, lockfile, and regenerated files, including `.claude-plugin/marketplace.json` when it changes. Merge to `main`. Pull requests and pushes to `main` run build, validation and local package tests without publishing.
3. When authorized to publish, open **Actions → Unvibe packages → Run workflow**, select `main` and choose the package. Alternatively, run:

   ```sh
   gh workflow run packages.yml --ref main -f package=language
   ```

   The [workflow](.github/workflows/packages.yml) reads the selected package's version from its manifest, runs CI, then publishes only that package's tarball. No Git tag is required. For Verification, it also verifies that the pinned language dependency is available in GitHub Packages. The publish job uses the built-in `GITHUB_TOKEN` with `packages: write`; no custom publishing secret is needed.
4. Check the workflow result and the package version in GitHub Packages before announcing the release. For Claude marketplace users, optionally tag the published agents run's commit (for example `v0.3.0`) so they can pin the matching generated marketplace manifest. This tag does not trigger a publication. GitHub Packages starts packages as private; manage visibility and access in the package settings. If publication of an existing package fails due to permissions, confirm that it is linked to this repository and that the repository has write access under **Manage Actions access**.
5. Test clean installation using the [registry setup instructions](README.md#github-packages-authentication). Use a previously published version for rollback; do not move a released tag or try to overwrite a published version.

The CLI publication workflow also runs `scripts/verify-published-sampling.mjs`. Its clean consumer installs the exact CLI and Verification versions from GitHub Packages, adds fast-check explicitly, and exercises the PBT and MBT bindings, the concrete counter and the concrete operation through the installed packages. Wait for **Verify published PBT and MBT** to pass before reporting adapter verification. Select `registry-check` to repeat the clean install on `main` for the versions already published.
