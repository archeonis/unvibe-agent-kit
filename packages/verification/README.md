# Unvibe Verification

`@archeonis/unvibe-verification` links trusted TypeScript bindings to canonical `.uv` declarations. Install it alongside `@archeonis/unvibe-cli` in your project and use Node 26.15 or later. Verification and the CLI use the same `@archeonis/unvibe-language` package; do not install a second copy for point construction.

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
| `examples` | Compare selected argument points to the canonical contract, or use `nativeNodeTests` to attach existing named tests explicitly. |
| `property` | Sample admitted points and replay a failing point with its seed and path. Install `fast-check` (4.0.0 or later) explicitly to use this adapter. |
| `model` | Run generated traces through a driver and the selected `.uv` LTS. Install `fast-check` for this adapter too. |
| `archunit` | Apply a supported `.uv` static dependency claim to a selected source set. Install `archunit@2.5.5` explicitly to use this adapter. |
| `oxlint` | Translate a supported `.uv` construct claim into an isolated rule; supply a trusted Oxlint 1.98.0 executable. |

Derived example, property and model checks use the supported local ESM fragment. Declare project-local runtime helpers not already included in the resolved binding or export chain in the adapter's `inputs`. The verification kernel has no dependency on adapter tool APIs. Finite sampling is empirical, not exhaustive; qualitative evidence does not establish implementation conformance. See the [verification contract](https://github.com/archeonis/unvibe-agent-kit/blob/main/REFINEMENT-VERIFIER-CONTRACT.md) for rule forms, material boundaries and supported evidence.

Install only the tools for the adapters your project uses. For example, `npm install -D fast-check@4` enables property and model checks, and `npm install -D archunit@2.5.5` enables architecture checks. These tools are deliberately not declared as peer dependencies: GitHub Packages does not serve `peerDependenciesMeta`, so npm would install every optional peer with the core package. The TypeScript adapter uses a compiler (5.4 to 6.x), and the lint adapter uses `oxlint@1.98.0`. The core workflow and example checks need none of them; Verification keeps Language and the parser used for TypeScript subject resolution as runtime dependencies.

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

### Lint rules and plugins from the specification

`@archeonis/unvibe-verification/oxlint-policy` lints with Oxlint and project-supplied JS plugins without a project lint configuration, tool wrapper or fixture files. The consuming project opts in by installing Oxlint (version 1.98.0) and the plugin; nothing else in the package needs either. The specification supplies stable requirement identifiers, policy values and every expected diagnostic. One data mapping says which rule and options each identifier means:

```ts
import { lintObserver, lintScreen, lintInventory } from "@archeonis/unvibe-verification/oxlint-policy";

const requirements = {
  "FT-DECL-CLASS": { rule: "host-project/no-classes", options: { internalPackages: { $point: "Policy.internalPrefixes" } } },
  "FT-ASSERTION": { rule: "typescript/consistent-type-assertions", options: { assertionStyle: "never" } },
};
const tool = { id: "lint", executable: "/abs/path/to/node_modules/.bin/oxlint", plugins: ["tools/lint/plugin.ts"], requirements };
```

- `lintScreen({ ...tool, selection: "Policy.requirements" })` is a source screen. `selection` names a parameterless `point Set(String)` of requirement identifiers; `{ $point: "Module.name" }` options take their value from a `point` declaration, so a policy value is edited in the `.uv` file only. The screen lints exactly the bound files with exactly the selected rules and passes only when nothing is diagnosed.
- `lintObserver({ ...tool })` observes rule behavior with named examples, an enumerated domain or `properties`. A case is a record with `requirement`, `source` and optionally `file`; other fields feed `{ $case: "field" }` options. The observation is the sorted list of diagnosed lines (`report: "diagnostics"` adds messages). Expected lines come from the claim, so a spurious diagnostic on a clean case and a missed or misplaced one on a violating case are refutations. `case: { requirement, source: [...pieces] }` builds the source from the claim's arguments with literal text, `{ arg }`, `{ field }` and conditional pieces, so a claim with several parameters can be enumerated or sampled with Fast-check.
- `lintInventory({ ...tool })` observes `{ requirements, unmapped, missing }`: the mapped identifiers, the plugin rules no requirement maps and the mapped rules the plugin does not provide. With `caseSets: ["Module.cases", ...]`, which name `point Set` declarations of cases with `requirement` and `expect` fields, it also observes `cleanCovered` and `violatingCovered`, the requirements that have a case without and a case with expected diagnostics, so a requirement that nothing challenges is a refutation. Pair it with a claim that lists the specified requirements.

One implementation stages the sources, generates a configuration that enables exactly the selected rules at error level with exactly the stated options and loads the stated plugins, and confirms the tool version, the effective rules and options, the exact file selection and every diagnostic. Inline overrides, parse errors, unsupported files, unknown or ambiguous requirements, a missing plugin and an unavailable, changed or mismatched tool are never a pass. The identity of the tool at binding load (its launcher, mode and digest, and a digest of the package it lies in together with the sibling `@oxlint` bindings, with no machine-specific path) and the directory of each plugin are part of the verifier's identity, so a stored result stays current when the tree is moved and becomes stale when the tool or a plugin file changes. Plugin paths may contain spaces, `#` and Unicode but no glob or control characters. `timeoutMs` limits each Oxlint invocation (default 30000). A clean screen is static evidence for the selected rules; it does not show that a plugin observes every construct. The plugin is trusted code, and `lintInventory` imports it in the verifying process.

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
- The identity covers the whole protocol and the compiler. Listing state neither stages a workspace nor loads the compiler. `ArchUnitTS` remains the observer for supported edge claims.

