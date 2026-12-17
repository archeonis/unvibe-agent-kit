# Publishing Unvibe agents

## Scope and compatibility

This workspace contains only the agent distribution. In the complete monorepo, keep the existing project-side @archeonis/unvibe API and current language dependency intact until an explicit library migration. The eventual language/kernel packages are not required to publish agents. Do not treat this archive as a replacement for the complete repository.

The version of packages/agents/package.json is the agent-release source of truth. The DSL language reference version is independent. compatibility.json records the actual reference versions rather than asserting an untested semver range. Agents and the check API may be released independently.

## Prepare a release

1. Establish package namespace ownership, repository URL, permissions and applicable licenses for all distributed references. This kit does not assign a license on the owner's behalf.
2. Update the agent package version and, when needed, compatibility reference metadata and canonical resources.
3. From the repository root, run:

```sh
npm run build
npm test
npm run pack:check
npm pack --workspace @archeonis/unvibe-agents
```

The final command creates a local .tgz, not a publication. Verify the tarball contains all six complete skill directories, native role profiles and the hidden plugin manifest. Confirm canonical development agent definitions and workspace scripts are excluded by the allowlist. Check package installation in real Pi and Claude Code sessions using the applicable local trial instructions. Run behavioral evals and record results.
4. Validate the marketplace file using the installed Claude Code version (e.g. claude plugin validate .). Verify the actual runtime's support for npm plugin sources, project/plugin skill preloading and native agent discovery. Do not treat static checks as a runtime smoke test.
5. After the release owner authorizes publication, publish the tested tarball or workspace, for example:

```sh
npm publish --workspace @archeonis/unvibe-agents --access public
```

Do not publish if the version already exists or tests fail. Prefer npm Trusted Publishing/OIDC in an authorized CI release process, with tightly scoped publishing privileges and a protected release trigger; configure it separately on npm. For this initial kit no live publishing or account configuration has been performed.
6. Only after npm publication succeeds, commit/deploy the generated .claude-plugin/marketplace.json that pins that exact available release. Tag the release and record the package version and compatible runtime versions. Do not make the marketplace point to an unpublished release.
7. Test clean installation via both runtimes' public installation mechanisms. For rollback, pin the last known compatible version and restore the corresponding marketplace entry rather than mutating an already published npm version.

## CI

Use deterministic generation and validation; verify the generated manifests match the package version and check the packaged file list. Run the existing unit and integration test suites of any library packages in the full repository. Keep LLM behavioral evals separate from deterministic tests; review their outcomes before releasing substantive methodology changes.

For a team repository, integrate these scripts with existing CI conventions rather than introducing a second competing pipeline. No release workflow is automatically activated by this archive.
