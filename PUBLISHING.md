# Publishing Unvibe packages

This workspace publishes four npm packages to [GitHub Packages](https://github.com/archeonis/unvibe-agent-kit/packages), not to npmjs.org. Each package has its own version and can be published independently:

| Package | Version source | Workflow input |
| --- | --- | --- |
| `@archeonis/unvibe-agents` | `packages/agents/package.json` | `agents` |
| `@archeonis/unvibe-language` | `packages/language/package.json` | `language` |
| `@archeonis/unvibe-check` | `packages/check/package.json` | `check` |
| `@archeonis/unvibe-cli` | `packages/cli/package.json` | `cli` |

Agents do not depend on either library at runtime. Check depends on an exact language package version: publish that language version and wait for its workflow to succeed before dispatching the check release. CLI pins both libraries; publish the referenced versions before dispatching the CLI release. The DSL reference version is separate from the npm package versions.

## Migration for the oracle-centered release

Agent kit 0.4.0 documents optional check and language 0.3.0 integrations. Node
26.15.0 or later is still required for those libraries. Existing manual callbacks,
JSON observation comparisons, explicit traceability and native tests continue to
work; no layout-only migration is required. Optional report metadata does not
establish coverage. Source-derived oracles, bounded analysis and scalar
abstraction checks cover a subset of v7; [the subset](packages/language/SEMANTICS.md)
does not change the grammar, introduce a full evaluator, or obsolete manual oracles.
Publish the language version before the exactly pinned check release, only after
the release is approved. Local tarballs are sufficient for pre-release testing.

For Pi release verification, use a user-level agent-package registration
(`pi install /absolute/path/to/packages/agents`, without `-l`) if a project-local
registration lists roles but fails launch with `Unknown agent`. This difference
was observed on Pi 1.10.0 with pi-subagents 0.90.0. Record discovery and actual
launch separately; see the [Pi installation instructions](README.md#pi-nicobailonpi-subagents).

## Prepare a release

1. Confirm that the `archeonis` scope and repository are authorized to distribute the included references. Review applicable licenses. For agents, also run the [runtime smoke tests](README.md#smoke-test-after-installing) and behavioral evals separately from CI.
2. Set the intended stable version in the relevant manifest. If the language version changes, update the exact language dependency in `packages/check/package.json` as well. If a library dependency changes, bump the dependent package's version before releasing it. Keep the installation examples and skill API reference versions current; when the check version changes, update `checkApiReferenceVersion` in `packages/agents/compatibility.json` to match and verify the referenced API. Refresh `package-lock.json` with `npm install --package-lock-only`, then verify with Node.js 26.15.0 or later:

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

   The [workflow](.github/workflows/packages.yml) reads the selected package's version from its manifest, runs CI, then publishes only that package's tarball. No Git tag is required. For check, it also verifies that the pinned language dependency is available in GitHub Packages. The publish job uses the built-in `GITHUB_TOKEN` with `packages: write`; no custom publishing secret is needed.
4. Check the workflow result and the package version in GitHub Packages before announcing the release. For Claude marketplace users, optionally tag the published agents run's commit (for example `v0.3.0`) so they can pin the matching generated marketplace manifest. This tag does not trigger a publication. GitHub Packages starts packages as private; manage visibility and access in the package settings. If publication of an existing package fails due to permissions, confirm that it is linked to this repository and that the repository has write access under **Manage Actions access**.
5. Test clean installation using the [registry setup instructions](README.md#github-packages-authentication). Use a previously published version for rollback; do not move a released tag or try to overwrite a published version.
