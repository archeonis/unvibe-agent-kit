# Unvibe CLI

Install `@archeonis/unvibe-cli` as a project dev dependency from GitHub Packages.
It provides the `unvibe` executable; it does not modify project scripts.

```sh
npm exec -- unvibe validate --root .
npm exec -- unvibe verify --list
npm exec -- unvibe verify
```

`validate` checks syntax and supported static rules. It accepts repeatable
`--entry` and `--module-source MODULE=FILE` options. It replaces the old
`unvibe-validate` executable.

Use `unvibe parse FILE.uv ...` for syntax only, or `unvibe validate --root DIR --entry FILE.uv` to load and link `.uv` source. Add `--semantics` to check supported formation rules. With `--json`, validation reports its phase and status with source-located diagnostics; formation diagnostics include the selected declaration ID. None of these commands verifies selected truth claims or establishes point-contract validity.

Run `unvibe verify` to discover `refinement` declarations under `spec/` and trusted Node binding files under `refinements/`, execute their checks, and update `proof-obligations.lock`. A `.uv` refinement can select a truth claim, declare scoped safety, deadlock, leads-to or simulation, or bind a concrete manifest. The kernel reports the selected verifier. Use `--list` to inspect current, stale and unrun checks without executing verifiers or writing state. Repeat `--obligation KEY_OR_ID` to select named obligations. Ambiguous keys require the exact ID shown in the listing. To replay a generated counterexample, pass its `--seed` and full `--path` with the obligation key. For stateful refinements, a numeric path replays MBT and a path prefixed with `pbt:` replays targeted PBT. For a model-check witness or trace, save the JSON report’s `result.detail.evidence` to a file and set `replay` to that project-relative file in the scope JSON, then rerun the same obligation. This rechecks the supplied evidence with the selected plugin. Install TLC for safety, deadlock and leads-to. Simulation uses Alloy for the relation and TLC for progress. A missing matching plugin leaves the model claim open.

Repeat `--binding FILE` to replace discovery with explicit project-relative Node binding paths. Use `--json` for machine-readable results on stdout and `--root DIR` to select a project. In JSON binding mode, ordinary project logs written through Node's stdout stream go to stderr. A saved result is shown as stale if confirming its freshness requires a verifier snapshot. A filtered run prepares snapshots only for selected obligations. Both modes validate discovered bindings before filtering. A run exits nonzero unless every selected obligation is accepted. A valid listing exits zero with open obligations.

Use `unvibe verify --entry FILE.uv --request request.json` to select one declaration and judgment (`truth`, `inhabitation`, `inclusion-contract`, or `point-contract`). For scoped inclusion and gluing, select the corresponding formed `.uv` truth claim, not a second CLI-specific evaluator. Example request:

```json
{"target":"Model.Covers","judgment":"truth","args":[],"scope":{"carrier":[["unvibe-point-v1",["int","1"]]],"provenance":"Explicit finite fixture"}}
```

Each point is a versioned transport envelope (use `JSON.parse(encodePoint(point))` in an authoring script). Quotes must refer to the immutable loaded model digest; the canonical decoder verifies their identity and universe rank. The host supplies the complete finite carrier and its provenance; pass `"completeness":"incomplete"` to record an unfinished scope. Exit status zero means the selected valuation was verified. This command does not establish artifact conformance or universal validity.

## Select a plugin

Register trusted installed packages in `package.json` under `unvibe.plugins`.
The kernel chooses observation, model checking or sampling from the `.uv` refinement
and matches it to a declared capability. Concrete predicate manifests can
also name their observation package directly. `unvibe verify --list --json`
reports the selected capability for concrete and model refinements before any plugin code runs.
Install `@archeonis/unvibe-plugin-fast-check` to enable PBT and MBT.
[Plugin registration and capability matching](../verification/README.md#plugin-registration-and-selection)

## Migrating to `verify`

Replace `refinement list`, `obligations list` and `obligations status` with `verify --list`. Replace `refinement verify` and `obligations evaluate` with `verify`, optionally selecting an obligation by key or exact ID. The former register, scaffold and review commands have no replacement: declare bindings explicitly and run their selected verifiers.

Move trusted artifact registrations into a `*.refinement.ts` or `*.refinement.mts` binding using `createUnvibe` and `pinnedArtifact`. Use derived examples from an operation manifest or an explicit `examples` binding to check selected cases. Declare specification-only truth checks in `.uv`, or use `specificationObligation` in a trusted Node binding. JSDoc, prior configuration files and old reviews do not create obligations or make them current. If `unvibe-verification.lock.json` contains current `unvibe-verification-v1` state, move it to `proof-obligations.lock` after making sure the destination is free. If the destination contains a retired lock format, archive that file outside the workflow first. The CLI rejects retired formats without rewriting them.

For an explicit deterministic `Step` binding without passive events, run
`unvibe verify --obligation Counter.ImplementationRefines --trace-coverage ./coverage.json --json`.
This mode checks the initial observation and all admitted prefixes through
the manifest depth. An unavailable required abstract outcome leaves the
check open.

The explicitly trusted coverage file has an `id` and an `attestations` array.
An attestation contains `claim` and `modelDigest` from the JSON listing's
`claim.declarationId` and `claim.modelDigest`, `artifact` and `symbol` from
the concrete manifest, the SHA-256 `manifestDigest` of that file, and a
`sourceDigests` map from project-relative executable paths to SHA-256
digests. Include all selected source files and declared runtime inputs.
Supply `reset` and `determinism` justifications and set
`"passiveEvents":"none"`. The reset argument must cover all
behavior-relevant state, including shared module state. Missing or stale
pins leave the check open before loading the implementation.
