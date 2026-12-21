# Unvibe CLI

Install `@archeonis/unvibe-cli` as a project dev dependency from GitHub Packages.
It provides the `unvibe` executable; it does not modify project scripts.

```sh
npm exec -- unvibe validate --root .
npm exec -- unvibe obligations list
npm exec -- unvibe obligations status
npm exec -- unvibe obligations evaluate
npm exec -- unvibe obligations review RELATION_ID OBLIGATION_ID BINDING_ID
```

`validate` checks syntax and supported static rules. It accepts repeatable
`--entry` and `--module-source MODULE=FILE` options. It replaces the old
`unvibe-validate` executable.

Use `unvibe parse FILE.uv ...` for syntax only, or `unvibe validate --root DIR --entry FILE.uv` to load and link `.uv` source. Add `--semantics` to check supported formation rules. With `--json`, validation reports its phase and status with source-located diagnostics; formation diagnostics include the selected declaration ID. None of these commands verifies selected truth claims or establishes point-contract validity.

Run `unvibe verify` to discover trusted `*.refinement.ts` and `*.refinement.mts` binding files, execute their checks, and update `unvibe-verification.lock.json`. Use `--list` to inspect current, stale and unrun checks without executing verifiers or writing state. Repeat `--binding FILE` to replace discovery with explicit project-relative binding paths, and repeat `--obligation KEY_OR_ID` to select named obligations; ambiguous keys require the exact ID shown in the listing. Use `--json` for machine-readable results on stdout and `--root DIR` to select a project. In JSON binding mode, ordinary project logs written through Node's stdout stream go to stderr. A filtered listing or run prepares snapshots only for selected obligations, but still validates the discovered bindings before filtering. A run exits nonzero unless every selected obligation is accepted; a valid listing exits zero even with open obligations.

Use `unvibe verify --entry FILE.uv --request request.json` to select one declaration and judgment (`truth`, `inhabitation`, `inclusion-contract`, or `point-contract`). For scoped inclusion and gluing, select the corresponding formed `.uv` truth claim, not a second CLI-specific evaluator. Example request:

```json
{"target":"Model.Covers","judgment":"truth","args":[],"scope":{"carrier":[["unvibe-point-v1",["int","1"]]],"provenance":"Explicit finite fixture"}}
```

Each point is a versioned transport envelope (use `JSON.parse(encodePoint(point))` in an authoring script). Quotes must refer to the immutable loaded model digest; the canonical decoder verifies their identity and universe rank. The host supplies the complete finite carrier and its provenance; pass `"completeness":"incomplete"` to record an unfinished scope. Exit status zero means the selected valuation was verified. This command does not establish artifact conformance or universal validity.

## Artifact refinement

Use an explicit local `refinements.config.mts` (or `.mjs`) exporting a `defineRefinementProject` factory. It returns a `createUnvibe` runtime and its `RefinementDeclaration` / `VerificationRequest` pairs. Configuration is trusted host code, not a `.uv` import. The commands share the public library registry, point codec and verifier:

```sh
npm exec -- unvibe refinement list --config refinements.config.mts
npm exec -- unvibe refinement register withdraw --config refinements.config.mts
npm exec -- unvibe refinement verify withdraw --config refinements.config.mts
```

`list` and `register` report configured claims without running the targets. The configuration is the durable registration source; these commands do not write a second registry. `verify` acquires observations and emits the same JSON report as `verificationJSON` in the library. Successful samples report `not-falsified`, never `verified`. See the [verification package](../verification/README.md#artifact-refinement) for policies, acquisition and evidence.

## Obligations

 Every annotated result contract in `spec/**/*.uv` carries a *reasoned*
obligation about the specification itself; `review` records that it was reasoned about and the record reopens when the
declaration changes. A test attaches a *verified* obligation to a declaration with an `@unvibe-verifies` JSDoc tag,
and the commands evaluate and track it. See the
[reference](https://github.com/archeonis/unvibe-agent-kit/blob/main/packages/verification/README.md#obligations-reasoning-and-verifiers).
No configuration is needed.

```sh
npm exec -- unvibe obligations scaffold Accounts.Deposit --implementation src/deposit.ts#deposit --numbers
```

`scaffold` writes a test, `tests/unvibe/accounts-deposit.test.ts`, that derives its cases and oracle from the
specification (it needs `fast-check` installed). It never overwrites a file, and the implementation mapping it
contains is for you to review.

An optional `unvibe.json` sets `specificationRoot`, `specification`, `moduleSources` and `verification`. If exactly one
of `obligations.config.mjs`, `.js`, `.mts` or `.ts` exists in the working directory, its default-exported
`createObligationWorkflow()` replaces the derivation. TypeScript configuration uses Node's native type stripping, so
keep it to erasable syntax.

List and status do not write to disk. Status exits with 1 if the inventory changed or an obligation is neither
corroborated nor reasoned; verified obligations without a verifier are open unless `--allow-unbound` is given, and
missing reasoning is always open. Evaluate and review update `proof-obligations.lock`; evaluation never reviews. A
reasoned obligation needs no binding id when reviewed. Use `--json` for machine-readable output, or `list --details`
to include statements and comparisons. Usage or configuration errors in obligations commands exit with 2.
