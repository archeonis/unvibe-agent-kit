# Executable Unvibe subset

The [candidate semantics](reference/semantics.md) define the language. This implementation executes scalars, nested lists and sets, record points, maps, and tagged sums. Parsing and linkage support more constructs than execution; unsupported formation or evaluation never establishes a claim.

## Formation and judgments

`compileDeclaration(spec, id)` reads the typed AST and resolved references, checking the selected declaration and its dependencies before admitting execution. It does not interpret the concrete syntax tree. It supports exact scalar points (`Int`, `String`, `Bool`, `Null`, and `Unit`), scalar primitive domains and `Never`, scalar `Restricted` domains, `let`, conditionals, arithmetic, concatenation, comparisons, lexical bindings and calls. Earlier scalar arguments can determine later domains and the result annotation. `Unit` and `unit` denote the same point; `Null` and `null` likewise. Boolean data are not truth domains. Formation checks both branches of a conditional without executing them.

A formed declaration exposes independent, argument-scoped judgments:

- `admits(args)`: each argument belongs to its parameter domain in declaration order.
- `point(args)`: the exact point produced by the body, without assuming that it belongs to its annotation.
- `accepts(args, value)`: actual membership of an observation in the annotated result domain.
- `member(args, value)`: actual membership of a point in the declaration body used as a descriptor.
- `truth(args)`: the unit point's membership in a statically Unit-bounded descriptor.

No finite sample implies universal point-contract validity. `validateFormation` checks formation of loaded definitions, not their contract or truth obligations. The CLI enables it with `unvibe validate --semantics`.

## Finite collections

`List(T)` and `Set(T)` admit collections whose elements belong to `T`, including nested lists, sets, records and restrictions. Use `listPoint` and `setPoint` to supply collection arguments from TypeScript. Lists preserve order and duplicates; sets deduplicate and compare independently of order. Lists concatenate with `++`; sets support `union`, `intersection`, and `difference`. `cardinality` counts actual members (or UTF-16 code units for strings). `in` tests containment in an actual collection point, whereas `belongs to` checks descriptor membership.

`forall` and `exists` support ordered `in` binders over supplied finite lists and sets with a known common element shape. A later source may use an earlier binding. No ambient carrier is inferred: typed binders and `Members` are not implemented. Both quantifiers propagate hard evaluation diagnostics rather than masking them with a decisive earlier operand. `collect list` and `collect set` accept finite `in` generators, an optional `where`, and a point-producing `yield`. `collect map` also supports `key -> value` yields. Pattern generators are not implemented. Ordered traversals of sets use structural order: unit, null, Boolean, integer, string, record, list, set, map, variant; records order fields by UTF-16 label and collections compare their child sequences lexicographically. Integers compare mathematically, not by their printed digits.

## Records and products

`record ... end record` constructs an exact point. Field order does not affect equality, and exact point membership rejects additional fields. `product ... end product` is an open domain: required fields must belong to their descriptors, and additional fields are allowed. Fields may contain supported records, collections or scalars. A projection `value.field` is formed only when the point's shape guarantees the named field. `keys(record)` returns the set of actual labels. Use `recordPoint({ ... })` to construct a record observation for the point oracle.

Product fields that reference another field of the same product are not executable yet. They are reported as unsupported rather than being interpreted as references to surrounding bindings.

## Maps and tagged sums

`Map(K, V)` admits finite maps with structurally unique keys in `K` and values in `V`. `map ... end map` and `collect map` construct exact map points. Duplicate keys are invalid, including structurally equal record keys. `p in m` tests key membership; `keys(m)`, `entries(m)`, and `cardinality(m)` expose finite observations. Entries are records with `key` and `value` fields. Dependent map types and map indexing are not yet supported.

`sum` describes a tagged domain; `Variant("Tag", payload)` constructs an exact tagged point. `TagIs` with a literal label and exhaustive `match` use a statically known label and payload shape. A missing case requires semantic undefinedness and is unsupported. Contextually inferred constructor calls and pattern generators are not implemented.

## Quoted types and intersections

`Quote(T)` constructs an exact type code and `El(q)` interprets it without choosing a member of its descriptor. `Uᵢ` admits quoted descriptors of level at most `i`. Levels are cumulative and account for nested point contents; restrictions retain their base descriptor's level. Quotations are ordinary point values, including inside records. Equality is implemented for quotes of structurally comparable descriptors. Normalized equality of intersections or captured restrictions (including inside quotes) is not supported.

Calls specialize type parameters from statically known quote shapes. From TypeScript, pass `compileDeclaration(spec, id, typeArguments)` with a map from zero-based parameter positions to `QuotedPoint` values obtained by evaluating explicit `Quote` expressions. Supply those same values when invoking the resulting judgments. Use a concretely typed `.uv` wrapper if exposing a declaration to the point oracle or property runner; automatic property sampling does not invent type codes. `El` is unsupported where formation cannot establish the quoted shape, such as a standalone generic family without specialization.

`Intersect(A, B, ...)` checks membership in every constituent without modifying the point. In particular, intersecting an open product with a field-set restriction preserves its required field shapes and rejects an incorrect exact field set.

The bundled `Behavior.Machine`, `Behavior.ValidMachine`, and `Behavior.Project` are exercised together for concretely typed finite machines. This is not a general model-based testing runner and does not imply support for all behaviors or standard-library declarations.

## Execution limits

`Int` uses JavaScript `bigint`, `Bool` uses `boolean`, and `Unit` is the exported `unit` singleton. Exact point literals also describe their singleton domains. Captured restrictions are evaluated for membership, but normalized equality of captured descriptions is unsupported. Integer and execution budgets are bounded. Unsupported constructs, invalid formation, evaluation errors, and exhaustion are distinct diagnostics with source spans.

Dependent product fields, guarded recursion, semantic undefinedness, and finite-scope enumeration are not implemented. In particular, syntax and linkage of the bundled libraries are not guarantees that they can yet execute.
