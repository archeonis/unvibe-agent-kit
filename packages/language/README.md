# Unvibe language

`@archeonis/unvibe-language` implements Unvibe parsing, linking, and executable judgments. Canonical sources use `.uv`. See the [language reference and standard library](reference/README.md), [ANTLR grammar](grammar/Unvibe.g4), and [implemented semantics](SEMANTICS.md).

## Parse and link

`parseSpecification(source, file)` returns a typed `ast` and separately preserves the concrete syntax tree, comments, and whitespace. The AST has named fields for modules, declarations, parameters, result annotations, and expressions. Expressions are discriminated by `kind`; integer literals keep exact digit strings. AST nodes carry source spans and declarations share IDs with the linker. The tokens and ordered `trivia` array cover the original source with UTF-16 offsets. Invalid syntax throws a located `SpecificationSyntaxError`. Parsing alone does not resolve or validate claims.

```sh
npm exec -- unvibe parse spec/main.uv
npm exec -- unvibe validate --root .
npm exec -- unvibe validate --root . --entry spec/main.uv --module-source Tools=vendor/tools.uv
```

`validate` discovers `spec/**/*.uv` unless explicit entries are supplied. It loads relative imports and links declarations with the `requires`/`provides` contracts. Wildcard imports resolve through installed specification packages, the bundled standard library, or explicit `--module-source` mappings. The loader parses only the sources reached from the selected entries. [Specification packages](../cli/README.md#install-and-publish-specification-packages) Each entry retains its own import visibility. The linker rejects duplicate decoded record, product, sum and match labels and cycles in lexical product-field dependencies. It does not infer contextual sum constructors.

To start from one `.uv` file and follow its transitive imports, use the file API:

```ts
import { parseSpecificationFile } from "@archeonis/unvibe-language";

const graph = await parseSpecificationFile("spec/main.uv", { projectRoot: process.cwd() });
for (const file of graph.files) {
  for (const module of file.ast.modules) {
    for (const declaration of module.declarations) console.log(declaration.name.name, declaration.body.kind);
  }
}
```

Without `projectRoot`, the import boundary is the entry file's directory. Pass a wider root for imports into sibling directories. Supply `moduleSources` for explicit wildcard mappings. The graph exposes resolved declaration references separately by source span; the AST does not encode lexical binding resolution or semantic judgments. The existing multi-entry loader and concrete syntax remain available for other consumers.

## Execute supported declarations

```ts
import { compileDeclaration, loadSpecification, selectDeclaration } from "@archeonis/unvibe-language";

const spec = await loadSpecification({ projectRoot: process.cwd(), specification: "spec/main.uv" });
const { target } = selectDeclaration(spec, ["Orders", "Limit"]);
const oracle = compileDeclaration(spec, target.id);
if (oracle.kind !== "formed") throw new Error(oracle.reason);
const result = oracle.member([], 4n);
```

`validateFormation(spec)` checks supported formation rules across the loaded graph; the CLI equivalent is `unvibe validate --semantics`. Point computation, result membership, and truth are distinct scoped judgments. Unsupported semantics are reported explicitly and do not pass validation. For implementation tests over annotated point contracts, see [`createPointOracle`](../verification/README.md#standalone-verification-utilities).

A `refinement` selects a verification obligation. It can select a truth claim,
state a scoped model claim such as safety, deadlock freedom, leads-to,
simulation, inhabitation or constructivity, or link a concrete artifact or observation type
for artifact verification. Use the CLI or Verification for evidence.
[Refinement syntax](reference/language.md#refinement-declarations) · [Verification](../verification/README.md)

## Standard library

The package includes the `.uv` standard library and examples under `stdlib/` and `examples/`. Use `import.meta.resolve("@archeonis/unvibe-language/stdlib/relation.uv")` to locate a distributed source. A filesystem load can resolve a requirement like `requires Relation.Pair` directly from the bundled library. Use a relative import to select a project-local copy explicitly.

## Internal layers

`src/core/` defines the source model, values and diagnostics. `src/frontend/` parses and links source using `src/generated/`. `src/runtime/` implements formation and executable judgments; sampling and verifier bindings live in `@archeonis/unvibe-verification`.

`loadModel` forms an immutable snapshot from a filesystem entry or explicit source snapshots and a resolver. Its digest identifies source content, resolved imports and the semantic revision. `resolveModelDescriptor` binds a qualified declaration and positional arguments to that snapshot; use `member`, `point`, or `quote` to select an observation. Neither loading nor binding discharges the model's outstanding obligations.

`encodePoint` and `decodePoint` use the versioned `unvibe-point-v1` tagged JSON envelope. Integers are canonical decimal strings; ordered points preserve order and unordered points use the evaluator's canonical order. Resolve transported quotes through explicitly loaded models. A code returned by a scope-free `resolveModelDescriptor` handle has a portable reference; arbitrary anonymous or scope-dependent captured codes without a portable reference are rejected. Supply an expected descriptor to `decodePoint` to validate actual admission, including variant labels. An explicit scope may carry per-universe quote catalogs; supplying one does not prove that the selected scope is adequate.

`compareScopedDescriptors` selects inclusion or two-direction equivalence for two model-bound descriptor references. It returns an admitted distinguishing point for a refutation, or a verdict limited to the explicit complete carrier. This API never changes DSL `=` and cannot infer equality outside the carrier. Compare actual singleton annotation results separately with `verifySelection`.
