# Unvibe check

`@archeonis/unvibe-check` links ordinary Node tests to canonical Unvibe declarations.
It depends on the public `@archeonis/unvibe-language` API. It does not depend
on a workflow engine or require any agent, state, or environment flags.

## Install in a project

Use Node.js **26.15.0 or later**. Configure npm for the `@archeonis` scope at
`https://npm.pkg.github.com`. Authenticate with
`npm login --scope=@archeonis --registry=https://npm.pkg.github.com --auth-type=legacy`
using your GitHub username and a classic PAT with `read:packages` as the password.
Your GitHub account needs access to both check and its pinned language dependency.
Once the version is published, run from the target project:

```sh
npm install --save-dev --save-exact @archeonis/unvibe-check@0.1.0
```

This also installs the pinned language dependency. Add `@archeonis/unvibe-language`
directly if you use the validator or import from that package by name. To try the
packages locally before publication, install both built archives in one command:

```sh
npm install --save-dev /absolute/path/archeonis-unvibe-language-0.1.0.tgz /absolute/path/archeonis-unvibe-check-0.1.0.tgz
```

## Develop in this repository

Run from the repository root:

```sh
npm ci
npm run build -w @archeonis/unvibe-language
npm run build -w @archeonis/unvibe-check
npm test -w @archeonis/unvibe-check
```

The root `@archeonis/unvibe-check` export also re-exports the language API, and
`@archeonis/unvibe-check/Unvibe.g4` exports the grammar.

## Link and execute a check

Import `check` from `@archeonis/unvibe-check`. Supply a project-relative
`specification` entry, a declaration `target`, and the declared `method`,
`oracle`, and `scope`; `projectRoot` defaults to the current directory.
Await the check inside the test and run it with the project's test command
(or `node --test` for Node tests). Use a callback when the test can assert behavior directly. Use structured
observations to compare an independent expectation to the implementation and,
optionally, a projection from the loaded specification. Each callback receives
`{ spec, target }`. A regression requires a nonempty `regressionId`.

For multiple roots, pass an array as `specification` and name the canonical
project-relative `entry` to select from. Pass `moduleSources` as a
`ReadonlyMap<string, string>` for explicit wildcard import mappings. A module
or external module is selected with `target: { module: ["Orders"] }`; this
uses the entry's import closure and does not change member visibility.

The structured form awaits `expected`, then optional `specification`, then
`actual`, stopping at the first failure. Values must survive a strict JSON
round trip: use null, booleans, strings, finite numbers other than negative
zero, dense arrays and plain objects with JSON values. Cycles, BigInt, dates,
sparse arrays, and undefined properties cannot be used as observation values.
A successful call resolves with no value. `CheckError.failure` discriminates:

| Kind | Stage |
| --- | --- |
| `setup` | `definition`, `load`, or `selection`; no test callback ran |
| `execution` | `callback`, `expected`, `specification`, `actual`, or `report`; the original error is in `cause` |
| `mismatch` | `specification` or `actual`; includes expected and observed values |

A callback assertion is a test failure, not automatically a counterexample to
the canonical rule. The declaration link, the reviewed correspondence between
the rule and test, and the scoped execution outcome are separate evidence.
Neither a no-op callback, a missing specification observation, nor metadata
such as `method: "exhaustive"`, `scope`, `oracle`, or `obligationId` proves
any semantic claim.

## Optional execution reports

Pass `{ onReport }` as the third argument to receive the canonical entry and
declaration ID, the declared method, oracle, scope and optional IDs, and the
execution outcome. The hook is awaited and runs once per resolved, executed
check. It receives no observation values or exception messages. Setup errors
before execution produce no report. A hook failure is a `report` execution
error; if the check itself also failed, an `AggregateError` keeps both errors.

There is no JSON sink or persistent registry. `scope` is caller-provided data,
not necessarily JSON or safe to export; redact it and validate it before
implementing a serializer. Errors may include the scope, cause message and
expected or observed values; avoid sensitive test data or redact diagnostics
before sharing them. Reports attest only to invocations that occurred.
They cannot show absent calls, coverage, oracle independence, or proof.

## Executable patterns

[`tests/examples.test.ts`](tests/examples.test.ts) uses the public imports and
the canonical [example entries](examples/spec/). The bounded invariant
exercises queue size through saturation; the seeded fast-check property samples
both sides of an exclusive integer bound; the model-based test compares push
traces to a reference queue; the regression checks the boundary witness; and
the byte metric measures the actual artifact, including its newline. The
regression demonstrates an actual mismatch on the off-by-one baseline before
passing against the conforming realization. The metric also has a failing
artifact example. From a consumer with the matching language and check packages
installed, add `fast-check@4.11.0` as a development dependency, then run:

```sh
mkdir -p unvibe-demo
cp -R node_modules/@archeonis/unvibe-check/{tests,examples} unvibe-demo/
node --test unvibe-demo/tests/examples.test.ts unvibe-demo/tests/challenge.test.ts
```

Copying the sources out of `node_modules` lets Node strip TypeScript. The
challenge test alone needs no `fast-check`.

These are finite and sampled tests, not proofs. An independently derived
oracle can interpret just the relevant canonical rule; do not build a generic
DSL evaluator into each test. A specification-only check can probe a concrete
contradictory input, and a refinement-only check can compare scoped abstract
and concrete behavior when those observations are meaningful. Do not treat
either as verification of unobserved behavior or of every refinement claim.

## Explicit alternate challenge

Use `challenge(definition, { alternate: { replaces, file }, project, expected })`
when testing whether an independent expectation at a specific input detects a
plausible alternate specification. For example, project membership at `5n` from
`int where self < 5`; the alternate `self <= 5` changes that observation, while
`self < 4` survives this input. The [challenge tests](tests/challenge.test.ts)
show both outcomes. The ordinary regression and installed smoke test use the
same supported language projection without deriving their expectation from it.

Keep alternate fixtures inside `projectRoot` but outside `spec/`, so the default
validator does not discover them as canonical entries. Relative imports in an
alternate resolve from the replaced file's directory. The helper loads both
configurations without changing baseline bytes and
requires the same selected entry, declaration identity, kind and source path.
The caller is responsible for a meaningful common scope and one deterministic
projection across both graphs. Results separate setup failures (including an
invalid or incomparable alternate) from observation errors and valid
comparisons. `distinguishes` means the baseline matched the independent
expectation and the alternate did not. A surviving alternate is not evidence
of equivalence. There is no realization run, automatic challenge, or workflow
configuration in this API.

## Legacy managed workflow

Managed v4 bindings must explicitly import `check` from
`@archeonis/unvibe-check/legacy`. This entry preserves the old string-entry API,
runner diagnostics and challenge protocol. Ordinary inputs never activate
that protocol. Keep unmanaged tests on the root export and migrate only tests
that still run through a managed workflow. Load and selection errors on the
root export are now wrapped in `CheckError`; inspect `cause` for the
original language exception.
