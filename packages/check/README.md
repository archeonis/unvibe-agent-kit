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
npm install --save-dev --save-exact @archeonis/unvibe-check@0.10.0
```

This also installs the pinned language dependency. Add `@archeonis/unvibe-language`
directly if you use the validator or import from that package by name. To try the
packages locally before publication, install both built archives in one command:

```sh
npm install --save-dev /absolute/path/archeonis-unvibe-language-0.4.0.tgz /absolute/path/archeonis-unvibe-check-0.10.0.tgz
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

## Relation obligations with the CLI

Use `createObligationWorkflow({ projectRoot, relations })` when a subject must
conform to a reference, such as an implementation to a specification or a
concrete specification to an abstract one. Declare both sets of project-relative
source paths, a relation name, and the obligations derived from that relation.
Paths may be explicit files or glob patterns such as `src/**/*.ts`; prefix a
pattern with `!` to exclude matches. `node_modules` and `.git` are skipped. A
pattern that matches nothing is an error, and the resolved file list is stored in
the lock, so adding or removing a matching file shows up as an inventory change.
Bind tests and other observers separately. An obligation can record a
`correspondence: { subject, reference, comparison }` to state the exact subject
observation, reference clause and comparison or projection. This is a reviewed
mapping, not a runner configuration or an automatically verified semantic link.
Changing it invalidates the definition baseline independently of the verifier.
A term declaration is not by itself a relation obligation. The library does not
derive simulation laws or generate tests.

In `obligations.config.mjs` (or `.js`, `.mts`, `.ts`) at the project root,
default-export the workflow:

```js
import { createObligationWorkflow } from "@archeonis/unvibe-check";
import { compareVisibleSteps } from "./test/support/compare-visible-steps.mjs";

export default createObligationWorkflow({
  relations: [{
    id: "protocol-refinement",
    relation: "The concrete protocol weakly simulates the abstract protocol",
    subject: ["spec/concrete.uv"],
    reference: ["spec/abstract.uv"],
    obligations: [{
      id: "visible-step",
      statement: "Every required visible step has a matching abstract step",
      bindings: [{
        id: "step-observer",
        files: ["obligations.config.mjs", "test/support/compare-visible-steps.mjs"],
        run: compareVisibleSteps,
      }],
    }],
  }],
});
```

A binding returns `passed`, `violation`, `not-run`, or `inconclusive`. Return
`passed` only when the bound check actually ran and passed; an unexpected error
is inconclusive. List all relevant source dependencies, harnesses, scripts and
config files under the applicable tracked inputs. Tracking is explicit, not
transitive. Use a stable checkout and one lock writer at a time.

After installing `@archeonis/unvibe-cli`, run the included commands from the project root:

```sh
npm exec -- unvibe obligations list
npm exec -- unvibe obligations status
npm exec -- unvibe obligations evaluate
```

No project-owned entry scripts are required. Use `--json` for structured output:

```sh
npm exec -- unvibe obligations list --json
```

The list command also accepts `--details` for statements and artifact paths.
Status never writes the lock and exits with 1 when the inventory has changed
or any obligation lacks current corroboration. Evaluate updates the lock and
reports the outcome; use status separately to enforce the CI gate. Errors in
command usage or configuration exit with 2. If you prefer an `npm run` alias,
map it directly to the installed executable, e.g.
`"obligations:status": "unvibe obligations status"`. npm does not modify the
project's `package.json` on installation.

Commit `proof-obligations.lock`. It stores the resolved inventory, separate
review and evaluation inputs, and the most recent outcome per binding. It is
not an execution history. To review, explicitly run `npm exec -- unvibe obligations review RELATION_ID OBLIGATION_ID BINDING_ID` after comparing the artifacts and
observer. This does not run checks; evaluate does not update reviews. The status
script distinguishes changes to the definition, subject, reference and verifier
from observed violations. There is no generated run directory. The previous
plan lock format is not interchangeable: archive or remove it deliberately and
re-review the new relation bindings before relying on results.

### Seed obligations from the specification

`deriveResultMembershipObligations({ specification, projectRoot, bindings, correspondence })`
returns relation obligations for every `term` in the selected entries, ready to
pass as `obligations`. Bind verifiers by `Module.term` name instead of the full
derived ID; unbound terms stay in the list, and an unknown name is an error.
`correspondence` is either one object or a function of `{ id, term, statement }`.

```js
obligations: await deriveResultMembershipObligations({
  specification: ["spec/accounts.uv"],
  bindings: { "Accounts.Deposit": [bindNodeTest({ id: "deposit", file: "tests/accounts.test.ts", tests: ["deposits"] })] },
  correspondence: ({ term }) => ({ subject: `Observed ${term}`, reference: term, comparison: "Result belongs to the declared type" }),
}),
```

