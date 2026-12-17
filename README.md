# Unvibe Agent Kit 0.2.0

A runtime-independent, English-language methodology for specification-first,
test-driven software development. Canonical .unvibe specifications come before
independently derived executable tests, which come before implementing new
behavior. No workflow engine, hooks, mandatory transitions or agent editing
locks.

## Repository layout

This repository contains the agent distribution and two independently installable
npm libraries: [`@archeonis/unvibe-language`](packages/language/README.md) for parsing,
linking and validation, and [`@archeonis/unvibe-check`](packages/check/README.md) for
specification-linked tests.

```text
Unvibe_Agent_Kit/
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

The `@archeonis/unvibe-agents` package has one copy of the
six skills and their references, eight assessment rubrics, and two native
representations of three specialist agents. The language and check packages are
project dependencies; neither is bundled into the agent package. The skills
reference check 0.1.0 and language v6.25; verify the installed revision.
The compatibility file records reference versions, not a tested compatibility
range.

The specification skill now explicitly routes to project-layout.md for canonical
specs, semantic ownership, naming and refinement placement; the verification
skill routes to test-layout.md for test classification, names and traceability.
The examples describe conventions, not mandatory directory hierarchies.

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

Before installing any published package, configure npm for the
`@archeonis` scope and authenticate to GitHub Packages:

```sh
npm login --scope=@archeonis --registry=https://npm.pkg.github.com --auth-type=legacy
```

Use your GitHub username and a personal access token (classic) with
`read:packages` as the password. Your account must have access to the package.
Do not commit npm credentials. See [Publishing](PUBLISHING.md) for the release
workflow.

## Install project tooling

The agent kit installs skills and roles, not the parser, CLI, or test library.
With Node.js **26.15.0 or later**, run the relevant commands in the target
project, after the corresponding versions have been published:

```sh
# For static validation or direct use of the language API
npm install --save-dev --save-exact @archeonis/unvibe-language@0.1.0
./node_modules/.bin/unvibe-validate --root .

# For specification-linked Node tests
npm install --save-dev --save-exact @archeonis/unvibe-check@0.1.0
```

With npm on Windows, use `node_modules/.bin/unvibe-validate.cmd` for the CLI.
Install both if the project uses both interfaces directly. Check already pulls
in its exact language dependency; tests that only import check do not need a
separate language dependency. See the [language guide](packages/language/README.md)
and [check guide](packages/check/README.md) for CLI options, bindings, and examples.

## Pi (nicobailon/pi-subagents)

This package targets nicobailon/pi-subagents, not all similarly named
extensions. Review and install the extension if needed:

```sh
pi install npm:pi-subagents
```

Local trial before publication (from this archive root):

```sh
pi install "$PWD/packages/agents"
```

After the package has been published:

```sh
pi install npm:@archeonis/unvibe-agents@0.2.0
```

The package manifest exposes shared skills and the Pi-native agent directory.
Confirm all six skills and three role names are discoverable; use the installed
extension's doctor/guide commands if available. Ask Pi: "Use the unvibe skill.
Clarify material missing requirements with me before implementing. Use
independent verification and assessment agents."

Without the subagent extension, the skills still describe the methodology; the
main agent can perform separate responsibilities and disclose self-review.

## Claude Code

Local trial before publication, from the target project:

```sh
claude --plugin-dir /absolute/path/to/unvibe-agent-kit/packages/agents
```

After the matching package version is available in GitHub Packages, add the
marketplace at a ref whose manifest pins that version. Use the matching release
tag if it exists (here `v0.2.0`), or replace `v0.2.0` with the published commit SHA:

```sh
claude plugin marketplace add 'archeonis/unvibe-agent-kit#v0.2.0'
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

No particular model, installation location or cost tier is required. Role
restrictions are instructions, not a sandbox; the assessor has a
runtime-specific read-tool allowlist, subject to runtime behavior. The package
does not guarantee independent judgments, sequencing, proof, or enforcement of
completion.

## Compatibility and provenance

The original v6.25 grammar and language reference are retained unchanged. The
existing six skills, three roles, eight rubrics and behavioral evaluation
scenarios are preserved. The new structural guides are methodological
conventions and do not alter the DSL grammar or verification API. There is no
automatic test generation or formal semantic evaluator.

The npm archives are checked locally. [Verification notes](VERIFICATION.md)
record local Pi and Claude Code discovery checks and their limits. Verify
installation from GitHub Packages and run the runtime smoke tests before
recommending a release.

Runtime references:

- https://docs.pi.dev/latest/packages
- https://github.com/nicobailon/pi-subagents/blob/main/docs/agents.md
- https://code.claude.com/docs/en/plugins/manifest-reference
- https://code.claude.com/docs/en/plugins/marketplace-reference