## Artifact refinement

Use `createUnvibe` to load a model, register a refinement and configure trusted Node builds, observation adapters and policies. Then attach `pinnedArtifact({ runtime, registration, request })` to a binding selecting the same claim and pinned source/export. The binding's state preserves runtime observations, receipts and coverage. `runtime.verify` and `verificationJSON` remain available to trusted programs that need the low-level result without the CLI state writer. Workers run trusted pinned code; they do not provide OS isolation.

## Standalone verification utilities

`check` and `challenge` support manually derived checks and alternate-specification comparisons. `readSpecificationFingerprint` lets a manual test pin its source snapshot and reject stale specification inputs. `propertyTest` and `modelBasedTest` remain available from their adapter subpaths for standalone tests. `bindNodeTest` and `bindOxlint` are standalone runners; the latter can use the project's own lint configuration. None of these standalone utilities discovers obligations or writes workflow state.

## Migration

Move old refinement configuration to explicit TypeScript bindings. Replace listing and status commands with `verify --list` and execution commands with `verify`. There is no separate register, scaffold or review command. JSDoc annotations, legacy configuration and old approvals do not create or close current obligations. The only active state path is `proof-obligations.lock`. A file with the current `unvibe-verification-v1` schema can be moved there from `unvibe-verification.lock.json` if the destination does not exist. Archive a retired lock before rerunning verification; retired schemas are rejected without rewriting them.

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

## Static observations from installed plugins

Install `@archeonis/unvibe-plugin-typescript` and a TypeScript version with the
compiler API in the consuming project. Register the installed package in
`unvibe.plugins.json`:

```json
{ "plugins": ["@archeonis/unvibe-plugin-typescript"] }
```

Define the rule and its source selection in `spec/static.uv`. The plugin
observes the AST. The predicate is an ordinary Unvibe proposition.

```unvibe
import Ast.*
import StaticRules.*
module StaticChecks
  requires Ast.* StaticRules.* end requires
  type sources: point String = "src/**/*.ts" end type
  type OneStatement(body: Ast.ControlBody) = body.statementCount = 1 end type
  type rules: point Set(StaticRules.Rule) = set[
    record id:"one-statement", observation:"typescript.controlBodies",
      predicate:"StaticChecks.OneStatement", mode:"each" end record
  ] end type
end module
```

Run `unvibe verify --json` or select a different policy with
`unvibe verify --static <file>`. A logical statement may span physical lines
and use automatic semicolon insertion. Observations also include AST kinds,
resolved imports, function metrics and typed member calls. Syntax and incomplete
resolution diagnostics prevent acceptance of the affected analysis.

`--list` inspects plugin manifests and rules without importing the plugin entry
module. Packages are trusted local code. The loader resolves a package's
`./unvibe-plugin.json` export from the project and imports its declared ESM entry
only when required by a selected check. Restart a long-running host after changing
the files of an already loaded plugin package.

Use `mode:"each"` for a predicate over individual rows, including a complete
empty dataset. Use `mode:"dataset"` for a predicate over a set of rows, for
example when the policy requires a minimum count. An incomplete observation
leaves the check open in either mode.

| Installed package | Observation | Argument |
| --- | --- | --- |
| `@archeonis/unvibe-plugin-typescript` | `typescript.ast`, `typescript.keywords`, `typescript.controlBodies`, `typescript.dependencies`, `typescript.functions`, `typescript.memberCalls` | |
| `@archeonis/unvibe-plugin-cli` | `cli.steps` | `Cli.Invocation` |
| `@archeonis/unvibe-plugin-node` | `node.tests` | `NodeTest.Selection` |
| `@archeonis/unvibe-plugin-oxlint` | `oxlint.diagnostics` | `Lint.Configuration` |
| `@archeonis/unvibe-plugin-pi-judge` | `pi.assessment` | `Judge.Rubric` |

For observations with arguments, set the rule's optional `argument` field to
the qualified name of a parameterless `.uv` point declaration. The kernel
checks that the value belongs to the argument type before executing the plugin.
The Oxlint package uses the consuming project's Oxlint 1.98.0. Pi requires a
project installation of the pinned Pi SDK and a trusted setup module exporting the plugin’s `PiJudgeOptions`, including
an explicit authorization callback. The optional `setup` object in
`unvibe.plugins.json` maps the package name to the project-relative module path.

The Pi plugin replaces the former `@archeonis/unvibe-verification/judge` and
`@archeonis/unvibe-verification/pi-judge` entry points. It owns the transport and
validates complete, cited findings about the criteria in `Judge.Rubric`. A
`Judge.Assessment` contains those findings. Put the acceptance policy in a
`.uv` predicate over them, for example
`forall finding in result.criteria where finding.verdict = "met" end forall`.
Recorded qualitative evidence includes the cited findings. Missing evidence
leaves the check open. Install the plugin only in projects that use Pi.
