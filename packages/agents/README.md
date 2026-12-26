# @archeonis/unvibe-agents

Seven skills, eight assessment rubrics, and three specialist roles for iterative specification-driven development in Pi, Claude Code, and Codex.

Work in observable slices. Clarify and model the selected behavior, derive checks, implement it end to end, and integrate its evidence before expanding the model. The [slice guide](skills/unvibe/references/vertical-slices.md) places requirements at the appropriate abstraction level. The [tooling gap guide](skills/unvibe/references/tooling-gaps.md) covers missing automation and evidence that remains open.

## Usage

This package is published to GitHub Packages, not npmjs.org. Pi's `npm:`
installer uses your npm configuration. Set the registry for `@archeonis` in
your user settings (this leaves the default registry unchanged), then log in:

```sh
npm config set @archeonis:registry https://npm.pkg.github.com --location=user
npm login --scope=@archeonis --registry=https://npm.pkg.github.com --auth-type=legacy
```

Use your GitHub username and a personal access token (classic) with
`read:packages` as the password. Your account must have access to this package.
Do not commit the token. To verify access, run
`npm view @archeonis/unvibe-agents@0.13.0 version`.

## Pi with pi-subagents

```sh
pi install npm:pi-subagents
pi install npm:@archeonis/unvibe-agents@0.13.0
```

## Claude Code

Add the Archeonis marketplace at a ref that pins the published package version and install Unvibe.

```sh
claude plugin marketplace add 'archeonis/unvibe-agent-kit#unvibe-agents-v0.13.0'
claude plugin install unvibe@archeonis
```

For local Pi or Claude Code use, point `pi install` or `claude --plugin-dir` at this package directory. Invoke the Unvibe skill to coordinate requirements elicitation, specification, independent test derivation, implementation, and assessment. For `.uv` grammar, examples, and parser diagnostics without the development workflow, use [`unvibe-syntax`](skills/unvibe-syntax/SKILL.md): `/skill:unvibe-syntax` in Pi or `/unvibe:unvibe-syntax` with the Claude Code plugin.

If Pi lists the roles from a project-local install (`pi install … -l`) but
launch fails with `Unknown agent`, use the user-level `pi install` shown above
(without `-l`), or `pi install /absolute/path/to/packages/agents` for a local
trial. Restart Pi and verify by launching a role, not just listing it. This
workaround was verified on Pi 1.10.0 with pi-subagents 0.90.0.

Choose a vocabulary with the standard library guide. Use the concrete refinement guide to bind an implementation and the finite model guide to check safety, simulation, and saved evidence. The CLI and verification libraries are installed separately in the target project. [Standard library guide](skills/unvibe-specification/references/stdlib-modeling.md) · [Concrete refinements](skills/unvibe-verification/references/concrete-refinements.md) · [Finite model checks](skills/unvibe-verification/references/finite-model-checks.md)

## Codex

From the repository root, run `npm run pack:codex` (requires `zip` and writes
`packages/agents/dist/unvibe-codex-0.13.0.zip` for this version). Extract the ZIP
into a directory you will keep, register that directory as a local marketplace,
and install the plugin:

```sh
unzip packages/agents/dist/unvibe-codex-0.13.0.zip -d ./unvibe-codex
codex plugin marketplace add ./unvibe-codex
codex plugin add unvibe@archeonis-unvibe
```

This installs all seven skills. Start a new Codex session and select `unvibe`
from `/skills`. Codex does not install custom agents from plugins. To make the
three bundled roles available, copy the TOML files into your target project's
`.codex/agents/` (or your Codex home `agents/` directory for personal use):

```sh
mkdir -p /path/to/project/.codex/agents
cp -i ./unvibe-codex/agents/*.toml /path/to/project/.codex/agents/
```

The assessor is instructed not to edit files; it inherits the parent session's
permissions rather than running in its own read-only sandbox.

## ChatGPT ZIP import

The same `npm run pack:codex` command also writes
`packages/agents/dist/unvibe-chatgpt-0.13.0.zip`. Select that one ZIP in the
ChatGPT plugin importer. It contains only the portable manifest, skills, and
license. Do not select the Codex ZIP, which includes a local marketplace and
standalone Codex agent profiles. ChatGPT ZIP import does not register those roles
or connect an executable validator. In ChatGPT on the web, the imported skills
can guide authoring and review, but cannot provide parser, linker, or test run
evidence on their own. Run the tooling in a Codex workspace that has it installed,
or provide the output from a local run as evidence. This ZIP does not connect to
an MCP server.

## Project tooling

Plugin installation does not install the CLI. Use the project's existing
validation command if available. Otherwise, in the target project, with Node.js
26.15.0 or later and GitHub Packages configured as above, install the CLI and
run it from the project root:

```sh
npm install --save-dev --save-exact @archeonis/unvibe-cli@0.9.0
npm exec -- unvibe validate --root .
```

The CLI brings in pinned Language and Kernel packages. Declare them as
direct dependencies too if the project imports their APIs itself:

```sh
npm install --save-dev --save-exact @archeonis/unvibe-language@0.12.0
npm install --save-dev --save-exact @archeonis/unvibe-kernel@0.1.0
```

See `compatibility.json` for the reference revisions.

[Repository and development instructions](https://github.com/archeonis/unvibe-agent-kit)

## Runtime smoke tests

1. Confirm all seven skills and the three roles are discoverable in the runtime.
2. Launch a role on a small specification task and confirm that it links the check to the governing claim.
3. Give the assessor an incomplete test and check that it reports a concrete coverage gap. Record the runtime and version used.

See the [behavioral evaluation scenarios](../../evals/scenarios.md) for comparable runtime scenarios.
