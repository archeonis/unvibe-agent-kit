# @archeonis/unvibe-agents

Unvibe's six specification-first, test-driven Agent Skills, eight assessment rubrics and three specialist agent roles. A single npm distribution serves Pi and Claude Code. The shared skills are runtime-neutral; only the native agent profiles differ.

## Usage

Pi, with nicobailon/pi-subagents:

```sh
pi install npm:pi-subagents
pi install npm:@archeonis/unvibe-agents@0.2.0
```

Claude Code: add the published Archeonis marketplace and install Unvibe, once the matching package and marketplace are available.

```sh
claude plugin marketplace add archeonis/unvibe
claude plugin install unvibe@archeonis
```

For local use, point Pi's package installer or Claude's --plugin-dir at this package directory. Begin by invoking the Unvibe coordinating skill. It guides elicitation, formal specifications, independent test derivation, implementation and assessment.

The language and check dependencies are deliberately not installed into the agent runtime through this package. The project installs its compatible check library separately. Reference versions are recorded in compatibility.json.

The methodology is advisory, not a hard workflow; no runtime hooks, custom executable extensions or verification state are included. No proof is implied by review or passing tests. Read the repository README and publishing instructions for compatibility, development and rollout details.

Source: https://github.com/archeonis/unvibe (intended repository).
