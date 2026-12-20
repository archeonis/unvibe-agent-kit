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

`forall` and `exists` support ordered `in` binders over supplied finite lists and sets with a known common element shape. A later source may use an earlier binding. Typed binders and `Members(T)` enumerate the full finite carrier explicitly provided as `compileDeclaration(spec, id, typeArguments, { carrier: setPoint(...) })`. The caller defines the scope and is responsible for its completeness. A missing carrier is `incomplete`, never an empty set or false; it does not bound ordinary membership. Both quantifiers propagate hard evaluation diagnostics rather than masking them with a decisive earlier operand. `collect list` and `collect set` accept finite `in` generators, an optional `where`, and a point-producing `yield`. `collect map` also supports `key -> value` yields. Pattern generators over known sums filter by tag and bind the matching payload. Their source can be an individual variant or a finite collection of variants. Ordered traversals of sets use structural order: unit, null, Boolean, integer, string, record, list, set, map, variant, quote; records order fields by UTF-16 label and collections compare their child sequences lexicographically. Integers compare mathematically, not by their printed digits.

The host attests that its explicit carrier includes every required candidate, including the selected quote catalogs. `provenance` describes that choice, and `completeness: "incomplete"` makes an unfinished profile explicit. `enumerate`, `inhabits` and `scopedMember` return the scope identity, provenance and candidate count; `member` does not clip the point to the carrier. Unknown relevant membership blocks complete enumeration rather than silently dropping the candidate.

## Records and products

`record ... end record` constructs an exact point. Field order does not affect equality, and exact point membership rejects additional fields. `product ... end product` is an open domain: required fields must belong to their descriptors, and additional fields are allowed. Fields may contain supported records, collections or scalars. A projection `value.field` is formed only when the point's shape guarantees the named field. `keys(record)` returns the set of actual labels. Use `recordPoint({ ... })` to construct a record observation for the point oracle.

Dependent product fields are formed and checked in dependency order, including acyclic forward references. Dependent descriptors must have a known universe bound. A field that was not admitted is not passed to its dependants.

## Maps and tagged sums

`Map(K, V)` admits finite maps with structurally unique keys in `K` and values in `V`. `map ... end map` and `collect map` construct exact map points. Duplicate keys are invalid, including structurally equal record keys. `p in m` tests key membership; `keys(m)`, `entries(m)`, and `cardinality(m)` expose finite observations. Entries are records with `key` and `value` fields. `Map(K,k=>V)` admits values under the descriptor computed from each admitted key, with a known universe bound. List and map indexing yield semantic undefinedness on a missing entry.

`sum` describes a tagged domain; `Variant("Tag", payload)` constructs an exact tagged point. `TagIs` with a statically known label and `match` use a statically known label and payload shape. A missing match case is semantically undefined when selected. A bare `Tag(payload)` call requires a statically known expected sum, for example from a result annotation, a contextual nested field, a collection yield, or a family parameter. A name collision is invalid; `Variant` provides explicit disambiguation. Its label, and the label of `TagIs`, may be established by bounded evaluation of a closed pure expression. Formation cannot obtain a label by reading a caller-supplied argument or the verification carrier.

## Quoted types and intersections

`Quote(T)` constructs an exact type code and `El(q)` interprets it without choosing a member of its descriptor. `Uᵢ` admits quoted descriptors of level at most `i`. Levels are cumulative and account for nested point contents; restrictions retain their base descriptor's level. A symbolic descriptor keeps a proven level ceiling even when its shape varies across quote branches. An admitted point of an open product is not assumed to have that product’s level: extra fields contribute to the level of the evaluated point. Universe indices are canonical subscript integers. Quotations are ordinary point values, including inside records. Equality is implemented for quotes of structurally comparable descriptors. Comparable union and intersection operands normalize structurally. For supported dependent products, maps and restrictions, equality compares normalized lexical bodies and actual captured descriptors; binder spelling, field source order and spans do not participate. Quoted and unquoted guarded recursive graphs use a canonical rooted quotient of the finite constructor graph. Partition refinement merges states with equal constructor signatures and equivalent outgoing edges, independent of redundant states, declaration names, and host addresses. This is structural graph equivalence, not extensional domain equality. Linked declarations in closure bodies are normalized by their signature and transitive defining bodies, not by paths or names. Acyclic, unannotated nullary aliases and explicit recursive descriptors with an unused binder are transparent. Identity keys use schema `unvibe-structural-v3`: length-delimited constructor parts, lexical and recursive back-reference indices, canonical field/key order, and normalized linked bodies. The schema describes structural equality, not semantic equivalence or a public serialization format. A quoted point computes its key on demand; evaluating a quote for membership does not normalize it.

