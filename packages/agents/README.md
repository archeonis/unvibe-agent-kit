# @archeonis/unvibe-agents

Six skills, eight assessment rubrics, and three specialist roles for specification-first, test-driven development in Pi and Claude Code.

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
`npm view @archeonis/unvibe-agents@0.3.1 version`.

Pi, with nicobailon/pi-subagents (replace `0.3.1` with the desired published version):

```sh
pi install npm:pi-subagents
pi install npm:@archeonis/unvibe-agents@0.3.1
```

Claude Code: once the matching package is available, add the Archeonis marketplace at a tag or commit that pins the published package version and install Unvibe.

```sh
claude plugin marketplace add 'archeonis/unvibe-agent-kit#v0.3.1'
claude plugin install unvibe@archeonis
```

For local use, point `pi install` or `claude --plugin-dir` at this package directory. Invoke the Unvibe skill to coordinate requirements elicitation, specification, independent test derivation, implementation, and assessment.

Installing the agent kit does not install project tooling. In the target project,
with Node.js 26.15.0 or later and GitHub Packages configured as above, add the
published packages that the project uses directly:

```sh
npm install --save-dev --save-exact @archeonis/unvibe-language@0.2.0
npm install --save-dev --save-exact @archeonis/unvibe-check@0.2.0
```

Use language for `unvibe-validate` and the parser/linker API, and check for
specification-linked Node tests. Check brings in its pinned language dependency;
install language directly if the project invokes the validator or imports its API
by name. See `compatibility.json` for the reference revisions.

[Repository and development instructions](https://github.com/archeonis/unvibe-agent-kit)
