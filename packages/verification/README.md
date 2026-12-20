# Unvibe verification

`@archeonis/unvibe-verification` links implementation artifacts and ordinary Node tests to canonical Unvibe declarations.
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
npm install --save-dev --save-exact @archeonis/unvibe-verification@0.11.0
```

This also installs the pinned language dependency. Add `@archeonis/unvibe-language`
directly if you use the validator or import from that package by name. To try the
packages locally before publication, install both built archives in one command:

```sh
npm install --save-dev /absolute/path/archeonis-unvibe-language-0.4.0.tgz /absolute/path/archeonis-unvibe-verification-0.10.0.tgz
```

## Develop in this repository

Run from the repository root:

```sh
npm ci
npm run build -w @archeonis/unvibe-language
npm run build -w @archeonis/unvibe-verification
npm test -w @archeonis/unvibe-verification
```

The root `@archeonis/unvibe-verification` export also re-exports the language API, and
`@archeonis/unvibe-verification/Unvibe.g4` exports the grammar.

## Internal layers

- `src/core/` defines observations, the verifier contract, and tracked input selection. It does not import runner implementations or the workflow.
- `src/specification/` binds evidence to canonical declarations and derives the point oracle. `src/manual/` uses it for declaration-linked checks and alternate challenges.
- `src/workflow/` evaluates and reviews explicit obligations and owns the lock format. `src/discovery/` builds inventories from specifications and annotations; `src/bindings/` connects concrete runners to the verifier contract.
- `src/property/` runs or scaffolds generated tests. Only the property runner imports fast-check.

The package root, `./oxlint`, and `./property` remain the public entry points.

## Link and execute a check

Import `check` from `@archeonis/unvibe-verification`. Supply a project-relative
`specification` entry, a declaration `target`, and the declared `method`,
`oracle`, and `scope`; `projectRoot` defaults to the current directory.
Await the check inside the test and run it with the project's test command
(or `node --test` for Node tests). Use a callback when the test can assert behavior directly. Use structured
observations to compare an independent expectation to the implementation and,
optionally, a projection from the loaded specification. Each callback receives
`{ spec, targetAst, target }`. Use `targetAst` for the typed declaration or module. `target` retains the source-oriented view for tools that need concrete syntax. The callback may ignore the model: `check` does not interpret the selected model or validate the assertions. A regression requires a nonempty `regressionId`. For a nondeterministic result, use a native assertion such as `assert.ok(permitted.has(await observeActual()))` inside the callback instead of choosing one expected outcome. An unsupported observation must throw or be recorded explicitly by the runner, not silently return from the callback.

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

For interpreted observations, `compileDeclaration(spec, target.id)` exposes the language package's supported judgments. `createPointOracle` derives an implementation oracle for an annotated point contract. An unsupported judgment is not acceptance, rejection, or a skipped check.

## Guard a manually derived test against specification changes

After reviewing the test's expectations, boundary cases and scope against the
current specification, obtain a fingerprint with the same binding the test uses:

```js
import { readSpecificationFingerprint } from "@archeonis/unvibe-verification";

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
the oracle or test coverage. Leave the field absent to retain ordinary execution.

## Obligations, reasoning and verifiers

An obligation says what must hold, and the lock records whether it does. There are two kinds, because
establishing them is different work.

**Reasoned obligations concern the specification itself.** An annotated point contract creates one automatically. Select truth claims separately with `"truthClaims": ["Module.Claim"]` in `unvibe.json`. The author reasons about the contract or claim, then records that with `review`. An annotation, selection, or review is not an executable proof. The review reopens when the declaration or its dependencies change, but not when comments, layout, or unrelated declarations change.

**Verified obligations relate a declaration to code.** They exist only where something is attached: a test
names the declaration it verifies, which creates `conformance:<declaration>`. A declaration that models something
no code implements therefore never owes the code a check. Test, lint rule or any other verifier can be the
mechanism. A mechanism is a binding, and only bindings run.

Reasoning about refinements between specifications therefore stays reasoning. Only a claim that code corresponds to
a specification, such as an implementation's results belonging to a type or a weak simulation of a model, is
verified, and a binding states how.

### Commands

After installing `@archeonis/unvibe-cli`, run from the project root:

```sh
npm exec -- unvibe obligations list
npm exec -- unvibe obligations evaluate
npm exec -- unvibe obligations review RELATION_ID OBLIGATION_ID [BINDING_ID]
npm exec -- unvibe obligations status
npm exec -- unvibe obligations scaffold MODULE.TERM --implementation FILE#EXPORT [--numbers]
```

