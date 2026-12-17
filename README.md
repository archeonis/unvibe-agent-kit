# Unvibe Agent Kit 0.3.2

Unvibe Agent Kit helps developers use coding agents in Pi and Claude Code
without leaving the intended behavior implicit in a chat thread or in generated
code. Unvibe records that behavior in version-controlled `.uv` specifications,
then derives executable tests from the specification before implementing a change.
Those artifacts let reviewers compare what was agreed, what was tested, and what
was built.

The coordinating agent clarifies requirements with the developer and writes the
specification. The verifier derives tests without relying on the proposed
implementation; the implementer writes the code; and the assessor reviews how
well the tests and results support the stated requirements. The language tools
check syntax and references, while the check library links Node tests to
specific declarations. The methodology works with the project's own language and
runner; the Node check library is optional. Prefer property-based tests for
general data contracts and model-based tests for stateful behavior. Mirror the
`spec/` hierarchy in `tests/` and link each check to its exact claim. Passing
checks provide evidence for the cases exercised, not proof that the implementation
satisfies the entire specification.

For example, before implementing a percentage type, decide whether it accepts
fractions and whether 0 and 100 are included. The specification records those
choices, and the verifier turns them into boundary tests. See the
[percentage walkthrough](examples/percentage.md) for the full sequence.

## Repository layout