Calls specialize type parameters from statically known quote shapes. From TypeScript, pass `compileDeclaration(spec, id, typeArguments)` with a map from zero-based parameter positions to `QuotedPoint` values obtained by evaluating explicit `Quote` expressions. Supply those same values when invoking the resulting judgments. Use a concretely typed `.uv` wrapper if exposing a declaration to the point oracle or property runner; automatic property sampling does not invent type codes. Without specialization, `El` can remain symbolic under an admitted universe bound for membership and dependent parameter or result domains. Operations requiring a concrete structural shape still need specialization.

`Union(A, B, ...)` checks untagged membership even when the alternatives have distinct shapes. Operations that require a specific point shape cannot use an unconstrained union as if it were one of its alternatives. `Intersect(A, B, ...)` checks membership in every constituent without modifying the point. In particular, intersecting an open product with a field-set restriction preserves its required field shapes and rejects an incorrect exact field set.

The bundled `Behavior.Machine`, `Behavior.ValidMachine`, and `Behavior.Project` are exercised together for concretely typed finite machines. This is not a general model-based testing runner and does not imply support for all behaviors or standard-library declarations.

## Definedness, iteration and recursion

Missing indexes, unmatched variants, and negative `repeat` counts yield semantic `undefined`. Out-of-range UTF-16 code units fail admission. `defined` observes descriptor availability; `DefinedTruth` observes whether truth membership is defined. Truth connectives support strong Kleene observations, without turning hard errors or incomplete scopes into false.

`fold` traverses ordered list, set or map points; map items are `{ key, value }` records. `repeat` binds indices from zero. The accumulator body must preserve one admitted shape. A finite widening step combines the seed shape with the body shape, then checks the body again against that shape. This handles empty collection slots and accumulators with multiple tags. `codeUnits` and `fromCodeUnits` convert between strings and exact UTF-16 units.

Explicit `recursive` descriptors and named groups of unparameterized declarations support positive structural guard positions. A named cyclic reference must occur directly under a guard (with unions, intersections and grouping transparent), and each cyclic edge must introduce structural descent. Direct and mutual recursive computations returning points, truth, or other descriptors must share one fixed parameter position as their structural measure. Provenance follows lexical aliases, projections, match payloads, and finite collection elements and map-entry constituents. Calls can forward the measured point unchanged only when every cycle contains a strict descent. Unannotated recursive results are formed by refining provisional result shapes to a checked fixed point within the work budget. If a recursive call changes the shape of a quoted argument, formation retries the target without quote specialization. Uses requiring guarantees that are absent from the resulting generic signature are rejected.

## Execution limits

`Int` uses JavaScript `bigint`, `Bool` uses `boolean`, and `Unit` is the exported `unit` singleton. Exact point literals also describe their singleton domains. Integer and execution budgets are bounded. Structural membership and descriptors captured from another compiled declaration share the active judgment’s work and depth budget. Unsupported constructs, invalid formation, semantic undefinedness, incomplete scopes, evaluation errors, and exhaustion are distinct diagnostics.

Syntax and linkage of the bundled libraries do not guarantee that all their declarations can execute. No automatic carrier construction or exhaustive test-coverage claim is provided.