`list` shows every obligation, including unbound ones. `evaluate` runs the bound verifiers and records outcomes;
reasoned obligations are not run. `review` records that you compared the artifacts (for a verified obligation the
test and the declaration, for a reasoned one the reasoning against the declaration); a reasoned obligation needs
no binding id. Evaluation never reviews. `status` reads the lock without writing it and exits 1 if the inventory
changed or an obligation is neither corroborated nor reasoned. `--allow-unbound` tolerates verified obligations
that have no verifier yet but not reasoning that is missing. Use `--json` for structured output and
`list --details` for statements and comparisons. Errors in usage or configuration exit with 2. npm does not add
scripts to a project on installation; map an alias to the executable if you want one.

A verified obligation is `corroborated` when each binding passed, was reviewed, and no tracked input has changed
since. One violation makes it `challenged`. Everything else, such as a skipped or missing test, a timeout, a stale
review or a changed input, is `unknown`. A reasoned obligation is `reasoned` while its review matches the
declaration. Neither is a proof: corroboration means that no counterexample appeared in what was checked.

### Annotations

A test names the declaration it verifies in a JSDoc comment directly before `test('name', ...)` or
`it('name', ...)`. A template literal name with `${...}` matches the generated names.

```ts
/**
 * @unvibe-verifies Accounts.Deposit
 * @unvibe-observes the value returned by deposit
 */
test("adds one", () => assert.equal(deposit(1), 2));
```

| Tag | Meaning |
| --- | --- |
| `@unvibe-verifies Module.name` | The test verifies that code corresponds to this declaration (a declaration). Repeat for several. |
| `@unvibe-subject path-or-glob` | The implementation files the test exercises. Without it, the project-local files that the test file imports, transitively. Add it for code a test reaches only through a subprocess. |
| `@unvibe-observes text` | How the artifact's state is observed. Reviewed text, not checked. |

An unknown tag, a missing value, an annotation that does not precede a test call, and a name that is no declaration
are errors. Removing an annotation removes the obligation it created. The scanner reads JavaScript and TypeScript
without a parser dependency, skips strings, regular expressions and templates, and reads only `/** */` comments. It
follows relative imports only; use `@unvibe-subject` for code reached through aliases or packages. An annotation is
a claim by whoever wrote it. That the test checks the declaration is the review's judgement.

An optional `unvibe.json` in the project root adjusts the defaults:

```json
{
  "specificationRoot": "../..",
  "specification": ["packages/cbd/spec/*.uv"],
  "moduleSources": { "Graph": "node_modules/@archeonis/unvibe-language/stdlib/graph.uv" },
  "verification": ["tests/**/*.test.ts"]
}
```

Specifications default to `spec/**/*.uv` and test files to `**/*.test.*`; `specificationRoot` and `moduleSources`
resolve relative to the directory that holds the specifications.

### An oracle from the specification

Use `createPointOracle` for a declaration with an explicit point contract:

```ts
import { createPointOracle } from "@archeonis/unvibe-verification";

const oracle = await createPointOracle({ specification: "spec/accounts.uv", declaration: ["Accounts", "Deposit"] });
oracle.admits([3n, 5n]);
oracle.expected([3n, 5n]);
oracle.accepts([3n, 5n], 8n);
oracle.judge([3n, 5n], 8n);
```

The oracle consumes the typed AST and checks dependent parameter domains, exact point computation and actual result membership. A specification that cannot be evaluated or whose own point violates its annotation raises `OracleError`, not an implementation violation.

### Tests derived from the specification

`unvibe obligations scaffold Accounts.Deposit --implementation src/deposit.ts#deposit --numbers` writes an annotated test without overwriting existing files. The generated `propertyTest` uses fast-check to sample admitted argument tuples and shrink counterexamples. By default, `Int` uses `bigint`; `numbers: true` opts into safe JS integers. Custom `input` and `output` mappings can replace the default encoding. A property with no admitted sample, an unsupported descriptor, or an incompatible host representation is inconclusive, never corroborating evidence. Lists and sets of supported points, including nested collections and records, are supported: the default host encoding uses arrays and `Set`, respectively. Maps use `Map`, with structural keys in the oracle. Record points use plain objects, including nested records. Tagged sums use explicit `VariantPoint` values (construct with `variantPoint`); use custom mappings for other representations or numeric payloads. Type parameters must be fixed in a `.uv` wrapper for automatic sampling; the generator does not invent quoted types. Sampling generates the required fields of an open product domain; extra fields are not generated automatically. Sampling limits generated collections to eight elements. See the [executable subset](../language/SEMANTICS.md); general descriptors still need independent handwritten verifiers.

### Model-based tests

