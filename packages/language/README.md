# Unvibe language

`@archeonis/unvibe-language` implements Unvibe 8 candidate syntax, linking, and a documented scalar execution subset. Canonical sources use `.uv`. See the [language reference and standard library](reference/README.md), [ANTLR grammar](grammar/Unvibe_v8.g4), and [implemented semantics](SEMANTICS.md).

## Parse and link

`parseSpecification(source, file)` preserves declaration annotations, tokens, comments, and whitespace. The tokens and ordered `trivia` array cover the original source with UTF-16 offsets. Invalid syntax throws a located `SpecificationSyntaxError`. Parsing alone does not resolve or validate claims.

```sh
npm exec -- unvibe parse-v8 spec/main.uv
npm exec -- unvibe validate --root .
npm exec -- unvibe validate --root . --entry spec/main.uv --module-source Tools=vendor/tools.uv
```

`validate` discovers `spec/**/*.uv` unless explicit entries are supplied. It loads relative imports and links declarations with the `requires`/`provides` contracts. Wildcard imports require an explicit module-source mapping. Each entry retains its own import visibility. The linker rejects duplicate decoded record, product, sum and match labels and cycles in lexical product-field dependencies. It does not infer contextual sum constructors.

## Execute supported declarations

```ts
import { compileV8Declaration, loadSpecification, selectDeclaration } from "@archeonis/unvibe-language";

const spec = await loadSpecification({ projectRoot: process.cwd(), specification: "spec/main.uv" });
const { target } = selectDeclaration(spec, ["Orders", "Limit"]);
const oracle = compileV8Declaration(spec, target.id);
if (oracle.kind !== "formed") throw new Error(oracle.reason);
const result = oracle.member([], 4n);
```

`validateV8Formation(spec)` checks supported formation rules across the loaded graph; the CLI equivalent is `unvibe validate --semantics`. Point computation, result membership, and truth are distinct scoped judgments. Unsupported semantics are reported explicitly and do not pass validation. For implementation tests over annotated scalar point contracts, see [`createV8PointOracle`](../check/README.md#an-oracle-from-the-specification).

## Standard library

The package includes the `.uv` standard library and examples under `stdlib/` and `examples/`. Use `import.meta.resolve("@archeonis/unvibe-language/stdlib/relation.uv")` to locate a distributed source. Copy any required sources inside the consuming project boundary before importing them, or configure project-local wildcard mappings.

## Internal layers

`src/core/` defines the source model, values and diagnostics. `src/frontend/` parses and links source using `src/generated/`. `src/runtime/` implements formation and executable judgments; sampling and verifier bindings live in `@archeonis/unvibe-check`.
