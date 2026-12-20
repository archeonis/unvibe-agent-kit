# Unvibe language

`@archeonis/unvibe-language` parses and links Unvibe v7 `.uv` sources. V7 has
four declaration forms: `type`, `term`, `predicate`, and `refinement`. The
[language reference](../agents/skills/unvibe-specification/references/v7/language.md)
and [core semantics](../agents/skills/unvibe-specification/references/v7/core-semantics.md)
describe the language independently of what the validator implements.

When upgrading an older project, rename specification files to `.uv` and update
imports, check entries, and module-source mappings. Convert removed forms to v7
contracts as well: for example, use `Restricted` for bounded types, `Operation`
for operation contracts, and `Behavior` or `Session` for stateful models. Keep
runtime adapter bindings in host configuration, outside the specification.

## Install in a project

Use Node.js **26.15.0 or later**. This package is published to GitHub Packages,
not npmjs.org. Configure the `@archeonis` scope and authenticate:

```sh
npm config set @archeonis:registry https://npm.pkg.github.com --location=user
npm login --scope=@archeonis --registry=https://npm.pkg.github.com --auth-type=legacy
```

Use your GitHub username and a personal access token (classic) with
`read:packages` as the password. Your account must have access to this package.
Do not commit the token.
Once the version is published, run from the target project:

```sh
npm install --save-dev --save-exact @archeonis/unvibe-language@0.4.0
```

Use a regular dependency instead if production code imports the API. For a
local trial before publication, install the built language tarball instead.

## Develop in this repository

Run from the repository root:

```sh
npm ci
npm run build -w @archeonis/unvibe-language
npm test -w @archeonis/unvibe-language
npm run check:unvibe-parser -w @archeonis/unvibe-language
```

From `packages/language`, regenerate the parser from
[`grammar/Unvibe.g4`](grammar/Unvibe.g4) with `npm run generate:unvibe`.
The package exports the grammar as `@archeonis/unvibe-language/Unvibe.g4`.

## Validate a project

Install `@archeonis/unvibe-cli`, then run from the target project root:

```sh
npm exec -- unvibe validate --root .
npm exec -- unvibe validate --root . --entry spec/main.uv --entry spec/helper.uv
npm exec -- unvibe validate --root . --entry spec/main.uv --module-source Tools=vendor/tools.uv
```

Without explicit entries, the command selects all regular `spec/**/*.uv`
files, in path order, without recursing through nested directory symlinks.
Explicit entries are also deduplicated and sorted. Paths are relative to the
project root and imports follow the normal loader rules. Selecting another
entry never grants implicit permission to use its declarations. A missing or
empty entry set fails, as do syntax, linking, and supported static check errors; diagnostics include the
source path and location. In TypeScript the same operation is available as
`validateProject({ projectRoot, entries, moduleSources })`, with mappings
supplied as a `ReadonlyMap<string, string>`.

Use `selectDeclaration(spec, ["Orders", "Submit"], "spec/main.uv")`
for an exact member selection, or `selectDeclaration(spec, { module: ["Orders"] }, "spec/main.uv")`
for a module wrapper. An explicit entry must match a canonical
path in `spec.entries`; omit it only for single-entry graphs. Member selection
still follows `findDeclaration`: locally declared members and explicitly
required public imports. Module selection sees wrappers in the entry and its
transitive imports, not disjoint entries, and does not grant access to members
or change what a source reference may name. Persistent bindings should use
segment arrays or canonical declaration IDs, not bare names.

The API exposes the concrete syntax tree, source spans, comments, declarations,
module contracts, and linked declaration references. Validation checks syntax,
import containment, unique declaration identities, module visibility and cycles,
and applies the same surface elaboration rules to all modules, including the
standard library. It checks declaration and intrinsic arity, binder positions,
expression sorts, and primitive operands where they can be inferred from syntax
and simple annotations. An unresolved call must match a known sum tag, but this
pass does not establish that a tag belongs to the expected sum or that its
payload is valid. It does not normalize dependent types, discharge membership
obligations, admit recursive bodies, or establish that a refinement is valid.

## Standard library

The package includes ordinary `.uv` sources for Architecture, Behavior,
Collection, Composition, Graph, Operation, Quality, Relation, Role, Session,
Source, and Strings, plus six examples. Resolve a source path with
`import.meta.resolve("@archeonis/unvibe-language/stdlib/relation.uv")` in Node.
Keep the relative layout of `stdlib/` when copying modules into a project (for
example to `vendor/unvibe/stdlib/`), since they import one another by relative
path. No library is implicitly in scope. Use a relative file import and declare
`requires Relation.Pair` (or `requires Relation.*`) to use its public symbols.
For `import Relation.*`, pass an explicit mapping with `--module-source
Relation=vendor/unvibe/stdlib/relation.uv` or `moduleSources` in the API.

## Execute supported v7 declarations

For a loaded specification containing a canonical `Domain.Percentage` type:

```js
import { analyzeModel, createSpecificationOracle, loadSpecification, selectDeclaration } from "@archeonis/unvibe-language";

const spec = await loadSpecification({ projectRoot: process.cwd(), specification: "spec/domain.uv" });
const { target } = selectDeclaration(spec, ["Domain", "Percentage"]);
const oracle = createSpecificationOracle(spec, target.id);
if (oracle.kind !== "ready") throw new Error(oracle.reason);
const verdict = oracle.evaluate([100n]);
if (verdict.kind !== "evaluated") throw new Error(verdict.reason);
const evidence = analyzeModel(oracle, [[-1n], [0n], [100n], [101n]]);
```

The same `oracle.evaluate` can be used in a native test to compare the verdict
against the actual artifact. The four inputs are a selected scope, not the
integer domain. `compileExecutable` and `evaluateExecutable` also support
selected scalar terms. `analyzeRefinementMembership` checks only scoped scalar
abstraction range preservation. `createInterpreter` evaluates terms and predicates over structured values (sets,
lists, maps, products and sums) and tests membership in structured types; `toHost` and the interpreter's `fromHost`
convert between them and JavaScript values. See [the executable subset, structured values and value encoding](SEMANTICS.md)
for unsupported constructs, limits and provenance. The v7 grammar, validator,
and manual verification interfaces are unchanged.

## Unvibe 8 candidate

The package includes the [Unvibe 8 candidate 0.2 reference](v8/README.md), author-supplied examples and standard library, and the [v8 grammar](grammar/Unvibe_v8.g4). `parseSpecification(source, file)` parses `.uv8` source and preserves spans, declaration annotations, and trivia. Terminal nodes and the ordered `trivia` array (whitespace and comments) cover the original source without gaps, in JavaScript UTF-16 offsets. `comments` is the comment-only view. Invalid syntax throws `SpecificationSyntaxError` with a source span. The CLI equivalent is `unvibe parse-v8 FILE ...`.

Use `loadV8Specification` or `unvibe validate --language v8 --root DIR --entry FILE.uv8` to load `.uv8` imports and link declaration references with the `requires`/`provides` contracts. With no `--entry`, the command discovers `.uv8` files under `spec/`. The linker handles explicit `Variant` construction syntax, but does not infer contextual tag constructors, complete descriptor formation, evaluate models, or produce evidence. The linker rejects duplicate decoded record, product, sum and match labels and cycles in lexical product-field dependencies. The bundled sources qualify ambiguous local/imported names to comply with v8's linking rules.

`parseSpecification` only accepts v8 syntax. The remaining v7 loader and `validate` path are temporary migration scaffolding. The existing evaluators reject a linked v8 graph rather than applying v7 semantics. Check can discover v8 point contracts and explicitly selected truth claims and attach caller-supplied verifiers. Discovery does not evaluate these claims. The Check package provides a separate executable scalar point oracle. No v7 review or evaluation is promoted to v8 evidence.

`compileV8Declaration` checks formation of one declaration and its transitive dependencies in the executable scalar fragment. It supports five scalar point shapes, primitive domains, scalar restrictions, scalar arithmetic and comparisons, Unit-bounded logic, conditionals, lexical bindings and named calls with scalar-dependent argument/result contracts. Formation checks both branches before evaluation. `point`, `accepts`, and `truth` expose separate judgments for the exact result, actual result membership, and truth. `validateV8Formation` checks formation throughout a linked graph; the CLI exposes it via `validate --language v8 --semantics` and reports unsupported judgments separately from invalid ones. This is not a proof of point contracts or selected truth claims.

This fragment does not implement structured descriptors, `Quote`/`El`, universes, guarded recursion, semantic undefinedness, or finite-scope enumeration; consequently it cannot yet semantically validate all bundled libraries.

## Internal layers

The package root is the public API. The directories under `src/` are implementation boundaries, not public subpaths.

| Directory | Responsibility |
| --- | --- |
| `core/` | Syntax and resolved model, structural values, declaration/reference indexes, and shared diagnostics. No parser, evaluator, or verification dependencies. |
| `frontend/` | Parse, resolve, elaborate, load, and validate specifications. Generated ANTLR sources stay in `src/generated/`. |
| `runtime/` | Interpret resolved declarations, test type membership, and decode host values by type. Does not import the scalar evaluator or the frontend. |
| `scalar/` | Compile and evaluate scalar plans. The compiler also uses the frontend's lexical binder traversal. |
| `analysis/` | Scoped model and refinement analyses and the narrow integer-membership compatibility API. |

`@archeonis/unvibe-check` consumes the public API and owns verifier integration and property-test sampling. Sampling does not belong in the runtime and cannot serve as complete scoped enumeration for `Members` or typed quantifiers. The two evaluation paths remain separate; sharing the model does not make their supported subsets identical.

## Exact membership for one integer-bound fragment

`evaluateIntegerMembership(declaration, value)` accepts an exact `bigint` and a
parsed declaration of the form `type Name = Restricted(Int, x => x < N) end type`
or the inclusive `<=` variant. `N` is an unsigned decimal integer literal with an
optional unary minus. All comparisons use mathematical integers. The result
is `{ kind: "evaluated", member }` for that single value or
`{ kind: "unsupported", reason, span }` outside the fragment. In particular,
aliases, parentheses, compound predicates, arithmetic and attachments are not
evaluated. This is a concrete judgment for one supplied value, not a proof,
solver, or fallback for the rest of the language.