Install `fast-check` as a dev dependency to use the model test runner. `modelBasedTest` from `@archeonis/unvibe-verification/model` samples controllable command traces from a declaration returning a concretely typed `Behavior.ValidLTS` point (for example a wrapper around `Behavior.Project`). Give it the same specification binding as a point oracle and an adapter with `reset()` and `execute(real, { label, input })`. The adapter returns `{ output, state? }` in Unvibe `Point` values and may provide `dispose(real)`. `reset` must create an independent implementation state for each run and shrink replay.

The runner retains all states consistent with observations, follows silent closure, and chooses only offered pairs whose label is listed in `inputLabels`. A mismatch reports a shrunk trace, `seed`, and replay `path`. An invalid model, unavailable observation, or a trace with no command or visible observation produces `OracleError`, not a passing test. The optional `poll(real)` adapter returns `{ label, input, output, state? }` for output-only labels, or `undefined` when no event is currently available. The runner drains it after reset and after every command, up to `maxEvents` unsolicited events per trace. A missing event does not establish quiescence. A passed sample is not exhaustive and does not establish liveness. Use `scope: { carrier: setPoint(...) }` when a reference uses typed enumeration.

Use `checkModelProgress(lts, claim)` to decide `deadlock-free`, `no-silent-divergence`, or `no-preterminal-cycles` for a finite model. It considers every edge without fairness assumptions; the latter two claims stop at terminal states. Refutations include a path and, when applicable, a cycle. These are properties of the model, not of its live implementation. For a single named implementation observation, `observeBoundedProgress` gives the adapter an abortable observation window. The adapter may corroborate or explicitly refute the bounded claim; an absent observation, deadline or adapter failure is incomplete.

### Reviewed semantic selections

For a specification-only result, configure an obligation with `kind: "semantic"`, a declaration binding, and one or more bindings with `semantic: { judgment, args?, scope? }` instead of `run`. List the observer setup files under `files`. The workflow runs the canonical evaluator against the same loaded declaration graph it fingerprints. It binds the evaluation and review to the evaluator revision, argument identity, explicit carrier and its provenance, and tracked files. A current passing result is `verified-selection`, not implementation corroboration. A change to any input reopens the selection; an incomplete, undefined, invalid or faulted judgment cannot close it.

### The lock

Declaration references fingerprint the typed AST; manual `readSpecificationFingerprint()` markers also track source bytes. Both include the language's semantic identity schema and now use version-2 format tags. Existing markers and declaration-bound review records must be reviewed again against the current binding. Do not copy or reinterpret a previously reviewed digest.

Commit `proof-obligations.lock` (format `unvibe-relation-lock-v3`; an older lock is rejected with instructions to
delete it and review again). It stores the resolved inventory, including each obligation's declaration and the
reference and comparison derived from it, the review baseline and the latest evaluation of each binding. It is not
an execution history. Each baseline holds four fingerprints, so a change is attributed to the obligation's
definition, the subject files the binding exercises, the referenced declaration or the verifier.

### Explicit configuration

An `obligations.config.mjs` (or `.js`, `.mts`, `.ts`) module replaces the derivation when it default-exports a
workflow. Use it for verifiers that have no test to annotate, such as a lint run, or for obligations that do not
come from a declaration. `deriveAnnotatedRelations(settings)` returns the derived relations so that a configuration
can extend them, and `deriveReasonedObligations(options)` returns only the reasoned obligations.

```js
import { createObligationWorkflow, deriveAnnotatedRelations } from "@archeonis/unvibe-verification";
import { bindOxlint } from "@archeonis/unvibe-verification/oxlint";

export default createObligationWorkflow({
  relations: [
    ...await deriveAnnotatedRelations(),
    {
      id: "code-quality",
      relation: "Authored TypeScript conforms to the quality constraints",
      subject: ["src/**/*.ts"],
      obligations: [{
        id: "conforming-source",
        statement: "Oxlint reports no diagnostics on the selected files",
        declaration: { specification: ["spec/quality.uv"], target: ["Quality", "ConformingSource"] },
        correspondence: { subject: "The Oxlint run over the selected files" },
        bindings: [bindOxlint({ id: "oxlint", executable: process.env.PROJECT_OXLINT, config: "oxlint.config.ts",
          project: true, files: ["src/**/*.ts"], inputs: ["plugins/rules.mjs"] })],
      }],
    },
  ],
});
```