### Built-in bindings

Use these as entries in an obligation's `bindings` array. The generic `run`
function remains available for other verifiers. Built-in binding selections
are recorded in the inventory and fingerprinted independently of the
correspondence. Use `inputs` to track supporting fixtures, helper files, or
configuration not listed by a binding itself.

```js
import { bindNodeTest } from "@archeonis/unvibe-check";
import { bindOxlint } from "@archeonis/unvibe-check/oxlint";

const test = bindNodeTest({
  id: "scaffold", file: "tests/scaffold.test.ts",
  tests: ["creates an application", "creates a private workspace"],
});
const sourceLint = bindOxlint({
  id: "source-lint", executable: process.env.PROJECT_OXLINT,
  config: "verify.json", rule: "no-debugger", files: ["src/client.ts"],
});
const ruleContract = bindOxlint({
  id: "rule-contract", executable: process.env.PROJECT_OXLINT,
  config: "verify.json", rules: ["no-debugger"], mode: "rule-contract",
  files: ["fixtures/clean.ts", "fixtures/debugger.ts"],
  expected: [{ file: "fixtures/debugger.ts", rule: "no-debugger" }],
});
```

The Node binding uses the current Node executable and native `node:test`
without inherited `NODE_OPTIONS`. Names must be exact and unique among the
selected tests in the file. Missing, duplicate, skipped or TODO tests, setup
and other execution errors, and timeouts are inconclusive. An observed native
assertion failure is a violation. Ordinary console logs are not proof that
a test ran. Select test cases rather than suite wrappers.

The Oxlint binding uses the same strict tool/config/coverage checks as the
adapter below. In `source` mode a confirmed diagnostic violates the obligation.
In `rule-contract` mode provide at least one clean fixture and one expected
diagnostic; the exact multiset of `(file, rule)` pairs must match. Repeat a
pair when multiple diagnostics are expected. Missing or extra diagnostics in
a valid run violate the rule contract; an invalid run remains inconclusive.
This checks rule behavior on the selected fixtures, not implementation
conformance elsewhere.

## Legacy verification plans and adapters

Keep an explicit inventory of obligations derived from the project's canonical
claims, including obligations with no binding yet. `runVerificationPlan()`
resolves each declared reference to its actual `.uv` entry, declaration ID and
source span. It does not infer obligations from declarations, guess subclauses,
or assume that a declaration with a binding is completely covered.

Each obligation has a unique `id`, `specification` binding and stated `scope`.
Each evidence binding has its own `id`, adapter name and adapter-specific
`options`. Every listed binding is required. Use `runLockedVerificationPlan()`
to keep reviewed fingerprints in `proof-obligations.lock`, not in TypeScript.
The existing `runVerificationPlan()` API still supports inline review markers.
Pass a registry of project-selected `VerificationAdapter` functions. The plan
records missing adapters (`not-run`), unresolved declarations (`invalid`),
changed specifications (`stale`), and the adapter's `passed`, `violation`, or
`inconclusive` result. A binding-free obligation remains in the report. An
observed violation produces `challenged`; only a nonempty set of all-passing
bindings produces `corroborated` within the reported scope. Everything else is
`unknown`. No status asserts proof or validates the correspondence of a rule
with its claim. Persist the report or apply your acceptance policy in CI; the
library does not set an exit code. Existing `check()` execution reports are
separate; they are not automatically discovered or imported into the plan.

### Derive result-membership obligations from `.uv`

`deriveResultMembershipPlan({ specification, projectRoot, bindings })` derives
one obligation from the declared result type of each `term` in the selected
canonical entry files, including terms with no parameters. It does not use
predicates or type declarations as obligation sources, and does not derive
obligations from import-only files unless they are also selected as entries.
The result type already carries the type constraints; do not duplicate them
in a TypeScript plan. Derivation records the contract, not a proof of type
membership or a connection to a particular implementation.

```js
import { deriveResultMembershipPlan, writeVerificationLock } from "@archeonis/unvibe-check";

const plan = await deriveResultMembershipPlan({ specification: "spec/accounts.uv" });
await writeVerificationLock(plan);
```

Pass `bindings` as an optional object keyed by derived obligation ID, for
example `result-membership:["Accounts","Deposit"]`. Unknown keys are errors.
Unbound obligations remain in the plan. A result type change keeps the same
ID and changes the obligation's scope and fingerprint. Use the resulting plan
with the existing lock and runner APIs. An empty derived inventory is valid
(for example after removing the last term); reject an unexpected empty plan
explicitly if your CI policy requires at least one obligation.

### Review the lock and inspect run results