This repository contains the agent distribution and two independently installable
npm libraries: [`@archeonis/unvibe-language`](packages/language/README.md) for parsing,
linking and validation, and [`@archeonis/unvibe-check`](packages/check/README.md) for
specification-linked tests. The language package includes the twelve v7 standard library
modules as ordinary `.uv` sources. See the [language guide](packages/language/README.md#standard-library)
for imports and validation.

```text
unvibe-agent-kit/
├── .claude-plugin/marketplace.json
├── packages/
│   ├── language/
│   ├── check/
│   └── agents/
│       ├── package.json
│       ├── .claude-plugin/plugin.json
│       ├── skills/              # canonical, shared by both runtimes
│       ├── agent-definitions/   # canonical role source; not published
│       ├── runtime/
│       │   ├── pi/agents/      # generated
│       │   └── claude/agents/  # generated
│       └── compatibility.json
├── scripts/
├── evals/
├── examples/
├── package.json
└── PUBLISHING.md
```

`@archeonis/unvibe-agents` includes six shared skills, eight assessment rubrics,
and three specialist roles for Pi and Claude Code. The skills reference check
0.2.0 and language v7, as recorded in
[`compatibility.json`](packages/agents/compatibility.json). See the
[specification layout](packages/agents/skills/unvibe-specification/references/project-layout.md)
and [test layout](packages/agents/skills/unvibe-verification/references/test-layout.md)
for naming, placement, and traceability conventions.

## Build and validate

From the repository root with Node.js 26.15.0 or later:

```sh
npm ci
npm run build
npm test
npm run pack:check
npm run prepare:pack-cache
npm run test:pack
```

Edit skills and agent-definitions under packages/agents. Build regenerates
native agent profiles, plugin.json and the root marketplace.json from the agent
manifest and package version and copies the parser's canonical grammar into the
specification skill. `pack:check` checks the agent package's publication file
list. `prepare:pack-cache` fetches metadata for the smoke test's public npm
dependencies so `test:pack` can install all three local tarballs offline in a
clean consumer and exercise the installed CLI and Node check. These commands
do not publish packages.

## GitHub Packages authentication

Unvibe npm packages are published to GitHub Packages, not npmjs.org. Before
installing with npm or `pi install npm:…`, configure the `@archeonis` scope in
your user-level npm settings and authenticate to GitHub Packages:

```sh
npm config set @archeonis:registry https://npm.pkg.github.com --location=user
npm login --scope=@archeonis --registry=https://npm.pkg.github.com --auth-type=legacy
```

At the prompts, enter your GitHub username and use a personal access token
(classic) with `read:packages` as the password. Your account must have access to
the package. Keep the token out of committed `.npmrc` files. The scope setting
leaves your default npm registry unchanged, so packages such as `pi-subagents`
still resolve from the default registry.

Verify the registry and package access before installing:

```sh
npm config get @archeonis:registry
npm view @archeonis/unvibe-agents@0.3.2 version
```

See [Publishing](PUBLISHING.md) for the release workflow.

## Install project tooling

The agent kit installs skills and roles, not the parser, CLI, or test library.
With Node.js **26.15.0 or later**, run the relevant commands in the target
project, after the corresponding versions have been published:

```sh
# For static validation or direct use of the language API
npm install --save-dev --save-exact @archeonis/unvibe-language@0.2.0
./node_modules/.bin/unvibe-validate --root .

# For specification-linked Node tests
npm install --save-dev --save-exact @archeonis/unvibe-check@0.2.0
```

With npm on Windows, use `node_modules/.bin/unvibe-validate.cmd` for the CLI.
Install both if the project uses both interfaces directly. Check already pulls
in its exact language dependency; tests that only import check do not need a
separate language dependency. See the [language guide](packages/language/README.md)
and [check guide](packages/check/README.md) for CLI options, bindings, and examples.

## Pi (nicobailon/pi-subagents)

Install `nicobailon/pi-subagents` to use the specialist roles:

```sh
pi install npm:pi-subagents
```

To install from a local checkout, run from the repository root:

```sh
pi install "$PWD/packages/agents"
```

To install a published version, first complete [GitHub Packages authentication](#github-packages-authentication):

```sh
pi install npm:@archeonis/unvibe-agents@0.3.2
```

For automatic specialist delegation on Unvibe tasks, add this instruction to
your project’s `AGENTS.md`:

> When using the Unvibe skill, delegate test derivation, implementation, and
> independent assessment to the installed Unvibe specialists as each stage
> becomes ready. Do not ask for separate permission for each launch.

You can also authorize delegation in a single request. In Pi, the coordinator
uses `subagent`, activating it with `subagents_enable` when needed.

Without the subagent extension, the skills still describe the methodology; the
main agent can perform separate responsibilities and disclose self-review.

## Claude Code

Local trial before publication, from the target project:

```sh
claude --plugin-dir /absolute/path/to/unvibe-agent-kit/packages/agents
```

After the matching package version is available in GitHub Packages, add the
marketplace at a ref whose manifest pins that version. Use the matching release
tag if it exists (here `v0.3.2`), or replace `v0.3.2` with the published commit SHA:

```sh
claude plugin marketplace add 'archeonis/unvibe-agent-kit#v0.3.2'
claude plugin install unvibe@archeonis
```

The marketplace pins the npm package version; both runtimes retrieve the same
release. Use the plugin's main skill (normally /unvibe:unvibe) and its qualified
native agent names as exposed by the runtime. Generated agents list the
namespaced corresponding skill for preloading; their role prompts also
explicitly request it. If the installed Claude version does not resolve a skill
from agent frontmatter, use the displayed skill catalog or project-local
definitions instead; never silently review without a rubric.

For a project-local installation without a plugin, copy the shared skills
directory contents into .claude/skills and the runtime/claude/agents directory
contents into .claude/agents. Change each copied agent's skills entries from
namespaced unvibe:unvibe-* to unvibe-*. Review naming conflicts and use one
installation method only.

## Other runtimes

Install the shared Agent Skills via the runtime's discovery mechanism. Adapt the
three canonical Markdown roles and provide their associated skills and rubrics
using native delegation if supported. The main agent coordinates and interacts
with the user. Report self-review if no isolated delegation is available.

## Smoke test after installing

1. Confirm all six skills and three roles are discoverable.
2. Ask the coordinator to clarify an underspecified feature; verify it asks a
   material question and waits rather than inventing the answer.
3. Delegate a tiny test-derivation task; confirm tests link to the spec rather
   than modifying production code.
4. Ask the assessor to apply the test-correspondence rubric to a deliberately
   incomplete test. Confirm it returns a specific material finding without
   editing files.
5. Produce a small implementation and run actual project tests.

Agent role restrictions are instructions, not a sandbox.

## License

[Apache License 2.0](LICENSE)

## Runtime references

- https://docs.pi.dev/latest/packages
- https://github.com/nicobailon/pi-subagents/blob/main/docs/agents.md
- https://code.claude.com/docs/en/plugins/manifest-reference
- https://code.claude.com/docs/en/plugins/marketplace-reference
