# Unvibe Verification

`@archeonis/unvibe-verification` derives checks from canonical `.uv` declarations, binds artifacts directly, and supports trusted TypeScript bindings for project-specific oracles. Install it alongside `@archeonis/unvibe-cli` in your project and use Node 26.15 or later. Verification and the CLI use the same `@archeonis/unvibe-language` package; do not install a second copy for point construction.

## Declare and run a check

Start with a linked specification such as `spec/main.uv`:

```unvibe
module Counter
  type Next(n:Int):point Int = n+1 end type
end module
```

Bind the selected export in `refinements/counter.refinement.ts`:

```ts
import { refinement, source, specification } from "@archeonis/unvibe-verification";
import { examples } from "@archeonis/unvibe-verification/examples";

export default {
  increment: refinement(
    specification("../spec/main.uv").claim("Counter.Next"),
    source("../src/counter.ts", { kind: "executable", export: "increment" }),
    { verifiers: { examples: examples([[0n], [5n]]) } },
  ),
};
```

Run `npm exec -- unvibe verify --list` to see the obligations, or `npm exec -- unvibe verify` to run them and update `proof-obligations.lock`. Add `--json` for a structured report. `--binding FILE` and `--obligation KEY_OR_ID` may be repeated. Binding modules are trusted program code; importing them may run top-level code even during listing. A binding without a verifier remains open. Use `specificationObligation` with `semanticVerifier` for explicitly selected executable specifications that have no implementation subject.

| Adapter subpath | Operation |
|---|---|
| `examples` | Compare selected argument points to the canonical contract. |
| `property` | Sample admitted points and replay a failing point with its seed and path. Install `@archeonis/unvibe-plugin-fast-check` to use this adapter. |
| `model` | Run generated traces through a driver and the selected `.uv` LTS. Uses the same sampling plugin as `property`. |

Derived example, property and model checks use the supported local ESM fragment. Declare project-local runtime helpers not already included in the resolved binding or export chain in the adapter's `inputs`. The verification kernel has no dependency on adapter tool APIs. Finite sampling is empirical, not exhaustive; qualitative evidence does not establish implementation conformance. See the [verification contract](https://github.com/archeonis/unvibe-agent-kit/blob/main/REFINEMENT-VERIFIER-CONTRACT.md) for rule forms, material boundaries and supported evidence.

Install the optional tools your project uses. `@archeonis/unvibe-plugin-fast-check` enables property and model checks. The TypeScript plugin uses a project-local TypeScript installation with the compiler API. The core workflow and example checks need neither tool.

### Named examples and regression observations

Pass `examples({ cases, observe })` to give examples stable names without maintaining a test file. Each case is `{ name, args }`, where `args` are Unvibe points. The existing tuple form remains available for callable exports. For a CLI or other supported subject, provide an observer with `id`, `version`, `target`, optional `inputs` and `settings`, and `observe(request, args)`. It runs the selected subject and returns the actual Unvibe point; the verifier compares that point to the selected `.uv` contract. Declare the observer's support inputs and keep the observer implementation in the binding module or its tracked import graph. Observers are trusted project code, not sandboxed.

A case may specify `expected` as a hand-authored regression expectation. It cannot replace an explicit `.uv` point contract: a disagreement is invalid, and an unavailable canonical judgment cannot be bypassed. With no point contract, a comparison to an explicit expectation supplies only hand-authored empirical evidence. Never supply a precomputed actual value as fixture data.

### Case domains and sampled observations

An observer (`PointObserver`, for example from `cliObserver`) is not tied to one way of choosing inputs. The same observer can be given to:

- `examples({ observe, cases: [{ name, args }] })` for named cases;
- `examples({ observe, cases: { domain: "Module.declaration", regressions, maxCases } })` to enumerate a finite domain declared in the specification. `domain` names a parameterless point declaration that evaluates to a set. Each element is one case, run in the order of its structural key after any named `regressions`. A claim with several parameters takes list elements with one item per parameter. Domains are always declared explicitly; a domain derived from the claim's parameter type is not supported;
- `properties({ observe, runs, seed })` to sample admitted argument tuples with Fast-check;
- `modelBased(observer)`, where each model command is one observation of `[label, input]` (`traceObserver` makes this explicit). Each command must be independent of earlier ones; stateful sessions need a `ModelObserver` whose adapter holds state.

The expected point and the judgment always come from the selected claim. Editing only the specification changes the selected cases and the expected values. Because the specification also declares the domain, whoever edits it can shrink it: give the domain declaration a completeness contract (for example `Restricted(Set(T), s => cardinality(s) = 8)`) when its size matters, and a domain that violates its own contract is inconclusive.