Use `writeVerificationLock(plan, { projectRoot })` as an explicit maintenance
operation. It generates `proof-obligations.lock` at the project root. Commit
this deterministic JSON snapshot and review it in pull requests. It records
resolved identities, scope, adapter options and both the current and reviewed
fingerprints. It contains no run results. After reviewing a binding against
its current specification, select that binding explicitly with
`writeVerificationLock(plan, { review: [{ obligationId, bindingId }] })`.
A plain write retains earlier reviews for unchanged bindings but never
refreshes them. Changes to scope, target, adapter or options require a new
review. Review changes to external config files and tool installations
separately; the lock does not hash them. Lock options must be JSON data;
use project-relative paths and keep secrets out of the plan. For cross-platform
checkouts, keep the lock and `.uv` sources on consistent line endings.

`runLockedVerificationPlan()` ignores inline markers and reads only matching
reviews from the lock. Missing or unmatched reviews are `not-run`; a review
against older `.uv` sources is `stale`. Move an existing plan to this API by
keeping its committed lock and removing the inline fingerprints. If there is
no lock yet, write it once with the legacy markers before removing them, or
review the bindings explicitly against the current specification.

In CI use `checkVerificationLock(plan, { projectRoot })`. It returns
`matches`, `missing`, `invalid`, or `changed` with added, removed and changed
obligation IDs. The check only reads files, never runs an adapter, and fails on
unresolved plan references. A matching lock alone says nothing about evidence
or whether a reviewed fingerprint is stale.

Legacy plan results are returned in memory. Use the relation workflow below to persist the latest evaluation.

### Optional Oxlint adapter

Import `createOxlintAdapter` from `@archeonis/unvibe-check/oxlint`. It invokes
only the executable selected by the target project, from the target project's
root. It neither installs nor bundles a linter, runs a package installer, nor
changes the project's normal lint configuration. Supply an absolute executable
path (an actual executable rather than a shell command or Windows `.cmd` shim).
This adapter verifies the Oxlint **1.98.0** CLI protocol. It supports the
built-in `no-debugger` and literal `no-restricted-imports` rules; plugins,
config inheritance, type-aware rules and project graph claims are outside its
scope.

For example, commit this dedicated `spec-lint.json` in the target project:

```json
{
  "categories": { "correctness": "off" },
  "rules": { "no-restricted-imports": ["error", { "paths": ["internal-sdk"] }] }
}
```

After reviewing both the rule and the contract, run the project's script
with `--review` to record the reviewed binding in the lock. Running without
that flag checks the lock and collects evidence without refreshing reviews:

```js
import { checkVerificationLock, runLockedVerificationPlan, writeVerificationLock } from "@archeonis/unvibe-check";
import { createOxlintAdapter } from "@archeonis/unvibe-check/oxlint";

const specification = { specification: "spec/architecture.uv", target: ["Architecture", "NoInternalImports"] };
const plan = [{
  id: "ARCH-01",
  specification,
  scope: "Disallow the literal internal-sdk import in src/client.ts",
  bindings: [{
    id: "restricted-import",
    adapter: "oxlint",
    options: { config: "spec-lint.json", rule: "no-restricted-imports", files: ["src/client.ts"] },
  }],
}];
if (process.argv.includes("--review")) {
  console.log(await writeVerificationLock(plan, {
    review: [{ obligationId: "ARCH-01", bindingId: "restricted-import" }],
  }));
} else {
  const lock = await checkVerificationLock(plan);
  const results = await runLockedVerificationPlan(plan, {
    oxlint: createOxlintAdapter({ executable: process.env.PROJECT_OXLINT }),
  });
  console.log(JSON.stringify(results, null, 2));
  if (lock.status !== "matches") console.error(lock);
  if (lock.status !== "matches" || results.some(({ assessment }) => assessment !== "corroborated")) process.exitCode = 1;
}
```

Use a stable checkout during verification. The adapter checks the dedicated
configuration, exact file set and the report's processed-file and active-rule
counts. It treats parse errors, ignores that remove an expected file, directive
spellings that may suppress diagnostics, unsupported configurations, and tool
errors as inconclusive. Expected files are explicit canonical project-relative
JS/TS paths; they are not inferred from a directory or Git diff. The successful
or violating result records the tool version, configuration digest, files and
diagnostics. Review changes to the file set, configuration and executable
separately: the specification fingerprint covers `.uv` sources only. An import
spelling restriction does not establish the absence of resolved, indirect or
runtime dependencies.

To exercise the adapter with a real binary while developing this library, set
`UNVIBE_TEST_OXLINT` to an absolute path to an existing compatible executable.
The regular suite requires no linter installation; it also tests the adapter's
subprocess protocol with a fixture executable.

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
