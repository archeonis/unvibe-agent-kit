# Executable Unvibe 8 subset

The [candidate semantics](reference/semantics.md) define the language. This implementation executes only its scalar fragment. Parsing and linkage support more constructs than execution; unsupported formation or evaluation never establishes a claim.

## Formation and judgments

`compileV8Declaration(spec, id)` reads the typed AST and resolved references, checking the selected declaration and its dependencies before admitting execution. It does not interpret the concrete syntax tree. It supports exact scalar points (`Int`, `String`, `Bool`, `Null`, and `Unit`), scalar primitive domains and `Never`, scalar `Restricted` domains, `let`, conditionals, arithmetic, concatenation, comparisons, lexical bindings and calls. Earlier scalar arguments can determine later domains and the result annotation. `Unit` and `unit` denote the same point; `Null` and `null` likewise. Boolean data are not truth domains. Formation checks both branches of a conditional without executing them.

A formed declaration exposes independent, argument-scoped judgments:

- `admits(args)`: each argument belongs to its parameter domain in declaration order.
- `point(args)`: the exact point produced by the body, without assuming that it belongs to its annotation.
- `accepts(args, value)`: actual membership of an observation in the annotated result domain.
- `member(args, value)`: actual membership of a point in the declaration body used as a descriptor.
- `truth(args)`: the unit point's membership in a statically Unit-bounded descriptor.

No finite sample implies universal point-contract validity. `validateV8Formation` checks formation of loaded definitions, not their contract or truth obligations. The CLI enables it with `unvibe validate --semantics`.

## Execution limits

`Int` uses JavaScript `bigint`, `Bool` uses `boolean`, and `Unit` is the exported `unit` singleton. Exact point literals also describe their singleton domains. Captured restrictions are evaluated for membership, but normalized equality of captured descriptions is unsupported. Integer and execution budgets are bounded. Unsupported constructs, invalid formation, evaluation errors, and exhaustion are distinct diagnostics with source spans.

Structured descriptor execution, `Quote`/`El`, universes, guarded recursion, semantic undefinedness, and finite-scope enumeration are not implemented. In particular, syntax and linkage of the bundled libraries are not guarantees that they can yet execute. The package's structural-value utilities do not turn those values into executable descriptors.