Nothing in these modes passes by default. All cases are validated before the first observation. An empty domain, a domain larger than `maxCases` (default 10000, at most 100000, which is also the evaluator's own collection limit), an element outside the claim's parameter domain, an element that does not fit the claim's parameters, a name collision, an unavailable subject or a missing observation is inconclusive or invalid. An observer that throws is an execution fault in `examples` and `properties`; in a model trace it makes the trace unavailable (inconclusive). A sampled or traced counterexample reports its input or trace, seed, replay path and shrink count (and for samples the expected and actual points). It is reported as refuted only after the same counterexample is reproduced by a second run from fresh state. Replaying a `{ seed, path }` that no longer reproduces a violation is inconclusive.

For an executable export the same classification holds in every mode: a correct export passes, a wrong result is refuted, and a thrown exception is refuted.

The evidence is empirical. An enumerated domain is the scope that the specification declares, not a proof about the claim's whole parameter type, so an enumerated run is never reported as exhaustive and does not satisfy a `requireBasis: exhaustive` requirement.

Stored results become stale when the specification, the domain name, `maxCases`, the regressions, the observer's `id`, `version`, `settings` or the text of its `observe` function, or any tracked input changes. The identity covers the text of the functions you pass, not the code they call: declare helper files as `inputs` or change the observer `version`. The shared case-selection helpers have their own `pipelineVersion` that is bumped when their behavior changes.

### Observe a CLI

Use `@archeonis/unvibe-verification/cli-observer` with named examples when the subject is one tracked CLI file. The observer runs it with Node (`runtime: "node"`) or as a directly executable file (`runtime: "direct"`). It supplies a fresh working directory per invocation without invoking a shell. The project supplies arguments and a projection from the actual output into an Unvibe point:

```ts
import { recordPoint } from "@archeonis/unvibe-language";
import { cliObserver } from "@archeonis/unvibe-verification/cli-observer";
import { examples } from "@archeonis/unvibe-verification/examples";

const observe = cliObserver({
  id: "command-result",
  version: "1",
  runtime: "node",
  async observe({ run }, [value]) {
    if (typeof value !== "string") throw new TypeError("Expected a string argument");
    const result = await run({ args: [value] });
    return recordPoint({ status: BigInt(result.status), output: result.stdout });
  },
});
const verifier = examples({ observe, cases: [{ name: "literal argument", args: ["two words"] }] });
```

An invocation can declare relative fixture directories and UTF-8 files and request `tree: "paths"` or `tree: "contents"` to observe the working tree before and after the command. Contents mode includes regular-file bytes as Base64; symlinks are recorded without following their targets. Observation limits are fixed per adapter instance and included in its settings. Normal nonzero exit statuses are observations; startup errors, signals, timeouts and exceeded limits cannot pass an example. The temporary directory is **not a security sandbox**: the command inherits the current environment and access of the running process. Use only trusted commands and declare their support inputs.

### Observe a CLI from data

`@archeonis/unvibe-verification/cli-session` is the declarative form: a binding is plain data and contains no functions, so a project needs no adapter code. A session states a fixture, one or more commands run in order in one fresh temporary workspace, and what to read back. Every expected value comes from the `.uv` claim.

```ts
import { cliSession } from "@archeonis/unvibe-verification/cli-session";

const observe = cliSession({
  id: "scaffold", version: "1", runtime: "node",
  fixture: [{ json: "package.json", value: { workspaces: [] } }],            // dir, file, json, copy
  steps: [{ args: ["add", { field: [0, "kind"] }, "unit",                   // literal, arg, field, workspace, spread, flag
    { flag: "--application-domain", when: { field: [0, "applicationDomain"] }, equals: true }] }],
  result: { record: { status: { exit: 0 }, paths: { tree: { under: "unit" } },
    version: { json: { file: "unit/package.json", path: ["version"] } },
    untouched: { unchanged: {} } } },                                         // exit, stdout, tree, unchanged, file, json, each
});
```

Behaviour that the protocol fixes:

- `copy` copies one regular project file into the workspace; the source is resolved through symbolic links and must stay inside the project, and copied bytes count toward the fixture limits. There is no `link`: the subject never receives write access to the project.
- Project files read by `copy` or by `json` selectors with `from: "project"` are added to the observer's tracked inputs automatically. `each` reads the workspace only.
- Workspace paths are resolved through symbolic links before they are read. A selector, `cwd` or `workspace` path that resolves outside the workspace is an inconclusive observation and its content is never reported. Only a missing file counts as `absent`; invalid paths, corrupt JSON and read errors never do.
- `timeoutMs` is the deadline of the whole session, not of one step. Each command runs in its own process group where the platform supports it, and the group is killed on timeout, output overflow and exit, so descendants that remain in the group do not outlive the command. A descendant that detaches itself, or that the platform places in another group, is not stopped.
- `stdout` selectors trim surrounding whitespace; `capture` collects the first group of every match as a set. `tree` lists paths relative to `under`; entries outside it appear as `../name`, so a stray sibling is visible.
- A start failure, signal, timeout or exceeded limit is an execution fault. A selector that cannot be read is inconclusive unless an `absent` value is given for a missing file. The whole protocol is validated before anything runs, is part of the observer identity, and is not evaluated when verification state is listed. The temporary directory is not a sandbox.

### TypeScript facts and calls from the specification

`@archeonis/unvibe-verification/typescript` observes TypeScript projects with the project's own compiler, for architecture and structure claims that a dependency graph cannot decide. It contains no rule about any architecture. The specification builds a fixture project from a small description (a `point` declaration that returns a `Map(String, String)` of path to text, written with ordinary `.uv` string and collection expressions), states the facts that the description entails and states what the checker under verification must answer. The adapter only reports what the compiler sees.

```ts
import { callSession, typescriptFacts } from "@archeonis/unvibe-verification/typescript";

const facts = typescriptFacts({
  id: "wiring", version: "1", files: { declaration: "Project.files" },     // or { arg: 0 } for a case argument that is the map
  modules: { "@acme/wire": "packages/wire" },                              // linked into the workspace's node_modules
  query: { calls: { callee: { module: { project: "packages/wire/src/wire.ts" }, export: "wire" },
    fields: { left: { arg: 0, property: "slot" } },
    relations: { fits: { assignable: { from: { argProperty: { arg: 1, property: "give" } }, to: { paramOf: { arg: 0, property: "take", index: 0 } } } } } } },
});
const verdict = callSession({ id: "check", version: "1", files: { declaration: "Project.files" }, modules: { "@acme/wire": "packages/wire" },
  steps: [{ call: "load", args: [{ record: { tsconfig: { workspace: "tsconfig.json" } } }], as: "target" }, { call: { ref: "target", method: "run" } }],
  classes: [{ name: "too-wide", pattern: "too many parameters" }] });
```

- **Queries** (`typescriptFacts`): `statements` (each top-level statement's line, syntax kind and whether it is type-only: a type alias, an interface, `import type`, a clause of only inline `type` specifiers unless `verbatimModuleSyntax` keeps the import, `export type`, a local export of only type specifiers and `import type x = require()`; `export {}` is never a value), `exports` (each visible name with the file and name of its declaration after resolving aliases, so a shadowed re-export differs), `forwards` (re-exports with resolved target, type-only, star and named), `imports`, `programFiles`, `diagnostics` (compiler errors in the staged files, with code and line, independent of any checker), `calls` (every call of a tracked export: string-literal fields of its arguments and relations that the compiler decides between selected types: `assignable`, which is the compiler's own answer, `any` included, `exists` and `isAny`) and `memberCalls` (every call of a named method, with the same relations about the type of its receiver through the `receiver` selector). A field or relation that cannot be read statically is `null`; it is never guessed. A reference to a tracked export other than a direct call (an alias, a renamed value, an element access) and a call through a computed member name are inconclusive, never an empty answer. `record` combines several queries.
- **Calls** (`callSession`) runs exports of the tracked module in order, in a fresh child process per observation with a deadline (`timeoutMs`, default 15 s) and its own process group, so no module state survives and a hang or an exit cannot reach the verifier. Arguments come from the case, the staged workspace, earlier results, JSON data and `{ stub: { returns } }` or `{ stub: { echo: n } }` functions. The observation is `{ outcome: "returned" | "threw", classes }`; `classes` is the set of the names of every pattern that matches what was thrown (its message and the `actual` of an assertion error), `{unclassified}` when none does and `{accepted}` when nothing was thrown. With `result: true` the observation also holds `result`, the JSON text of what the last call returned. The child runs the project's code with the verifier's access and environment: trusted subjects only. A missing export or method, an unloadable module, a pattern with nested quantifiers and an exceeded deadline are inconclusive, never a verdict.
- The compiler is the project's: `typescript` names a project-relative directory (default `node_modules/typescript`, its manifest is a tracked input) or an absolute one (its manifest and entry module are digested into the identity; a project one is a tracked input). It must offer the program API; TypeScript 7 does not, and that is inconclusive. A missing compiler, file, module directory, export, an unreadable project or a limit (`maxFiles`, `maxBytes`) is inconclusive. Staging never reads outside the project: module specifiers are package names, `include` patterns and a supplied `tsconfig.json` (`extends`, `references`, `paths` and the like) may not leave the workspace, and the `modules` links and the tracked callee are the only way a fixture sees project files; the linked directories are tracked inputs.
- The identity covers the whole protocol and the compiler. Listing state neither stages a workspace nor loads the compiler.

## Artifact refinement

Use `createUnvibe` to load a model, register a refinement and configure trusted Node builds, observation adapters and policies. Then attach `pinnedArtifact({ runtime, registration, request })` to a binding selecting the same claim and pinned source/export. The binding's state preserves runtime observations, receipts and coverage. `runtime.verify` and `verificationJSON` remain available to trusted programs that need the low-level result without the CLI state writer. Workers run trusted pinned code; they do not provide OS isolation.

## Standalone verification utilities

`check` and `challenge` support manually derived checks and alternate-specification comparisons. `readSpecificationFingerprint` lets a manual test pin its source snapshot and reject stale specification inputs. `propertyTest` and `modelBasedTest` remain available from their adapter subpaths for standalone tests. None of these standalone utilities discovers obligations or writes workflow state.

Use `createPointOracle` when a manual Node test needs the expected result of an explicit `.uv` point contract. It loads the selected specification, checks argument admission and evaluates the contract without calling the implementation.

### Coverage-guided property and model bindings

Use `properties({ coverage: "report", collectionMaxLength: { list: 64 } })` to run spec-derived boundary cases before sampling. The default maxima are 8 each for lists, sets, and maps. The limits apply to built-in generation, including nested collections, and can be set from 0 to 100,000. Integer probes use the sampling bounds. The report lists each boundary group as exercised, impossible within the generation scope, or open. Use `coverage: "required"` when an open group should make the check inconclusive.

Both bindings can enumerate `domain: { declaration: "Module.cases", maxCases: 100 }` from the linked specification. The declaration supplies a nonempty set of input cases, using the same single-argument and tuple conventions as `examples`. The adapter validates all cases before running the implementation. For a tight or dependent precondition, put important admitted cases in this domain. The type-driven generator checks admission but does not solve general predicates.

For MBT, `modelBased(driver, { coverage: "required", maxTargetedTraces: 100 })` plans bounded paths to reachable controllable transitions in each fixed or domain model. The adapter sends a planned command only while it is still offered by the possible states. It reports confirmed, ambiguous, and unexercised transitions and separately reports passive observations. A stateful driver with variable model arguments implements `resetForArgs(args)`. Trace and event limits still apply. The model comes from evaluating the selected point contract on those arguments.

A project may also supply `arbitrary` for PBT argument tuples, or `argsArbitrary` and `choiceArbitrary` for MBT model arguments and nonnegative choice indices. Each is a descriptor with `id`, `version`, optional tracked `inputs` and JSON `settings`, and `create(fc)`. For example:

```ts
import { listPoint } from "@archeonis/unvibe-language";
import { properties } from "@archeonis/unvibe-verification/property";

const verifier = properties({
  coverage: "report",
  collectionMaxLength: { list: 64 },
  arbitrary: {
    id: "nonempty-lists",
    version: "1",
    create: (fc) => fc.tuple(fc.array(fc.bigInt(), { minLength: 1, maxLength: 64 }))
      .map(([items]) => [listPoint(items)]),
  },
});
```

PBT runs a separate sampling stage for the custom generator. To replay a sampled counterexample, pass its reported `seed` and `path`, including a `custom:` prefix when present. MBT evaluates the selected model for each admitted tuple and shrinks its arguments and choices together. Deterministic counterexamples identify the case and are independently repeated before refutation. Coverage remains empirical and describes the configured scope. Invalid candidates never reach the implementation. Change a generator's version or track its helper files so changes invalidate recorded results.

## Refinements declared in Unvibe

Put refinement declarations under `spec/`. The `concrete` clause names a
Node ESM artifact relative to the declaring `.uv` file. Link the carrier and
scope as parameterless point declarations. An initial/step refinement also
links the initial point, the step and the gluing predicate.

```uv
refinement ImplementationRefines
  abstract initial Counter.Initial step Counter.Step end abstract
  concrete "../src/counter.mjs"
  gluing Counter.Gluing
  carrier Counter.Carrier
  scope Counter.Scope
end refinement
```

`Step(state, command)` returns a record with `next` and `output` or a set of
such records. `Gluing(abstract, concrete)` relates the states. The target's
default export creates a fresh instance. Its `step` takes the modeled
command and its `observeState` hook from `@archeonis/unvibe-sut-api` returns the
concrete snapshot. The carrier contains admitted states and commands.
A trace scope has `kind: "traces"` and `maxSteps`. Generate the TypeScript
contract with `unvibe generate-sut --entry spec/counter.uv --refinement Counter.ImplementationRefines`.

For empirical verification, the same stateful refinement produces two checks.
`mbt` samples command histories. `pbt` finds reachable abstract
state–command pairs from the abstract model within the trace scope. It retains a shortest
admitted prefix for each reachable state, opens a fresh SUT instance, and
runs that prefix before the targeted command. It uses the same output and
gluing checks as MBT. If the observations leave several abstract states
possible, the targeted check reports the pair as ambiguous unless a sample
confirms it. Reports include the number of targeted pairs and whether
planning hit its exploration limit. Both checks use the same linked bounds and artifact.

Use `abstract behavior Module.Model end abstract` with a parameterless
point of type `Behavior.ValidMachine` or `Behavior.ValidLTS`, including a
linked type alias. The verifier evaluates `Behavior.Project` for machines.
The behavior provides all initial states, transitions, command inputs and
outputs. Supply `concreteStates` in the carrier. The behavior step receives an
object with the modeled `label` and `payload`. It also receives a string
`tag`. When the model emits passive events, implement `poll()` to return a pending
`{ label, input, output }` record or `undefined`. Use a property value of
`undefined` for Unit input or output. A missing required observation leaves
the result open. `Session.ToLTS`, `Role.ToLTS` and `Composition.ToLTS` supply
behavior models. A trace scope's optional `evaluationCarrier` supplies the exact
finite candidate set for model expressions such as `Members`.

`abstract truth Module.Claim end abstract` selects semantic evaluation
of a parameterless truth declaration in the specification.

`abstract operation Module.Contract end abstract` binds a point contract
to the artifact's default callable export. Its carrier points define admitted
cases for examples and PBT. The `inputs` scope accepts `runs`, `seed` and
`maxLength`. The latter limits generated collections. Node uses `bigint` for
`Int`. The verifier tracks project-local static ESM dependencies and rechecks
their identity before execution. Install `@archeonis/unvibe-plugin-fast-check`
for sampling.

`unvibe verify --list --json` reports the verifier choice and its basis without
running the target. Seeds and paths in generated counterexamples can be used
with `verify --obligation Module.Name --seed N --path PATH`. Keep the whole
reported path. A `pbt:` prefix replays a targeted stateful sample, a numeric
path replays an MBT trace, and a `custom:` prefix identifies a custom
operation generator. Passing samples
remain empirical and leave the new refinement obligation open. A trusted
embedding host can supply `traceCoverage` to `buildVerificationPlan` and
justify complete outcomes for the pinned artifact and exact scope. An
authorized exhaustive check applies to the reported bound.

## Managed SUT sessions

A concrete executable can provide a session opener from
`@archeonis/unvibe-sut-api`. Register the profiles to exercise in the project's
`package.json`.

```json
{
  "unvibe": {
    "sut": [
      {
        "refinement": "Checkout.Process",
        "configuration": "stub-payments",
        "inputs": ["db/migrations/*.sql", "db/base.sql", "fixtures/stub-settings.json"]
      },
      {
        "refinement": "Checkout.Process",
        "configuration": "test-payments",
        "inputs": ["db/migrations/*.sql", "db/base.sql", "fixtures/service-settings.json"]
      }
    ]
  }
}
```

The concrete artifact's default executable export implements the optional
`[openSutSession]` method. The method receives a configuration name, project
root and cancellation signal. It opens an isolated environment, waits for
readiness and returns `reset(initial)` and `close()`. If opening fails, the
adapter releases partially acquired resources before rejecting.

`reset` receives admitted operation arguments or the model's possible initial
trace states as host values. It returns a callable operation or a machine with
`step`, `[observeState]` and, for behavior with passive events, `poll`. The
kernel compares an initialized machine's observation with the gluing
invariant before invoking its commands. It resets before each operation and
each complete trace, including shrinking and replay. It closes the session
after the check and passes cancellation to cooperative adapters. An operation's
reset is responsible for preparing the environment from its declared fixture
and input arguments.

The adapter decides which implementations to start, which dependencies to
stub and how to restore a database, cache or queue. For a database-backed
profile, apply migrations in an isolated environment. During reset, restore
the base data, materialize the selected initial state and clear any other
writable resources that influence subsequent observations.

Declare all project files that can affect the result in `inputs`. Profile
names, these files and the executable graph contribute to freshness.
Use `"reusable": false` for an environment with material inputs that cannot be
fully identified from the tracked artifacts. Such profiles run on every
`--changed` request. Different profile names have separate evidence and
replay identities. Session-based checks yield empirical implementation
evidence. The exhaustive trace mode remains available for direct supported
Step bindings. Existing direct callable, Step and observation adapters
keep their existing entry points.

The PostgreSQL scenario runs in an isolated local cluster and uses the same
refinement against a stubbed payment dependency and a SQL-backed payment
implementation. It also checks the zero-work changed run. Set
`UNVIBE_POSTGRES_BIN` to the directory containing `initdb`, `pg_ctl` and
`psql` if they are installed outside the standard Debian-style directory.

## Shared finite sampling scopes

Use `sampling Module.Scope` on a concrete operation or trace refinement and
on the relevant scoped model refinements. The declaration is a parameterless
point record with `carrier` and optional `operations`, `traces` and `maxSteps`.
The carrier is a finite set. The shared trace scope gives a depth equal to
the concrete trace scope. Use the same carrier for the actual Behavior graph.

An operation row carries `input` and `setup`. A unary input is a single point.
A multi-argument input uses a list in parameter order. A trace row carries
`state` and `setup`, with an optional ordered `commands` list. A row with
commands makes that word available as one correlated case. A row without
commands lets the sampler explore words admitted from that state. Generate
rows in `.uv` using ordinary comprehensions and contracts. Fast-check
samples the linked rows together with the permitted cases. It checks case
admission before dispatch and can prioritize modeled coverage candidates
within the configured budget.

Setup values are ordinary model points. For a managed trace, the adapter
receives the selected state as the sole element of `initialStates`, together
with the selected `setup`. A managed operation receives its admitted arguments
and the setup value. The setup value is passed as host data. The adapter
materializes it using the configured SUT environment. The kernel checks the
observed start against that selected trace state before the first command.

A session opener also receives the current `ObservationHost` as `host`. Set
`observations: "host"` on the returned session to use that host's values for
operation results, states, step outputs and polled events. Structured handles
must belong to the supplied host. Sessions returning ordinary Node values
and direct executable bindings continue to work.

To require model evidence, first verify the named scoped model obligations.
Then pass `--scope-proof MODULE.CLAIM` for each one while running the concrete
obligation. These must be current passed checks for the same target, model and
shared scope. The model check retains its specific judgment and solver limits.
Implementation results remain empirical. A constructive proof projects the
shared operation rows to records keyed by parameter name. A behavior proof
checks the graph and its initial states against the shared trace scope.

A scoped result can include `detail.samplingReplay`. Save that evidence and
pass `--coverage-replay FILE` with the concrete obligation and the same
required proof options. Format 2 pins the scope, source inputs, configuration
and any required model evidence. It replays the saved setup and ordered
inputs directly. The version 1 coverage format remains portable within its
original direct or legacy managed binding path.

## Observation refinements

The TypeScript observer projects the TypeScript compiler API into the ordinary
`.uv` types in the `Ast`, `Call`, `Dependency` and `Metrics` modules.
Write the predicate against those types.

```unvibe
import Ast.*
module SourcePolicy
  requires Ast.ControlBody end requires
  type OneStatement(body: Ast.ControlBody) = body.statementCount = 1 end type
  type Scope:point product kind:String,sources:String end product =
    record kind:"each",sources:"src/**/*.ts" end record end type
  refinement ControlBodies
    abstract predicate SourcePolicy.OneStatement end abstract
    observation Ast.ControlBody
    scope SourcePolicy.Scope
  end refinement
end module
```

Install and register the observer in `package.json` under `unvibe.plugins`.
The kernel selects a provider of the linked observation type and loads its
entry only when a selected check runs. Source globs are relative to the
project root.

A logical statement can span physical lines and use automatic semicolon
insertion. To add a rule over control bodies, add a predicate and its
refinement with the observation type and scope. Use `kind: "each"` for
per-row predicates or `kind: "dataset"` for a predicate over the complete
set of rows. Incomplete selection or ambiguous providers leave the check
open.

| Installed package | Observation | Carrier declaration type |
| --- | --- | --- |
| `@archeonis/unvibe-plugin-typescript` | `typescript.ast`, `typescript.keywords`, `typescript.controlBodies`, `typescript.dependencies`, `typescript.functions`, `typescript.memberCalls` | |
| `@archeonis/unvibe-plugin-typescript` | `typescript.projectDependencies` | `Dependency.Scope` |
| `@archeonis/unvibe-plugin-pi-judge` | `pi.assessment` | `Judge.Rubric` |

For observations that take an argument, link it with `carrier Module.Arguments`.
The kernel checks membership in the observer's declared argument type before
running it. Use TypeScript refinement bindings with `examples` for selected model cases, and `cliObserver` or `cliSession`
for process observations of a CLI SUT. Define the application's expected behavior in its own .uv types.

## Plugin registration and selection

Register installed packages in the project's `package.json`:

```json
{
  "unvibe": {
    "plugins": ["@example/model-checker", { "package": "@example/source-observer", "setup": "observer-setup.mjs" }]
  }
}
```

The example below describes legacy API v4 registration. Each package
exports `unvibe-plugin.json` with an entry and a `capabilities` array. The
entry exports a default object with `run(invocation)`, or a named
`createPlugin(settings)` when the registration supplies setup. A package
can declare several kinds of capability:

```json
{
  "apiVersion": 4,
  "entry": "plugin.mjs",
  "capabilities": [
    { "kind": "observation", "id": "source.rules", "type": "Ast.Node" },
    { "kind": "model-check", "id": "model.safety", "claims": ["invariant"], "scopes": ["finite"] },
    { "kind": "sampling", "id": "generated-tests", "protocol": "fast-check", "families": ["pbt", "mbt"] }
  ]
}
```

The kernel chooses the kind from the `.uv` refinement. An observation
refinement supplies a linked point type. The kernel selects a registered
provider of that type. Ambiguous or unavailable providers leave the
obligation open. Plugin setup paths are relative to the project root and
belong in the `unvibe.plugins` registration.
The registry selects the first model-check capability matching the claim and scope.
Parameterless truth claims use the language evaluator when no truth-capable
plugin is registered. Scoped model checks stay open when the required
capability is unavailable. The selected plugins also check authored witnesses
and replay evidence in the current format. The simulation binding selects
both the relation checker and the required progress checks.
`unvibe verify --list --json` shows the chosen check, evidence basis and scope without importing
the entry or running setup. [Plugin API](../plugin-api/index.d.mts)

PBT and MBT resolve the matching `sampling` capability through this same
registry. Install `@archeonis/unvibe-plugin-fast-check` as a project
dev dependency. When no registered capability matches, the registry loads
that package by its default name. An unavailable sampler leaves that check
open. Sampling supplies fast-check's combinators, seed and shrinking
behavior. Unvibe admits generated inputs and evaluates observed outcomes
against the `.uv` claim, including replay. Inventory reads the sampler's
manifest and identity without invoking the entry.

Observation invocations supply an `ObservationHost` with value factories
and readers. The kernel admits the returned observation values against the
declared type and evaluates the `.uv` predicate.

Pi requires the pinned Pi SDK in the consumer project and explicit
authorization from a setup module that exports `PiJudgeOptions`. Set
`setup` in the package registration to its project-relative path. Write acceptance policy over
`Judge.Assessment`, for example
`forall finding in result.criteria where finding.verdict = "met" end forall`.
The report identifies this as qualitative evidence and retains validated citations.

Use `Dependency.Specifier` for exact import-specifier policies. Use
`Dependency.ScopedEdge` for rules over resolved local edges. Give it
a `Dependency.Scope` with `fromPattern` and `targetPattern`, select all
required source and target files, and use a predicate such as
`edge.targetMatches = false`. Use `Ast.Identifier`,
`Call.Direct` and `Metrics.Function` for naming, call and
metric policies. To compare exact diagnostics, set `scope.expect` to
`{ "declaration": "Module.Expected" }`, a point of type
`List(StaticRules.ExpectedFinding)`, and set the finding text with
`scope.message`. Use an empty list for a clean fixture.

## External model checker contract

The same plugin entry receives a `model-check` invocation containing the
immutable formed, linked model, the selected claim and the requested scope.
The input retains declarations, lexical bindings and resolved references.
An external backend preserves the translated claim and scope, and reports
unsupported constructs explicitly. A trusted Node host can also call
`runModelCheck({ projectRoot, entry }, query, plugin)` with the same plugin
object for queries such as inhabitation and leads-to. [Model data contract](../plugin-api/model-check.d.mts)

Install `@archeonis/unvibe-plugin-alloy` or `@archeonis/unvibe-plugin-tlc` and
register the package with a setup file:

```json
{
  "unvibe": {
    "plugins": [
      { "package": "@archeonis/unvibe-plugin-alloy", "setup": "alloy.setup.mjs" },
      { "package": "@archeonis/unvibe-plugin-tlc", "setup": "tlc.setup.mjs" }
    ]
  }
}
```

The setup module exports `{ jar, sha256, version, java?, timeoutMs? }`.
For example, set `jar` to `new URL("./tools/alloy.jar", import.meta.url)`,
`sha256` to the exact file digest, and `version` to the distribution version.
The plugins run the configured Java executable (`java` by default) and check
the JAR digest before launch. The engine identity includes the digest. The
bundled integration tests exercise Alloy 6.2.0 and the TLC JAR from the
TLA+ 1.8.0 release.

- **Alloy** verifies parameterless truth and inhabitation claims over finite
  integer domains. It supports integer comparisons, logical connectives,
  quantified domains, and parameterless aliases. Use constrained domains in
  `.uv`, or supply an explicit integer carrier or binding bounds through
  `runModelCheck`. The plugin derives the Alloy integer width from its encoding
  and reports unsupported constructs and widths greater than 12 bits explicitly.
  The collection fragment handles finite `Union` domains, sets, closed record
  points, set operations and comprehensions. To quantify over relations, use
  `Set` of a finite union of record points. A linked carrier limits the selected
  values as whole values, so a carrier for relation variables contains sets of pairs.
  The checker also translates linked finite `Collection`, `Relation` and `Graph`
  definitions, including `Relation.Value` and the bounded `repeat` in
  `Graph.PositiveClosure`. Open record products need a closed-shape restriction
  such as `Collection.FieldSet` before they supply a finite inferred domain.
  Alloy also searches for a finite weak simulation relation and checks an
  explicitly supplied relation against the same constraints.
- **TLC** checks a projected `Behavior.ValidLTS` or `Behavior.ValidMachine`
  using `host.readBehavior`. It supports invariants and deadlock freedom for
  finite graphs and depth scopes, and leads-to on complete finite graphs.
  For symbolic safety, reachability, deadlock and leads-to checks, it generates states
  from a finite carrier with linked initial and next-state predicates. This
  fragment currently supports scalar, record and set expressions. The symbolic
  translation conservatively bounds integer intermediate magnitudes to 30 bits.
  TLC also checks quiet divergence and preterminal cycles. A leads-to claim
  can name weak or strong fairness actions. The default disallows indefinite
  stuttering at a nonterminal state with an enabled transition. A stuck state
  can still violate leads-to. Symbolic leads-to lassos are rechecked against the
  linked next-state predicate and fairness assumptions. Choose `stuttering: "all"` to admit indefinite
  stuttering at every state.
- Both return scoped results. Counterexamples use encoded observation values
  and contain an assignment or trace, with a loop start for temporal
  failures. Tool timeouts and unavailable inputs leave the claim open.

Run the real-engine integration test with `UNVIBE_ALLOY_JAR` and
`UNVIBE_TLC_JAR` pointing to the two JAR files:

```sh
node --test scripts/model-check-engines.test.mjs
```

## Finite model checks

Choose a parameterless `Behavior.ValidLTS` or `Behavior.ValidMachine` point
in a model refinement. Link the scope and invariant declarations.

```uv
type Scope:point product kind:String,maxSteps:Int end product =
  record kind:"depth",maxSteps:1 end record end type
refinement SafeSwitch
  abstract safety Switch.Model end abstract
  scope Switch.Scope
  invariant Switch.Safe
end refinement
```

`Switch.Safe` takes one state and returns truth. A finite scope covers all
reachable states. A depth scope checks paths through the selected depth.
An optional `workLimit` sets the traversal and checking budgets. Link a
set point with `carrier` for model expressions that enumerate a scoped domain.

Use `witness Module.Witness` to check an authored closed set in finite scope.
An exact witness has a `states` set of records with `state`, `depth`, and,
for noninitial states, `parent`. Otherwise the verifier derives a witness
or a counterexample. Save `result.detail.evidence` from the JSON report and
recheck it with `--obligation Module.Claim --model-replay FILE`. Rechecking
saved evidence applies to a refinement without an authored witness.

Use `abstract simulation Module.Mapping end abstract` with a finite scope
and a point of type `Behavior.MappedRefinement`. The witness is a set of
concrete-to-abstract pairs. The checked relation follows the stdlib's weak
transition matching and checks initial coverage, inputs, terminal states and
silent divergence. Optional `requireProgress` checks deadlock freedom.
Alloy searches for an accepted relation. A supplied relation that violates
the constraints is invalid evidence. If Alloy exhausts the finite scope
without a relation, it refutes the existence claim. TLC checks silent
divergence and the optional deadlock obligation.

With TLC installed, `abstract deadlock Switch.Model end abstract` checks
deadlock freedom. Use `abstract leadsTo Switch.Model Switch.Pending Switch.Done end abstract`
for a leads-to claim. Its two state predicates come from the spec and its
finite scope can include `fairness:[record kind:"weak",action:"Switch.Respond" end record]`.
Each fairness predicate takes the source and target state.

Without a compatible registered plugin, a scoped model obligation stays open.
Version 3 evidence binds a path or assignment to the specification, claim and
scope. Unvibe checks a saved assignment against the original declaration.
Version 2 evidence also binds the configured engine. Run the obligation again
to regenerate evidence after changing one of its recorded inputs. These checks
report `selected-specification` evidence.

To inspect the per-claim stdlib coverage report in a checkout, run
`node scripts/audit-test-run.mjs WORKSPACE_TEST_LOG --stdlib-json`.
It records passing claim-specific tests with their actual scope and reports
open claims alongside model and support exports.

## Feasibility and construction

Use a scoped domain of possible initial values and select it with
`abstract inhabitation Counter.InitialDomain end abstract`. Alloy returns an
admitted value or reports that no value exists in the selected finite scope.

For a point contract, name the finite argument cases in `.uv`. Each member
is a record with one field for each parameter. The declaration's parameter
domains decide which supplied tuples are admitted.

When each parameter has a supported finite domain, omit `cases` to search
the declared signature symbolically. The checker separately searches for
an admitted input and for a construction failure. It can report an empty
input domain, a missing result, or a result outside the declared type. Save
and replay an assignment to check the failure against the original `.uv`
contract. Arbitrary point domains that depend on earlier arguments remain
outside the symbolic fragment. Supply explicit `cases` for those domains.

```uv
module Counter
  type Arguments: point Set(product n:Int end product) =
    set[record n:0 end record,record n:1 end record]
  end type
  type Successor(n:Int): point Restricted(Int,m=>m=n+1) = n+1 end type
  type Scope:point product kind:String end product = record kind:"finite" end record end type
  refinement HasSuccessors
    abstract constructive Counter.Successor end abstract
    scope Counter.Scope
    cases Counter.Arguments
  end refinement
end module
```

A construction check requires at least one admitted tuple and an admitted
result for every admitted tuple. The report distinguishes empty input
domains, undefined results and results outside their annotation. It is
conditional on the supplied argument scope.

## Kernel and generation

`@archeonis/unvibe-kernel` exposes `validate`, `verify`, `generate`,
`listGenerators` and `generateSutContract` to Node callers. The former
`@archeonis/unvibe-verification` package forwards its entry points to the
kernel for migration.

Generation targets reference a capability ID and a project-relative output
directory. An optional `plugin` field disambiguates a capability ID shared
between packages. Target-specific `options` are passed to the generator.
See the [CLI guide](../cli/README.md#generate-uv-artifacts) for configuration
and built-in generators.

An API v5 plugin advertises capabilities in its exported `unvibe-plugin.json`.
For a generator, use a manifest entry such as
`{ "kind": "generation", "id": "example.catalog" }` and a matching entry
module. Compile TypeScript plugin code to JavaScript and point the manifest at
the compiled file.

```ts
import type { UnvibePlugin } from "@archeonis/unvibe-plugin-api";

export default {
  generators: {
    "example.catalog": {
      generate({ modules }) {
        return { artifacts: [{
          path: "catalog.json",
          mode: "overwrite",
          content: JSON.stringify(modules.map(({ name }) => name.name), null, 2) + "\n",
        }] };
      },
    },
  },
} satisfies UnvibePlugin;
```

The other optional groups are `observations`, `modelChecks` and `samplers`.
The keys in each group correspond to the IDs in the manifest. API v4 packages
continue to load through their existing `run(invocation)` entry point.
The plugin API package provides declarations for type imports. The kernel
supplies host services and checks the executable exports when it loads a
trusted local plugin.

Use `unvibe.plugins` to register a package or a package and a project-relative
setup module. Setup registrations call the entry's named `createPlugin`
export with the setup module's default value. Without setup, the entry's
default export supplies the implementation.
