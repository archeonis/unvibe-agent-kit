# CI test inventory

The [repository test gate](scripts/test-gate.sh) runs with Node 26.15.0 on the exact merge candidate. The release workflow uses the full gate on explicit publication requests. Automatic pull-request and push verification uses the same diff classifier as integration.

| Area | Checks |
| --- | --- |
| Root, language and specs | Clean npm installation, parser regeneration check, build, tracked diff check, strict semantics audit, `npm test` and test-run audit. The root npm test runs workspace validation, semantic acceptance, CLI spec validation and scenario tests. |
| Workspace tests | The language, kernel and Pi judge test commands discover their tracked suites. The CLI test command explicitly lists its four suites. Workspaces without a separate suite are covered by workspace builds and consumer tests. |
| Packages and backends | Tarball checks, offline package-cache preparation, clean npm consumer tests with checksum-pinned Alloy and TLC, and the Codex plugin bundle test. |
| Git integration | The shell regression suite exercises merge preparation, exact-SHA publication, atomic ref updates and local cleanup with disposable Git repositories. |
| Agent workflows and documentation | Repository support files, including the Release Please config and manifest, share the workspace validation and package checks. Changes to trusted integration or gate files require maintainer review in Agent OS Inbox. |

The [inventory check](scripts/check-test-inventory.mjs) compares tracked root entries, manifests, test scripts and recognized suites with this map. Markdown files directly under `docs/plans/` may introduce the `docs/` root. The current-version inventory excludes `next/`. Successor manifests and test runners belong to its own workspace. When adding a runner or workspace, update both the inventory and the gate invocation. Place new tests within a suite discovered by its runner, or update the runner and inventory together.

The Z3 workspace is allowed at its exact manifest path once present. It has no separate test entry point and uses the existing clean consumer and model-engine suites.

## Diff-based merge test selection

The merge workflow classifies the exact candidate diff against its prepared
main parent with the trusted [classifier](scripts/merge-test-scope.sh).
The [scoped runner](scripts/scoped-test-gate.sh) verifies that selection and
checks whitespace and the repository test inventory.

| Effective change | Verification |
| --- | --- |
| Changes limited to `next/` (including its root entry or file-mode changes), or an empty effective diff | Diff/whitespace check only, with no current-version test, build or dependency installation. |
| Ordinary Markdown in `docs/plans/`, `examples/`, and root `README.md`, `PUBLISHING.md` and `REFINEMENT-VERIFIER-CONTRACT.md` | Documentation gate with diff and inventory checks. |
| Recognized CLI, language, kernel or Pi judge test sources | The corresponding workspace test suite. Kernel test sources packaged in the kernel tarball use the full gate. |
| CLI entry point code in `packages/cli/bin/` | CLI tests, scenario tests and clean consumer checks, including model-engine integration. |
| Alloy, TLC or Z3 implementation modules | Clean consumer and model-engine tests. |
| Agent definitions, skill prose, runtime profiles or agent package README | Agent validation, pack checks and the Codex bundle test. |
| Shared dependencies, package manifests or locks, language or kernel source, other unclassified paths, mode changes or an empty effective diff | Full repository gate. |

Only paths outside `next/` contribute to legacy suite selection. A mixed diff runs the union of affected legacy areas, or the full legacy gate when a legacy path independently requires it. Git reports renames as separate old and new paths. For example, moving a legacy source under `next/` still requires checking the legacy deletion. Internal changes under `next/` never widen the gate.

## Successor CI

The [candidate workflow](workflows/candidate.yml) checks a separate [runner and manifest inventory](candidate-inventory.json). Candidate prose changes stop after inventory validation. Executable candidate changes also run the `next/` layout and isolated package smoke checks. Root product test selection continues to use the existing classifier. Updates to the candidate workflow or inventory go through the reviewed gate-change path.

An isolated main-branch registry consumer runs H01–H03 binding checks and the H02 conformance harness. [Candidate evidence verification](workflows/candidate-evidence.yml) authenticates GitHub runner, archive and independent approval provenance before handing a final bundle to the local semantic gate.

Pull requests are checked against the first parent of the tested merge commit. Pushes to main are checked against the event's previous commit. An unavailable or inconsistent diff fails selection before tests run. Explicit publication and registry verification keep their existing separate checks. Integration still publishes only the exact tested candidate.
