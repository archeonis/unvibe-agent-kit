# Unvibe check

`@archeonis/unvibe-check` links ordinary Node tests to canonical Unvibe declarations.
It uses the public `@archeonis/unvibe-language` API to load and select declarations.

## Install in a project

Use Node.js **26.15.0 or later**. This package is published to GitHub Packages,
not npmjs.org. Configure the `@archeonis` scope and authenticate:

```sh
npm config set @archeonis:registry https://npm.pkg.github.com --location=user
npm login --scope=@archeonis --registry=https://npm.pkg.github.com --auth-type=legacy
```

Use your GitHub username and a personal access token (classic) with
`read:packages` as the password. Your account needs access to both check and
its pinned language dependency. Do not commit the token.
Once the version is published, run from the target project:

```sh
npm install --save-dev --save-exact @archeonis/unvibe-check@0.4.0
```

This also installs the pinned language dependency. Add `@archeonis/unvibe-language`
directly if you use the validator or import from that package by name. To try the
packages locally before publication, install both built archives in one command:

```sh
npm install --save-dev /absolute/path/archeonis-unvibe-language-0.3.0.tgz /absolute/path/archeonis-unvibe-check-0.4.0.tgz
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
`{ spec, target }`. The callback can ignore both: `check` does not interpret the selected model or validate the assertions. A regression requires a nonempty `regressionId`. For a nondeterministic result, use a native assertion such as `assert.ok(permitted.has(await observeActual()))` inside the callback instead of choosing one expected outcome. An unsupported observation must throw or be recorded explicitly by the runner, not silently return from the callback.

For multiple roots, pass an array as `specification` and name the canonical
project-relative `entry` to select from. Pass `moduleSources` as a
`ReadonlyMap<string, string>` for explicit wildcard import mappings. A module is selected with `target: { module: ["Orders"] }`; this
uses the entry's import closure and does not change member visibility.

The structured form awaits `expected`, then optional `specification`, then
`actual`, stopping at the first failure. Values must survive a strict JSON
round trip: use null, booleans, strings, finite numbers other than negative
zero, dense arrays and plain objects with JSON values. Cycles, BigInt, dates,
sparse arrays, and undefined properties cannot be used as observation values.
Project exact integers as decimal strings, never as imprecise numbers. For sets or maps, use a documented, lossless deterministic array encoding that preserves semantic identity; use native assertions instead where no faithful JSON projection exists.
A successful call resolves with no value. `CheckError.failure` discriminates:

| Kind | Stage |
| --- | --- |
| `setup` | `definition` (for example, unknown method or oracle labels, non-string IDs, malformed check arguments or report hooks), `load`, `selection`, or `freshness`; no test callback ran |
| `execution` | `callback`, `expected`, `specification`, `actual`, or `report`; the original error is in `cause` |
| `mismatch` | `specification` or `actual`; includes expected and observed values |

Structured observations are resolved in execution order: `expected`, optional `specification`, then `actual`. A missing or non-callable `actual` is an `execution/actual` error if it is still invalid when that stage is reached; earlier observations may already have run. Without a report hook, a successful check does not read the reporting scopes.

A callback assertion is a test failure, not automatically a counterexample to
the canonical rule. The declaration link, the reviewed correspondence between
the rule and test, and the scoped execution outcome are separate evidence.
Neither a no-op callback, a missing specification observation, nor metadata
such as `method: "exhaustive"`, `scope`, `oracle`, or `obligationId` proves
any semantic claim.

For supported v7 declarations, the root export re-exports `createSpecificationOracle`
from the language package. A callback can derive it from `spec` and `target.id`
and compare its verdict to an actual observation. Check both the compilation
and evaluation discriminants before using the verdict; an unsupported result
is not an acceptance, a rejection or an instruction to skip silently. Earlier
manual bindings and the legacy export do not need to migrate.

## Guard a manually derived test against specification changes

After reviewing the test's expectations, boundary cases and scope against the
current specification, obtain a fingerprint with the same binding the test uses:

```js
import { readSpecificationFingerprint } from "@archeonis/unvibe-check";

console.log(await readSpecificationFingerprint({
  specification: "spec/domain.uv",
  target: ["Domain", "Percentage"],
}));
```

Copy the output into `reviewedSpecificationFingerprint` in the test's `check()`
definition, or in committed test metadata passed to it. Supply the same
`projectRoot`, `entry`, and `moduleSources` if used by the test. Run the normal
test command in CI. Do not compute the reviewed value during the test or
refresh it automatically in CI: that would compare the current source to itself.

The fingerprint identifies the canonical entry, selected declaration and its
entry's transitive file-import graph (paths, source digests, resolved import
edges). Edits to comments or unrelated declarations within that graph can flag a
review. Roots outside the selected entry's graph are not hashed, but still must
load and link if requested. Moving an otherwise identical checkout does not change
the fingerprint. The reader only loads the model; it never writes a review marker.

A mismatch raises `CheckError` with `failure.kind === "setup"` and
`failure.stage === "freshness"`, plus `entry`, `targetId`, `reviewedFingerprint`
and `currentFingerprint`. No test observation or report runs. Review against
the current contract before recording the new fingerprint, even if no assertions
need changing. A matching marker neither proves a review occurred nor validates
the oracle or test coverage. Leave the field absent to retain ordinary execution;
this option is not part of the legacy API.

## Optional execution reports

Pass `{ onReport }` as the third argument to receive the canonical entry and
declaration ID, the declared method, oracle, scope and optional IDs, and the
execution outcome. Optional additive metadata: `oracleOrigin` (`manual` includes LLM-assisted derivation; also `interpreted`, `generated`, or `unknown`), `claimId` (a caller label, not a resolved clause), and `observationScope` (runner-supplied actual cases, seed or bounds). `obligationId` is also an unvalidated caller label. The report never derives actual coverage from declared `scope`. The hook is awaited and runs once per resolved, executed
check. It receives no observation values or exception messages. Setup errors
before execution produce no report. A hook failure is a `report` execution
error; if the check itself also failed, an `AggregateError` keeps both errors.

Validate and redact caller-provided `scope`, `observationScope`, and labels before serializing reports. Errors
may include `scope`, cause messages, and expected or observed values; redact
sensitive data before sharing diagnostics. Reports describe executed checks;
they do not establish coverage or oracle independence.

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

`challenge()` is optional projection sensitivity evidence, not an equivalence or conformance check. Use `challenge(definition, { alternate: { replaces, file }, project, expected })`
when testing whether an independent expectation at a specific input detects a
plausible alternate specification. For example, project membership at `5n` from
`Restricted(Int, x => x < 5)`; changing the bound to `x <= 5` changes that
observation, while `x < 4` survives this input. The [challenge tests](tests/challenge.test.ts)
show both outcomes.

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
of equivalence. The helper does not run the implementation.
