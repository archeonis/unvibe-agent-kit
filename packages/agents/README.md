# @archeonis/unvibe-agents

Unvibe's six specification-first, test-driven Agent Skills, eight assessment rubrics and three specialist agent roles. A single npm distribution serves Pi and Claude Code. The shared skills are runtime-neutral; only the native agent profiles differ.

## Usage

Before installing from GitHub Packages, authenticate npm. Use your GitHub
username and a personal access token (classic) with `read:packages` as the
password. Your account must have access to this package.

```sh
npm login --scope=@archeonis --registry=https://npm.pkg.github.com --auth-type=legacy
```

Pi, with nicobailon/pi-subagents (replace `0.2.0` with the desired published version):

```sh
pi install npm:pi-subagents
pi install npm:@archeonis/unvibe-agents@0.2.0
```

Claude Code: once the matching package is available, add the Archeonis marketplace at a tag or commit that pins the published package version and install Unvibe.

```sh
claude plugin marketplace add 'archeonis/unvibe-agent-kit#v0.2.0'
claude plugin install unvibe@archeonis
```

For local use, point Pi's package installer or Claude's --plugin-dir at this package directory. Begin by invoking the Unvibe coordinating skill. It guides elicitation, formal specifications, independent test derivation, implementation and assessment.

Installing the agent kit does not install project tooling. In the target project,
with Node.js 26.15.0 or later and GitHub Packages configured as above, add the
published packages that the project uses directly:

```sh
npm install --save-dev --save-exact @archeonis/unvibe-language@0.1.0
npm install --save-dev --save-exact @archeonis/unvibe-check@0.1.0
```

Use language for `unvibe-validate` and the parser/linker API, and check for
specification-linked Node tests. Check brings in its pinned language dependency;
install language directly if the project invokes the validator or imports its API
by name. See `compatibility.json` for the reference revisions.

The methodology is advisory, not a hard workflow; no runtime hooks, custom executable extensions or verification state are included. No proof is implied by review or passing tests. Read the repository README and publishing instructions for compatibility, development and rollout details.

Source: https://github.com/archeonis/unvibe-agent-kit.