A relation names an optional `subject` (the implementation's full extent) and `reference` (files, for obligations
without a declaration). An obligation can name a `declaration`; its `correspondence` then states only the
`subject` observation, and the reference and comparison are derived from the declaration. Without a declaration,
give `correspondence: { subject, reference, comparison }` as reviewed text. A binding can name its own `subject`
files; `status` then lists relation files that no binding exercises as uncovered, which is informational. Paths may be
explicit files or glob patterns; prefix a pattern with `!` to exclude matches. `node_modules` and `.git` are
skipped, a pattern that matches nothing is an error, and the resolved list is stored in the lock. A custom binding
returns `passed`, `violation`, `not-run` or `inconclusive`; return `passed` only when the check ran and passed. List
the sources, harnesses and configuration that the binding depends on among its tracked `files`: tracking is
explicit, not transitive. Use a stable checkout and one lock writer at a time.

### Built-in bindings

Use these as entries in an obligation's `bindings` array. Built-in selections are recorded in the inventory and
fingerprinted independently of the correspondence. Use `inputs` to track supporting fixtures, helper files or
configuration that a binding does not list itself.

```js
import { bindNodeTest } from "@archeonis/unvibe-verification";
import { bindOxlint } from "@archeonis/unvibe-verification/oxlint";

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

The Node binding uses the current Node executable and native `node:test` without inherited `NODE_OPTIONS`. `tests`
are exact names that must each run once; `patterns` are regular expressions matched against whole names of
generated tests, and each must match at least one. A binding may also name the implementation `subject` it
exercises. Missing, duplicate, skipped or TODO tests, setup and other execution errors, and timeouts are
inconclusive. An observed native assertion failure is a violation. Ordinary console logs are not proof that a test
ran. Select test cases rather than suite wrappers.

The Oxlint binding runs the executable that the target project installed; this library neither installs nor
bundles it. Supply its absolute path. Version 1.98.0 is supported. By default a dedicated JSON configuration must
enable exactly the selected rules (`no-debugger` and `no-restricted-imports` with literal paths) and disable the
default correctness category. The binding accepts a result only if the effective configuration, the exact set of
processed files, the rule and file counts and every diagnostic agree. Parse errors, ignores that drop an expected
file, inline directives and tool errors are inconclusive. Oxlint offers no switch to disable inline directives, so
a file containing directive text is refused outright. In `source` mode a confirmed diagnostic violates the
obligation. In `rule-contract` mode provide at least one clean fixture and one expected diagnostic; the exact
multiset of `(file, rule)` pairs must match, and a mismatch in a valid run violates the rule contract.

With `project: true`, `bindOxlint` verifies the project's own Oxlint configuration in any format Oxlint accepts,
including TypeScript configs and JS plugins, and `files` may be globs. The rules are those that the configuration
activates; all of them must be error-level. Pass `rules` to assert the exact set by name (`plugin/rule` or a core
rule name). Oxlint runs the configuration and plugin code of the project, so treat it like `npm run lint`, and list
the plugin sources among `inputs` so that a change to them invalidates the review.

To exercise the Oxlint binding against a real binary while developing this library, set `UNVIBE_TEST_OXLINT` to an
absolute path to a compatible executable. The regular suite needs no linter; it tests the protocol with a fixture
executable.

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
cp -R node_modules/@archeonis/unvibe-verification/{tests,examples} unvibe-demo/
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

## Artifact refinement

`createUnvibe({ node, policies })` registers immutable model and artifact endpoints separately from verification. Load a `.uv` model, register a selected truth family and its typed evidence slots, then call `verify` under a provisioned policy. Local Node targets must come from a trusted, pinned build inventory. A worker resets execution state but is not a security sandbox.

`Refinement.ActualIncluded` admits actual observations and checks each point against the abstract descriptor. Explicit actual witness claims and operation refinement assemble concrete operands from actual observations; authored operation outcomes are never substituted. A conclusive admitted counterexample can refute an actual inclusion even if another attempt timed out. A successful sample yields `not-falsified`. A complete finite `verified` verdict requires a policy-authorized scope, an independent required input inventory, and independently justified determinism or an exhaustive outcome inventory. The coverage authority does not see successful samples while deriving these premises. Live traces are not a complete LTS. Proof and qualitative plans without an implemented trusted backend are incomplete.

Use `kind: "artifact"` in an obligation and supply a typed `artifact` binding that resolves a current runtime, registered refinement, and verification request. List observer and configuration files under `files`. Evaluation snapshots the model, claim, executable closure, policy and plan before and after the run. Review after evaluation to approve the recorded evidence identity; changed receipts require a new review even when the input fingerprint is unchanged. The lock records actual encoded observations and receipt references. `not-falsified` remains open; passing complete evidence is displayed as a scoped artifact verification. Remove legacy v2 locks, then evaluate and review anew; their records are not migrated.
