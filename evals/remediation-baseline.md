# Remediation baseline

Measured on 2026-12-17 at `af361d8e28305c810a30b5dc8f83a2903031bf34`, before remediation edits, with Node 26.15.0 and npm 11.21.3. All commands below ran at the workspace root; generated tracked files remained unchanged.

| Command | Exit | Observation |
|---|---:|---|
| `npm ci` | 0 | Installed 22 packages; audit reported no vulnerabilities. |
| `npm run build` | 0 | Regenerated native profiles and manifests, copied the grammar, and built both libraries. |
| `npm test` | 0 | Static agent/package validation; 13 language tests and 16 check tests passed. |
| `npm run pack:check` | 0 | 47 agent package files, one shared skill tree, native agents and hidden Claude manifest. |
| `npm run prepare:pack-cache` | 0 | Cache preparation ran without errors. |
| `npm run test:pack` | 0 | Packed-artifact install and canonical validate/check smoke test passed in a clean consumer. |

## Inventory and scope decisions

- Root: private npm workspace 0.3.0, lockfile v3. Workspace package versions: agents 0.3.2, language 0.2.0 and check 0.2.0. Both libraries require Node >=26.15.0. A separate language lockfile is also tracked.
- Language exports the library, `unvibe-validate`, grammar, standard library and examples. The canonical grammar is `packages/language/grammar/Unvibe.g4`; v7 references are in `packages/agents/skills/unvibe-specification/references/v7/` and the stdlib is in `packages/language/stdlib/`. The packaged skill grammar was byte-identical to the canonical grammar. Check exports its public library, legacy entry point and copied grammar.
- `packages/agents/agent-definitions/` is the canonical source for the three specialists. `npm run build:agents` generates both native runtime profiles and Claude manifests. `npm run validate` checks the shared skill tree, profile bodies and output metadata. Neither these checks nor installing a package tests live agent behavior.
- Preserve the v7 grammar, existing manual verification and runner choice, public interfaces where compatible, optional runtime integrations, and the shared Pi/Claude core. New executable semantics belong in the language library, with explicit support limits; check remains test binding rather than a second evaluator.
- Both `pi` and `claude` executables were found on PATH. No live agent evaluation is implied by that discovery. Compare actual artifacts against [the scenario criteria](scenarios.md); keep live outcomes separate from repository and packaging checks.
