# Unvibe CLI

Install `@archeonis/unvibe-cli` as a project dev dependency from GitHub Packages.
It provides the `unvibe` executable.

```sh
npm exec -- unvibe validate --root .
npm exec -- unvibe verify --list
npm exec -- unvibe verify
```

`validate` checks syntax and supported static rules. It accepts repeatable
`--entry` and `--module-source MODULE=FILE` options.

Use `unvibe parse FILE.uv ...` for syntax only, or `unvibe validate --root DIR --entry FILE.uv` to load and link `.uv` source. Add `--semantics` to check supported formation rules. With `--json`, validation reports its phase and status with source-located diagnostics; formation diagnostics include the selected declaration ID. None of these commands verifies selected truth claims or establishes point-contract validity.

Run `unvibe verify` to discover `refinement` declarations under `spec/` and trusted Node binding files under `refinements/`, execute their checks, and update `proof-obligations.lock`. Use `--list` to inspect current, stale and unrun checks. Repeat `--obligation KEY_OR_ID` to select named obligations. Ambiguous keys require the exact ID shown in the listing. To replay a generated counterexample, pass its `--seed` and full `--path` with the obligation key. A numeric path replays MBT and a path prefixed with `pbt:` replays targeted PBT.

Use `unvibe verify --changed --json` to run new, stale and technically failed
checks. Combine it with `--obligation` to narrow the selection. Each check has an
`execution` field with `ran`, `reused` or `unavailable` and an `executionReason`
that distinguishes new, stale, technical failure and other cases. Reused results keep their
original verdict and evidence basis. A fresh counterexample still causes a
nonzero exit status. Use regular `verify` to run every selected check or to replay
evidence. A changed run with no work leaves the lockfile untouched.

