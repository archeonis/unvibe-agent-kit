# Unvibe Agent Kit 0.12.0

Unvibe Agent Kit helps developers use coding agents in Pi, Claude Code, and Codex
without leaving the intended behavior implicit in a chat thread or in generated
code. Unvibe records that behavior in version-controlled `.uv` specifications,
then derives executable tests from the specification before implementing a change.
Those artifacts let reviewers compare what was agreed, what was tested, and what
was built.

Start with the exact canonical claim and the real artifact it governs. Derive a
small executable oracle or direct rule independently of the implementation, then
apply it to a value, trace, resolved dependency or measurement from that
artifact. A native assertion is often sufficient. Use the existing runner;
Node, the Verification package and delegation are optional. Link applicable tests
to the relevant claims without rearranging unrelated suites.

The coordinating agent clarifies requirements and owns the canonical model.
The verifier derives checks, the implementer realizes the contract, and the
assessor evaluates the correspondence and observed evidence independently where
possible. Add an intermediate model only when it earns its cost by resolving a
material design or verification question. Model feasibility, refinement
preservation, oracle correspondence and implementation conformance are separate
questions; a passing test is evidence for its actual scope, not proof of all four.

Start with the manual [percentage walkthrough](examples/percentage.md), an
[architecture check on actual sources](examples/architecture.md), or a
[justified refinement with a counterexample](examples/refinement.md). The optional
language library can interpret [a documented scalar subset](packages/language/SEMANTICS.md)
for callable oracles and bounded model analysis. Unsupported semantics remain
explicit; retain manual checks where appropriate.

## Repository layout

The workspace publishes ten packages. Language parses, links, and evaluates
`.uv` and bundles 16 standard library modules. Verification derives and runs
checks, and CLI exposes `unvibe`. The plugin API defines the shared contract
for observations, model checking, and fast-check sampling. Agents distributes the
skills and roles. [Language](packages/language/README.md) · [Verification](packages/verification/README.md) · [CLI](packages/cli/README.md) · [Package list](PUBLISHING.md)

```text
unvibe-agent-kit/
├── .claude-plugin/marketplace.json
├── packages/
│   ├── language/
│   ├── verification/
│   ├── cli/
│   ├── plugin-api/
│   ├── plugin-typescript/
│   ├── plugin-pi-judge/
│   ├── plugin-fast-check/
│   ├── plugin-alloy/
│   ├── plugin-tlc/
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

`@archeonis/unvibe-agents` includes seven shared skills, eight assessment rubrics,
and three specialist roles for Pi and Claude Code. Use
[`unvibe-syntax`](packages/agents/skills/unvibe-syntax/SKILL.md) for `.uv` syntax
examples and parser errors without starting the development workflow. The skills
reference Verification 0.20.0 and Language 0.10.0, as recorded in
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
specification skill. `npm test` also runs the governed [regression fixtures](evals/fixtures/README.md).
`pack:check` checks the agent package's publication file list. `prepare:pack-cache` fetches metadata for the smoke test's public npm
dependencies so `test:pack` can install local tarballs offline in a clean
consumer and exercise the installed CLI, Node utilities, and verifiers.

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
npm view @archeonis/unvibe-agents@0.12.0 version
```

See [Publishing](PUBLISHING.md) for the release workflow.

## Install project tooling

The agent kit installs skills and roles, not the parser, CLI, or test library.
With Node.js **26.15.0 or later**, run the relevant commands in the target
project, after the corresponding versions have been published:

```sh
# For static validation and refinement verification through the CLI
npm install --save-dev --save-exact @archeonis/unvibe-cli@0.8.0
npm exec -- unvibe validate --root .

# For specification-linked Node tests
npm install --save-dev --save-exact @archeonis/unvibe-verification@0.20.0
```

With npm on Windows, use the same `npm exec` syntax.
Install Language as a direct dependency if your code imports its API. CLI and
Verification already depend on a pinned Language version. [Language guide](packages/language/README.md) · [Verification guide](packages/verification/README.md)
Manually derived Node tests can opt into a [specification freshness guard](packages/verification/README.md#guard-a-manually-derived-test-against-specification-changes)
that flags changes to the reviewed `.uv` sources in the normal test run.
`unvibe verify --list` shows discovered obligations and their status. A run
records results in `proof-obligations.lock`. For concrete implementations, the
manifest supplies the SUT, carrier and scope, and the kernel selects the verifier
from the specification and binding. Finite safety and simulation can save
witnesses and counterexample paths for deterministic rechecking. Sampled PBT
and MBT counterexamples use their reported seed and path. [Concrete refinements](packages/agents/skills/unvibe-verification/references/concrete-refinements.md) · [Finite model checks](packages/agents/skills/unvibe-verification/references/finite-model-checks.md)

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
pi install npm:@archeonis/unvibe-agents@0.12.0
```

For automatic specialist delegation on Unvibe tasks, add this instruction to
your project’s `AGENTS.md`:

> When using the Unvibe skill, delegate test derivation, implementation, and
> independent assessment to the installed Unvibe specialists as each stage
> becomes ready. Do not ask for separate permission for each launch.

You can also authorize delegation in a single request. In Pi, the coordinator
uses `subagent`, activating it with `subagents_enable` when needed.

If a project-local install (`pi install … -l`) lists the roles but launch fails
with `Unknown agent`, install the same package at user level without `-l`
and restart Pi. This workaround succeeded on Pi 1.10.0 with pi-subagents
0.90.0. Use the same `pi install` source shown above (local path or published
package) and avoid duplicate registrations for the same package. Role listing
alone does not verify launch.

Without the subagent extension, the skills still describe the methodology; the
main agent can perform separate responsibilities and disclose self-review.

## Claude Code

Local trial before publication, from the target project:

```sh
claude --plugin-dir /absolute/path/to/unvibe-agent-kit/packages/agents
```

After the matching package version is available in GitHub Packages, add the
marketplace at a ref whose manifest pins that version. Use the matching release
tag if it exists (here `v0.12.0`), or replace `v0.12.0` with the published commit SHA:

```sh
claude plugin marketplace add 'archeonis/unvibe-agent-kit#v0.12.0'
claude plugin install unvibe@archeonis
```

The marketplace pins the same npm package version as the Pi installation. Use the plugin's main skill (normally /unvibe:unvibe) and its qualified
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

## Codex

Use the Codex plugin archive produced by `npm run pack:codex`. The Agents guide
describes installation and role discovery. [Codex setup](packages/agents/README.md#codex)

## Other runtimes

Install the shared Agent Skills via the runtime's discovery mechanism. Adapt the
three canonical Markdown roles and provide their associated skills and rubrics
using native delegation if supported. The main agent coordinates and interacts
with the user. Report self-review if no isolated delegation is available.

## Smoke test after installing

1. Confirm all seven skills and three roles are discoverable.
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