A configured SUT profile appears as `Module.Refinement@profile` in the
obligation listing. Use that key in `--obligation` for one environment. The
[session adapter guide](../kernel/README.md#managed-sut-sessions) covers
registration and tracked environment inputs.

For a model-check witness or trace, save the JSON report’s `result.detail.evidence` to a file and rerun the source obligation with `--model-replay FILE` using its project-relative path. For a concrete example derived from a finite model path, select the concrete behavior obligation and add `--model-case-from MODEL_OBLIGATION` to the replay command. The source path is rechecked before running the implementation. The example verifies the chosen inputs, outputs and state checkpoints. The path must contain controllable input events throughout.

To run a deterministic property case from a saved inhabitation witness, select
the concrete operation with `--obligation` and name the inhabitation obligation
with `--model-case-from`. Unvibe checks witness membership, carrier membership
and the point contract before importing the implementation.

Repeat `--binding FILE` to replace discovery with explicit project-relative Node binding paths. Use `--json` for machine-readable results on stdout and `--root DIR` to select a project. In JSON binding mode, ordinary project logs written through Node's stdout stream go to stderr. A saved result is shown as stale if confirming its freshness requires a verifier snapshot. A filtered run prepares snapshots only for selected obligations. Both modes validate discovered bindings before filtering. A run exits nonzero unless every selected obligation is accepted. A valid listing exits zero with open obligations.

Use `unvibe verify --entry FILE.uv --request request.json` to select one declaration and judgment (`truth`, `inhabitation`, `inclusion-contract`, or `point-contract`). For scoped inclusion and gluing, select the corresponding formed `.uv` truth claim, not a second CLI-specific evaluator. Example request:

```json
{"target":"Model.Covers","judgment":"truth","args":[],"scope":{"carrier":[["unvibe-point-v1",["int","1"]]],"provenance":"Explicit finite fixture"}}
```

Each point is a versioned transport envelope (use `JSON.parse(encodePoint(point))` in an authoring script). Quotes must refer to the immutable loaded model digest; the canonical decoder verifies their identity and universe rank. The host supplies the complete finite carrier and its provenance; pass `"completeness":"incomplete"` to record an unfinished scope. Exit status zero means the selected valuation was verified. This command does not establish artifact conformance or universal validity.

## Install and publish specification packages

Projects select exact versions in a root `unvibe.json`:

```json
{
  "dependencies": {
    "acme.billing-spec": "1.4.2"
  }
}
```

```sh
unvibe install
unvibe validate
```

Install ORAS for registry access. `unvibe install` resolves transitive dependencies, downloads missing releases, and writes `uv.lock`. Commit the lockfile. CI can use `unvibe install --locked` to restore it without edits. Each installed release is stored at `~/.unvibe/cache/<package>/<version>/`. `UNVIBE_CACHE_DIR` can select an isolated cache. After installation, validation and verification can load the packages offline. Edit the version in the manifest and rerun `install` to upgrade.

If the package exports `Billing`, a consumer writes `import Billing.*` and uses `requires Billing.Amount` to access a provided member. `requires Relation.Pair` also locates the bundled standard library automatically.

To publish a package, use a root manifest with its name, exact version and exported module index:

```json
{
  "name": "acme.billing-spec",
  "version": "1.4.2",
  "modules": {
    "Billing": "spec/billing.uv"
  }
}
```

Put one module per source file under `spec/`. Add a `dependencies` object if the package imports other packages, then run `unvibe install` to prepare them. Authenticate to GHCR with `oras login ghcr.io` as needed, then run `unvibe publish`. In this example the release is stored at `ghcr.io/acme/billing-spec:1.4.2`. Publish a new version for subsequent changes. Both commands accept `--root DIR`. `UNVIBE_REGISTRY` can select a different OCI registry, including a loopback test registry.

To run the registry integration test, start a disposable local OCI Distribution registry, put ORAS on `PATH`, and run the test below from the repository root after building the language and verification packages.

```sh
UNVIBE_TEST_REGISTRY=127.0.0.1:5000 node --test packages/cli/tests/validate.test.ts
```

## Select a plugin

Register trusted installed packages in `package.json` under `unvibe.plugins`.
The kernel chooses observation, model checking or sampling from the `.uv` refinement
and matches it to a declared capability. Observation refinements link the type of the input they need.
`unvibe verify --list --json` reports the check, evidence basis, scope and observation types before any plugin code runs.
Install `@archeonis/unvibe-plugin-fast-check` to enable PBT and MBT.
[Plugin registration and capability matching](../verification/README.md#plugin-registration-and-selection)

## Inspect intent and verification evidence

Run `unvibe intent --root PROJECT` for a text report or add `--json` for a
versioned report. The command reads `intent.json` at the project root and
inspects the existing verification state. It takes fresh input snapshots,
including any trusted acquisition hooks, without running verification checks
or updating `proof-obligations.lock`.

A confirmed decision records its stable ID, provenance, approval and canonical
declaration links. Keep the rule itself in `.uv`.

```json
{
  "version": 1,
  "decisions": [{
    "id": "permit.revoked",
    "state": "confirmed",
    "source": "permit workshop, decision 1",
    "approval": { "by": "permit owner", "evidence": "transcript/1" },
    "links": [{ "entry": "spec/permit.uv", "declaration": ["Permit", "DeniedReview"] }]
  }]
}
```

Use `assumption`, `delegated`, or `open` with a `note` for other decision
states. A `retirement` record contains a `reason` and a separate `approval`.
The original decision remains in the report. Link a renamed declaration
explicitly and keep the original decision ID.

An independent reviewer can record a `review` with their `by` identity, an
`outcome` of `aligned` or `misaligned`, a `rationale`, and the reported
`semanticReview.fingerprint`. The report separates absent, current and stale
reviews. It also distinguishes a governing rule from a model subject or
query condition, and labels checks that exercise expected findings.

## Link a finite model scope to a sampling run

Link `sampling Module.Scope` on the model and concrete refinements. Run the
model check, then require its current evidence when running the implementation.

```sh
unvibe verify --obligation Checkout.Safety --json
unvibe verify --obligation Checkout.Trace@test --scope-proof Checkout.Safety --json
unvibe verify --obligation Checkout.Trace@test --scope-proof Checkout.Safety --coverage-replay saved.json --json
```

The last command expects the saved `detail.samplingReplay` envelope from the
scoped run. Repeat `--scope-proof` for additional required model obligations.
[Shared scopes and generated setup](../kernel/README.md#shared-finite-sampling-scopes)

## Exhaustive trace coverage

For an explicit deterministic `Step` binding without passive events, run
`unvibe verify --obligation Counter.ImplementationRefines --trace-coverage ./coverage.json --json`.
This mode checks the initial observation and all admitted prefixes through
the declared depth. An unavailable required abstract outcome leaves the
check open.

The explicitly trusted coverage file has an `id` and an `attestations` array.
An attestation contains `claim` and `modelDigest` from the JSON listing's
`claim.declarationId` and `claim.modelDigest`, `artifact` and `symbol` from
the SHA-256 `specificationDigest` of the declaring `.uv` file, and a
`sourceDigests` map from project-relative executable paths to SHA-256
digests. Include all selected source files and declared runtime inputs.
Supply `reset` and `determinism` justifications and set
`"passiveEvents":"none"`. The reset argument must cover all
behavior-relevant state, including shared module state. Missing or stale
pins leave the check open before loading the implementation.

## Language server

Configure your editor's LSP client for `.uv` files with language ID `unvibe`.
Run the local executable over stdio. The following configuration uses a command and argument list.

```json
{
  "command": "/path/to/project/node_modules/.bin/unvibe",
  "args": ["lsp", "--root", "/path/to/project"]
}
```

The server provides syntax and linkage diagnostics, document symbols,
go-to-definition, and syntax highlighting through full LSP semantic tokens.
Clients that support semantic highlighting can color reserved words, strings,
numbers, comments, and symbolic operators as you edit `.uv` files.
Changes in open files, including imports, are checked before
saving. New files get syntax checking and symbols until their first save enables
linking. If you omit `--root`, the server uses the editor's single workspace
folder or the process working directory. Specify a root for a multi-root
workspace. Pass repeatable `--module-source MODULE=FILE` arguments for wildcard imports.

## MCP server

Register the installed executable as a local stdio server.

```json
{
  "mcpServers": {
    "unvibe": {
      "command": "/path/to/project/node_modules/.bin/unvibe",
      "args": ["mcp", "--root", "/path/to/project"]
    }
  }
}
```

`unvibe_validate` checks syntax, linkage and structural rules and returns
structured diagnostics with source locations. Pass an `entries` array of
project-relative `.uv` paths or omit it to check the project's `spec/` tree.
Wildcard imports accept the same repeatable `--module-source` arguments.

Add `--enable-obligations` if you trust the project's verification bindings.
`unvibe_obligations_list` lists obligations and planned checks.
`unvibe_obligations_status` returns the same saved-state report as
`unvibe verify --list --json`. These tools can load trusted Node bindings and
use the verifier's listing mode, which leaves `proof-obligations.lock`
unchanged and does not run verifiers.

## Generate UV artifacts

Register output targets in the project's `package.json`.

```json
{
  "unvibe": {
    "generate": [
      { "generator": "docs.markdown", "output": "docs/spec" },
      { "generator": "typescript.sut", "output": "src" }
    ]
  }
}
```

Run `unvibe generate --list` to see the available generators. Use `--only <id>`
to select configured targets, `--dry-run` to preview changes or `--check` to
detect missing or stale output. The check exits with 1 on drift. Usage and
generation errors exit with 2. Entry selection and wildcard import mappings
work as they do with `validate`.

`docs.markdown` writes an index and pages for the selected modules.
`typescript.sut` writes contracts in `contracts/` and initial implementations
in `implementations/` below its output directory. Generated contracts can be
updated on subsequent runs. Implementation files are created once, and old
files are kept when a refinement is removed. Stateful outputs use
`@archeonis/unvibe-sut-api`.

To print a single contract without reading generation targets, run
`unvibe generate --sut Orders.Submit --entry spec/orders.uv`.
The original `generate-sut --entry FILE --refinement Module.Name` remains a
compatibility command.

### Derive checks for an approved surface

Add a version 1 **obligation-surfaces.json** in the project root and link its
surface to the same entry and declaration as the governing **intent.json**
decision. This example derives non-vacuity and constructivity for a point
contract called **Order.Total**. The **Order.Inputs** declaration returns a
set of named argument records supplying the valuations.

~~~json
{
  "version": 1,
  "surfaces": [{
    "id": "total",
    "decision": "order.total-defined",
    "entry": "spec/order.uv",
    "declaration": ["Order", "Total"],
    "kind": "operation",
    "scope": {
      "population": ["Order", "Inputs"],
      "complete": true,
      "workLimit": 100
    }
  }],
  "waivers": []
}
~~~

~~~sh
unvibe verify --changed
unvibe intent --json
~~~

The intent report shows each candidate, its disposition, and the evidence
under the governing decision. A waiver names the decision, surface, judgment,
and any premise slot, and includes its reviewer and reason. A separate
**evaluationCarrier** with its own **evaluationComplete** flag supplies
points for evaluating scoped expressions inside the specification.

A **premises** surface names the predicates in a conjunction with stable
IDs. An **initializer** checks whether the domain has a member in the
selected population. A **composition** checks whether a guarantee implies
a peer assumption. The implication can hold if the guarantee is never
enabled. Pair it with a consistency or non-vacuity check for feasibility.

A **preservation** surface selects a **Behavior.MappedRefinement**. A
**behavior** surface names a target predicate and can add a trigger for a
leads-to check. Reachability and preservation use the linked graph
population. The **environment** value describes the context of that graph.
Its transitions supply the executable environment model. Choose **none**,
**weak**, or **strong** fairness. Weak and strong fairness require a
**fairnessAction** predicate over two states. A leads-to result is
conditional on the trigger. Add a reachability surface for the trigger when
it must be reachable.

An existence witness can establish feasibility in an incomplete scope.
Absence and universal results need complete evidence for the selected scope.
Constructivity and non-vacuity remain separate obligations.
