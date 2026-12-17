# Unvibe Language Reference

**Reference edition:** 6.25 — 16 December 2026
**Syntax:** [`Unvibe.g4`](Unvibe.g4), ANTLR 4 combined grammar, start rule `program`.

This standalone reference consolidates the language rules of Unvibe System Specification v6.24, including the retained v4 mathematical semantics and the approved amendments C01–C06 and A01–A10. It specifies the language, not the implementation architecture, build plan, plugin interface or host API. Edition 6.25 adds explicit constraint attachment and module wildcard imports/requirements to the active grammar; it specifies syntax, while the prose specifies additional lexical, static and semantic admission rules. Examples are either complete module files or explicitly marked fragments. No claim is made that a parser or verifier has been implemented or that all semantic rules have been mechanically verified.

Normative terms MUST, MUST NOT and MAY designate requirements and permissions. If a residual discrepancy cannot be resolved from the approved rules, it is identified in the final section rather than silently resolved. The original, superseded grammars are not part of this package.


## 1. Purpose and semantic boundary

The language specifies allowed values, computational relations, stateful behavior and interactions. Refinement preserves requirements while permitting reduction of nondeterminism, until a constructive realization exists. The language does not prescribe algorithms or execution schedules. Formal analysis uses complete finite interpretations; a verifier may use equivalent sound decision procedures. Empirical observations are not formal proofs. Every admitted formal query has a finite decision procedure; practical exhaustion yields incomplete. An invalid expression is a diagnostic, not a counterexample to its enclosing claim.

Textual Unvibe is the authoring language. There is no authored transition, precondition, postcondition, execution sequence, proof declaration, universal top type, law, realization binding or role exposure shorthand. Carrier, scope and proof queries are supplied externally, not declared in the language. All semantic declarations belong to a module. The ordinary explicit refinement calculus remains available.

Terms produce values; predicates express propositions; types denote sets of values. The reference semantics of every admitted construct, including behavioral predicates, is independent of the verification method. No verifier extension may change language meaning.

## 2. Lexical syntax and references

Declarations have explicit `end <keyword>` delimiters; indentation is conventional. Whitespace including line breaks is insignificant. `#` begins a line comment outside strings. Identifiers are ASCII letters/underscore followed by letters/digits/underscore; keywords are reserved. Quoted names use JSON strings. Names and protocol labels are metadata. Numeric tokens are decimal unsigned integers with separate unary minus. Longest punctuation wins. Precedence: projection, unary minus, multiplication, addition/subtraction, comparison, not, and, or, implies (right associative). No chained comparisons or implicit coercion. Resolve term/predicate parentheses by syntactic context.

The active grammar also admits non-nesting `(* ... *)` comments, file-level `import STRING` or `import Module.*` and declaration metadata `description STRING`. Comments and descriptions have no semantic effect. Preserve recognized raw comments, including delimiters, duplicates and unattached/trailing comments, in source order; spans are UTF-16 half-open offsets. A line comment excludes the line ending. Quoted strings do not start comments. Reject unclosed strings/comments and invalid JSON string escapes. The G4 string token recognizes a lexical superset; JSON string decoding/validation is required. Decode exact UTF-16 units, with no Unicode normalization. `self`, `null` and `from` are explicit tokens. Integers are exact decimal integers, not floating-point numbers; reject leading-zero integer spellings where not admitted by the grammar. The entire input must match the start rule without recovery errors.

Qualified declaration references are ordered sequences of decoded, case-sensitive name segments, not dot-joined strings. Quoting is lexical, not semantic: `Account` and `"Account"` designate the same name; `M.T` and `"M.T"` are distinct paths. Reserved words are not ordinary unquoted `name` segments; preserve the active grammar's explicit projection-root and projection-field keyword alternatives (such as `context.state`) and specialized `requires` syntax. Unquoted `.pick(names)` is a type-expression postfix, not a reference segment; `M.T.pick(A)` selects variants and `M."pick"` is an ordinary reference. Preserve selected variant tags and payload types. `Reference`, `Projection` and `VariantSelection` are distinct syntax/semantic constructions; syntactic context determines the parse form, linking resolves declaration references, and evaluation resolves value projections. No symbol-table-dependent parsing. Reject unresolved references at linking, wrong declaration kinds and statically known non-sum/unknown/duplicate variant selections at static validation. Section 5 governs dependent/parameterized sum shape resolution; section 3 governs ownership and visibility.

Keep term, predicate and type-expression algebras distinct. Parentheses group within their syntactic category and do not coerce between categories. The active G4 determines precedence: term atoms/projections and grouping, unary minus (right recursive), multiplication, addition/subtraction (left associative), comparison/membership and other predicate atoms, `not`, `and`, `or`, then right-associative `implies`. Comparison chains are not admitted. Predicate-call, type-application, projection and required-relation forms have distinct canonical nodes; resolve syntactic alternatives without symbol-table-dependent parsing. Boolean literals may occur in either grammar category where admitted; context determines the node. Preserve the active grammar, including nonempty requires-call binding lists and JSON string syntax.

The grammar requires at least two members in `intersect`; the historical one-member form is not admitted by this reference grammar. Semantic interpretation of admitted intersections is ordinary set intersection.

## 3. Modules, imports and symbol visibility

Every semantic declaration belongs to exactly one explicit, non-nested module block. No implicit global module, module fragments, ownership manifest or top-level semantic declarations. A file may contain multiple modules; module names are unique in the linked source set. File-level imports combine sources only, with each resolved source identity loaded once; they create neither a namespace nor a contract dependency. Resolve only explicitly supplied roots and their permitted import closure. Duplicate module/declaration identities and unresolved or ambiguous references are invalid. Package and file identities remain separate from semantic module identity.

`requires` lists qualified external public symbols (`Module.Symbol`) or wildcard selectors (`Module.*`); `provides` lists unqualified owned symbols only. Both denote unordered sets of references, not declarations, assignments, aliases or values. Omit either block when empty; at most one of each per module. No implicit import into local scope, aliasing or re-export of foreign symbols. Local declaration references resolve within the owning module; lexical value binders retain their existing rules. External declaration references must use the exact qualified name and be present in the expanded `requires` set, and the target must be listed in its owner's `provides`. No transitive visibility. All other owned declarations are private. Public semantic closure must not leak private declarations; all locally referenced public dependencies must themselves be provided and external dependencies must be required and public. Module dependency edges derive from required symbols and form a DAG. Symbol-level semantic dependencies, not unrelated provider exports, determine local proof reuse. Decoded segment identity applies; no nested module namespace.

A module is a specification/proof boundary, not a runtime unit. An import merges an explicitly permitted source set and its resolved import closure. There are two file-level forms:

- `import "path/to/source.unvibe"` resolves a source identity relative to the importing source identity, not process working directory.
- `import Module.*` resolves the decoded module name through an explicit host-supplied module-to-source mapping, or the already loaded uniquely identified module, and loads the source containing that module and its permitted import closure. It makes that module's public symbols available for **explicit requirement resolution**, not automatically visible inside consuming modules. The importing source need not know the provider's physical filename. The resolved module MUST actually be declared in the resolved source. Missing, ambiguous or mismatched mappings are invalid; do not scan ambient files or infer a mapping from a module name.

Repeated imports of the same resolved source do not duplicate declarations. Both import forms load the source unit as a whole; private declarations are linked for the provider's own semantics but are not exposed as public symbols. Other modules in that source remain subject to normal visibility rules. An import alone creates no requirement. A wildcard requirement makes the constraint symbols in the expanded set available for reference but does not activate their satisfaction obligations. A source may be imported by path and by module name; deduplicate by resolved source identity. Unresolved imports and ambiguous identities are invalid.

**Wildcard requirements.** After the explicitly permitted import closure is loaded and module ownership and `provides` lists are validated, expand each `requires Module.*` to exactly the set of resolved SymbolIds of that module's provided declarations, of every declaration kind. Wildcards are not recursive and do not include the provider's own requirements or private symbols. The qualifier is the module name (one decoded name segment, optionally quoted), not an arbitrary type, package, path prefix or value. Only a terminal unquoted `*` is a wildcard; `Module."*"` is a literal symbol reference. Both explicit and wildcard requirements require a known external module; self-requirements are invalid. An existing module with no provided symbols expands to the empty set. Duplicate authored selectors are invalid, but overlap between distinct selectors (e.g. `Module.* Module.Symbol`) is an idempotent union. The expanded set undergoes the ordinary visibility, contract closure and dependency-DAG checks. No change to operation-context `requires` bindings, which do not admit wildcards. `provides` cannot contain wildcards.

Resolve wildcards against the fixed linked source snapshot, never at proof or runtime. Added/removed provider exports change a consumer's expanded requirement set, and therefore its module identity and relevant current acceptance prerequisites. Local conditional proof reuse still depends on the actual semantic premises used, not unrelated exports; recompute admission and acceptance. A wildcard requirement and an equivalent explicit list have the same canonical semantics within the same linked model; preserve original selectors as source metadata. The `requires`/`provides` lists are distinct from the operation-context `requires` binding table. No implicit global module.

```unvibe
module Primitives
    type Money int where self >= 0 end type
    provides Money end provides
end module
module Accounting
    requires Primitives.* end requires
    type Account
        product balance: Primitives.Money end product
    end type
    provides Account end provides
end module
```

If these modules are defined in separate files, the consumer may start with `import Primitives.*` instead of a source-path import. The module-level `requires Primitives.*` is still necessary when the consumer needs the provider's full public surface. An exact requirement such as `requires Primitives.Money end requires` remains valid.

An external module uses the same ownership and symbol rules plus an opaque `adapter: STRING` binding. Its provided contracts are formal assumptions, not automatically verified implementations.

Consumers reason over imported public contracts, not dependency private realization DAGs. A proof is of the local claim under its explicit contract assumptions and effective scope. Include all relevant admitted assumptions, avoid vacuous guarantees from impossible required contracts, and preserve the original operation and behavioral refinement coverage rules. An internal proof need not wait for the provider's private proof, but final acceptance requires all applicable local obligations and current accepted dependency evidence. Open, invalid, refuted or incomplete dependencies cannot be accepted by default. Keep local truth and overall acceptance separately reportable; do not convert an open prerequisite into a refutation of an independently proved implication. Dependency cycles are invalid.

External module contracts are formal assumptions. Their adapter ID is an opaque host binding key, not an executable term. Record explicit host acceptance policy and any applicable implementation/conformance evidence separately; an accepted external assumption is never an unconditional proof of concrete implementation. Sampled or empirical evidence cannot discharge a formal proof requirement. Missing required evidence remains open/incomplete. No automatic external trust or implicit adapter execution.

Realization coverage is derived from explicit verified refinement chains rooted at the provided contract and owned by the realizing module, or the contract’s own verified constructiveness where applicable. Multiple chains may coexist; no name-based inference, automatic refinement synthesis or materialization selection. External modules do not require a constructive realization. Public semantic closure and module-local proof rules do not imply that every provided symbol is a value-producing operation; construction applicability depends on the symbol kind.

## 4. Finite carrier, scopes and admission

A host supplies one common finite carrier U: inclusive integer interval, UTF-16 alphabet and maximum string length, product field policy and maximum fields, maximum list length and set/map/record sizes, and maximum structural depth. No implicit defaults. It may restrict uniquely named leading universal binders of explicit predicate queries by intersecting their domains with a stated type. Restrictions MUST NOT narrow existential witnesses, nested quantifiers, graph exploration, model membership or intrinsic validity/refinement obligations. Unmatched or ambiguous restrictions are errors. Evidence identifies effective domains.

**Carrier construction.** U0 consists of unit, null, both booleans, every integer in the inclusive interval and every UTF-16 string over the alphabet of length 0..L. Include all declared sum tags as metadata string atoms, even if outside the alphabet; they do not enlarge the ordinary `string` type. At depth d+1, include U_d plus all tagged structural values built from U_d: products with any subset of allowed field names up to max fields, dense lists, structural sets, partial maps, string-keyed records within their size bounds. A tagged sum value is a product with reserved tag field holding a declared tag atom; tag counts toward max fields. Ordinary string values equal in code units to tag atoms compare equal; ordinary string membership still checks the alphabet. Empty structures have depth one. Product fields may hold any U_d value (not merely types associated with their names). Record keys range over ordinary scoped strings, map keys over U_d. Deduplicate structurally. `declared` collects every field name and tag from the fully resolved visible specification including transitive contracts and instantiated finite syntax; freeze the set in carrier evidence. Explicit field lists must include every required product field and tag field used in the model; otherwise reject carrier admission. The reserved tag field is included automatically. All maxima are finite nonnegative integers. Bounds and alphabet must be valid; no implicit defaults. U=U_D. The carrier is a mathematical set; materialization is not required.

The normative formal interpretation is [[T]](U,e), without the `any` constructor. U is not a production restriction. A type's intended contract and its scoped interpretation are distinct; a general unbounded denotation or decision procedure is not a release obligation. Typed quantifiers may depend on U, so do not equate scoped interpretation in general with intersection of a scope-independent denotation and U. Never/unit and open product semantics remain intact. U still includes all values prescribed by its construction, including extra open fields, independently of whether a top-type constructor exists.

Exact intermediate terms may exceed U. Scoped membership, quantified values, witnesses, states and result tuples remain within U. Missing witnesses at a finite boundary give scoped refutation after C02 admission; include a carrier-boundary diagnostic when the cause is established. Do not silently enlarge U, or claim unbounded failure. Example: Increment over integers -10..10 is not total in that closed finite model; 10+1=11 is nevertheless a defined exact term.

Language supplies two distinct membership/evaluation judgments: scoped membership in U and exact concrete membership against the declared type on a supplied value/bindings when decidable independently of U. Concrete validation uses the same canonical value kinds, open fields, tags, dependent types, exact terms, predicates and definedness; it may quantify over actual finite collection entries. Typed quantification requiring a carrier is not silently treated as an unbounded theorem: an explicitly adequate finite profile yields scoped judgments only, otherwise return incomplete. The exact concrete profile remains limited to closed observed valuations without scoped quantification, including in transitive type/predicate dependencies. Preserve static checks and relevant definedness requirements. No host coercion or top type.

For actual SUT results and observations, out-of-carrier values alone are not contract violations. Evaluate the actual contract in an applicable concrete or explicitly scoped profile; a valid real violation is distinct from failure to establish membership. If the oracle cannot resolve actual correctness, report incomplete. A transition outside the finite reference graph cannot satisfy that graph's coverage target, even if the concrete contract is met.

Distinguish scope-independent formation (syntax, linking, type/sort/kind checks and static dependency rules) from scope-dependent admission (valid carrier and effective scope, definedness on relevant valuations). Both rule sets belong to language semantics; verification coordinates the second during execution. Apply retained Strong Kleene semantics without operand-order dependence. Complete relevant definedness checks before a verified or refuted formal conclusion; an unrelated undefined valuation cannot be masked by a counterexample. Undefined relevant valuation or invalid carrier yields invalid diagnostics; exhausted admission yields incomplete; execution faults are separate. Non-vacuity, operation totality, invariant preservation and refinement are verification claims, not admission. C02 does not change mathematical carrier semantics; apply approved C03 below.

## 5. Type algebra and dependencies

Let [[T]](U,e) be the subset of U denoted by T under lexical environment e. Formation requires well-sorted, finite type expressions and bound parameters. The reference enumerator can simply iterate U and test membership; specialized generators must be extensionally equivalent.

| Constructor | Membership / enumeration |
|---|---|
| never, unit, bool | empty, unit singleton, Boolean pair |
| int, string | ordinary scalar domains in U |
| literal | equal scalar in U |
| product | product value containing every required field with matching membership; extra fields allowed |
| sum | product value with declared tag and matching payload after removing tag |
| intersect | set intersection of all members (at least two in the active syntax) |
| relation | base membership and true predicate under self=value |
| list | dense ordered sequence with each element in T and length within semantic bounds |
| set | structurally distinct elements in T and size within semantic bounds |
| map | structurally unique keys in K, values in V; partial function with bounded size |
| record | distinct string keys in K and values in V, represented separately from product |
| ref | named recursive type tested on a structurally smaller value |
| apply | evaluate actual parameters, bind them, interpret body |

All rows intersect U. Declared collection minima default zero and maxima infinity in the unbounded contract; U supplies finite analysis maxima. Contradictory declared intervals are errors, empty effective intervals are legal empty types. Sum payloads must be product-shaped or unit; unit payload has no required fields other than the tag (extra fields permitted as open extension). No payload declares the reserved tag field. Scalar payloads are explicitly wrapped. `result[A,E]` is `Ok: product value:A ...`, `Err: product error:E ...`. `pick` must name existing distinct tags. A product does not imply absence of other fields. An intersection of products may merge requirements for optimization, but its normative meaning is set intersection. Open fields participate in structural equality and all observations that inspect the complete value.

The following declarations are fragments of a single module:

```unvibe
type Identifiable
    product id: int end product
end type
type Named
    product name: string end product
end type
type User
    intersect Identifiable, Named end intersect
end type
type BoundedInteger(lo: int, hi: int)
    int where self >= lo and self <= hi
end type
type Reservation
    product
        start: int
        finish: relation int where self > start end relation
    end product
end type
```

Dependent product fields may refer to other declared fields by identifier; the dependency graph must be acyclic, and field bindings shadow outer names only if explicitly disambiguated (shadowing is rejected). The evaluator binds them in topological order; independent ordering is canonical by field name. Parameters similarly depend on earlier parameters. Actual parameter expressions are finite terms and must satisfy parameter types. Cyclic value constraints use relation over the whole product instead. For recursive type declarations every cycle must pass an explicit `ref` beneath a product field or collection element/key/value, so recursive membership consumes proper structural subvalues. Sum payload removal alone is not a recursion guard. Predicate-domain, parameter-instantiation and required-operation dependency cycles are rejected. Recursive parameterized declarations are excluded; this is a conservative admission decision. No arbitrary recursive predicate calls. Depth in U bounds recursive values; no separate ref-expansion bound that could change the meaning of equivalent aliases.

Non-vacuity is a separate proof obligation for named required inhabited types, not a formation rule for `never` or empty alternatives. Enumerate first witness or exhaust. Dependent domains may be empty for particular parameter values; this is a legitimate restriction.

### Variant selection

Resolve the finite variant table of every sum statically, including through named type references and parameterized applications. Value parameters may constrain payload membership but must not add, remove or rename variants. Reject selections whose sum shape cannot be established statically, non-sum bases, unknown tags and duplicate selected tags during static validation. Preserve the base's parameter bindings, tag identity and payload types; selection denotes the subset of the base interpretation with the selected tags, not an untagged product. A selected variant may have an empty denotation; this is not a selection error. Preserve applicable base constraints and C02 definedness/admission obligations; do not evaluate dependent arguments merely to discover tag names. The tagged-value rules below govern payload and tag representation.

### Tagged values

Sum values are ordinary open product values with a reserved `tag` field containing the decoded variant name as an exact string. Payloads must be product-shaped or unit; scalar payloads require explicit product wrapping. Unit payloads require no fields beyond tag and permit extra fields; standalone unit semantics is unchanged. Payloads must not declare tag, including through resolved type dependencies. All extra fields participate in structural equality. Include declared tag atoms in U independently of the ordinary string alphabet and length bounds, without enlarging ordinary scoped string membership; equal UTF-16 strings compare equal. Tag counts toward product field and depth bounds under retained §3. Preserve exact concrete membership (section 4) and variant selection.

### Static sort analysis

Language owns a scope-independent, conservative structural sort analysis, separate from semantic type membership and definedness. Sort information is internal, not new authored syntax. Distinguish mathematical integer, UTF-16 string, boolean, unit, null (the existing null literal), open product, list, set, map, record and bottom; retain collection element/key/value shapes, declared product fields, and tagged variant alternatives. Sum and result use A05's tagged product representation, not a new value kind. No universal authored `any`, implicit coercions or host-language type semantics. Resolve named applications, literal kinds, relation bases, selections and guarded recursive references without unbounded expansion. Keep dependent parameter/field bindings and their formation checks; value-dependent predicates restrict membership, not the underlying structural category. Exact concrete named-predicate arguments follow C04b.4; quantified type domains remain scoped under C03.

Intersection denotes set intersection even if operands are structurally disjoint; such an intersection has bottom sort and is a valid empty type, not a formation error. Merge compatible structural requirements conservatively, retaining constraints and alternatives; an incompatible required field can make a product intersection empty, whereas disjoint element sorts alone need not make a collection empty. Do not infer semantic nonemptiness or subtype inclusion from sort compatibility. Bottom is not an unknown or universal value sort. No proof of nonemptiness, refinement or totality is required for static validation.

Apply the operand rules: integer arithmetic and ordering, structural equality/inequality across representation kinds, string length/concat/starts_with/matches, collection size, list/set membership/distinct/map/filter/collection quantification, and the explicit operand/result contracts for transitive_closure and behavior_graph. Preserve separate term and predicate categories under A07. Reject unbound names, illegal kinds, unknown fields, wrong projection base/index kind, incompatible operand sorts and statically incompatible argument or relation binding sorts even under false guards. A projection of a field declared in at least one possible sum variant is admissible; retain the possible field sorts, and require the enclosing operator to be structurally applicable to those sorts. Missing fields on actual variants and out-of-range list indices are partial evaluations, not automatically static errors. Open product extension fields are not directly projectable unless declared. Match binders retain their narrowed shape; no general theorem-driven flow narrowing is required. Preserve historical parameter order, acyclic field dependencies and guarded structural recursion rules. Check actual dependent membership and partial evaluation during the relevant C02 admission/evaluation; a complete defined false claim is distinct from undefinedness and resource-incomplete evaluation.

## 6. Terms, predicates and definedness

Term AST: Const(encoded value), Var(binder), Project(root,path), Arith(add/sub/mul/neg, operands), Size, Length, Concat, Map(binder,collection,body), Filter(binder,collection,predicate), TransitiveClosure, BehaviorGraph. Predicate AST: Bool, Eq/Neq/Gt/Gte/Lt/Lte, And/Or/Not/Implies, In, Distinct, StartsWith, Matches, IsVariant, Belongs, Forall/Exists (typed or collection domain), Match, PredicateCall, RequiresBinding, Reachable, DeadlockFree, Progress, Terminates. `empty` and `nonempty` lower to size comparisons. Encoded values are data, never AST execution. Projection paths use field names or fixed zero-based list indexes. No map lookup, arbitrary host callbacks or unbound variables.

Arithmetic uses mathematical integers. Equality is structural across entire values, with representation kinds distinguished. Ordering is integer-only. `size` counts stored collection entries; `length` counts UTF-16 units. `concat` concatenates strings exactly. `in` and `distinct` operate on list/set entries. Collection quantification ranges over actual entries; collection map preserves list order or deduplicates set results. Regex uses a closed regular grammar: literal UTF-16 units, escaped metacharacters, character classes/ranges, grouping, alternation, `?`, `*`, `+`, and start/end anchors; no backreferences, lookaround or flags. Search semantics, not implicit full match; evaluate using finite automaton. Reject invalid syntax.

Quantifiers over types range over [[T]](U,e); empty forall true, empty exists false. Lexical variables are values, not mutable cells. Scoped membership tests use the shared carrier; exact concrete evaluation follows section 4. Required relation and graph predicates are defined in later sections.

**Definedness rule (order independent).** The reference admission evaluator uses three internal values T/F/undefined. Undefined term projections or ill-defined dependent instantiation yield undefined. Static sort errors are rejected regardless of guarding. Negation preserves undefined; conjunction is false if any operand is false, true if all true, otherwise undefined; disjunction dual; implication = not p or q. Quantifiers use finite conjunction/disjunction. This strong Kleene lifting is an internal admission mechanism, not a third truth value in admitted claims. Require the complete formula to be defined for every valuation in its evaluation domain; do not require guarded subterms to be independently total. Terms in type parameter formation, abstraction functions and construction outputs must be defined when actually needed. Undefinedness diagnostics include witness and offending path. Admission is finite and may be incomplete on resource exhaustion. No textual evaluation order changes semantics.

```text
self is Active implies self.balance >= 0
size(self.items) > 0 and self.items[0].quantity > 0
```

The second expression is false for an empty list, not undefined. Static projection admission allows a field appearing in some variants (or an explicitly declared field of an open product); unrelated names are errors. A match case selects a tagged subset and introduces a narrowed value binder; each applicable case contributes its predicate, optional `to` also requires next membership and is legal only in an operation equation. Overlapping cases are conjoined; missing fallback is true for unmatched values. This is a predicate, not an ordered switch. Proof-only intermediate representations are not authored language constructs.

### Named predicates

A declaration `predicate P(x: T, y: U) Body end predicate` denotes a symbolic predicate parameterized by typed values. Parameters follow existing lexical binding and earlier-parameter dependency rules; zero-argument `predicate P() ... end predicate` is allowed. A call `P(a,b)` (including a resolved qualified name) is a predicate atom, never a term. Evaluate actual terms in the caller, check exact actual parameter contracts in order under C04b.4 and the applicable C03 context, bind to the definition's lexical parameter IDs, and evaluate the body in its defining environment with the same semantic context. No implicit caller capture, effects, coercion or independent carrier. A wrong-kind reference, arity mismatch or static sort error is invalid even in guarded branches. An undefined actual term or failed dependent membership gives undefined for the call, not false; computational incompleteness propagates distinctly. Enclosing formula definedness uses C02 and order-independent Strong Kleene semantics. A validity claim on a named predicate checks definedness on admitted parameter valuations, not universal truth, satisfiability or operation totality. No prerequisite that a predicate be proved true before use. Reject direct/indirect recursive predicate calls, including cycles via parameter types, type refinements and behavior-model formation. Existing explicitly admitted structural type recursion remains unchanged. Named predicates may be imported and exported as symbolic module declarations under the approved visibility rules; referenced bodies and public dependencies are included in semantic identity. No runtime host code or extra verifier semantics. Syntax AST records declaration and call; canonical AST records resolved declaration and lexical binders, ordered typed parameters/actual terms and body.

### Positive transitive closure

`transitive_closure(R)` is a core term; it denotes R+ (paths of length at least one), not R*. Its operand is a finite set of products exposing `source` and `target` fields of a compatible common endpoint type/sort. Project these fields only; extra open-product fields have no effect. The result consists of exactly two-field products `source`, `target`, structurally deduplicated. Empty input yields an empty set; self-pairs occur iff a nonempty cycle reaches that endpoint again. The closure introduces no new endpoint values. Use ordinary value representation, not a new value kind or unchecked host-provided graph fact. The canonical term has one operand and distinct closure identity.

Evaluate from actual finite entries under shared Language semantics (C04); no enumeration of all U and no arbitrary path cutoff. Compute the least transitive superset of the projected relation, e.g. by finite fixed point or complete searches from its endpoints. Canonical encoding is deterministic; truth is independent of traversal order. Closure is an exact intermediate collection term under C03, so its derived pairs or set may exceed U without expanding U. Collection quantification ranges over actual entries; scoped typed membership and witnesses remain bounded. Exact concrete evaluation of a closed finite operand is allowed. Wrong sorts are static errors; undefined operand/projection gives undefined, never silently dropped; computational interruption yields incomplete, never truncated success. Apply C02 complete relevant definedness and Strong Kleene rules. The graph stdlib may use ordinary named predicates over this term.

### Filter and exact parameter binding

`filter x in C where P end filter` evaluates C to a finite list or set, then evaluates P for every actual element with x bound lexically only in P. Retain precisely the entries for which P is true. Preserve list order and multiplicity, set structural uniqueness and the element sort; return the same collection kind. Empty input returns empty. Reject non-list/set sorts and binding errors statically; no map/record overload. Undefined C or any final undefined P makes the term undefined; interruption yields incomplete, never truncated success. No short-circuit that conceals undefinedness, no enumeration of U merely to filter actual values. Canonical AST contains collection operand, lexical binder ID and predicate body; alpha-renaming does not change semantics.

A named predicate's evaluated arguments need not belong to U merely to be passed as exact terms. Validate the actual values against their parameter contracts (including dependent parameters and structural member values) without treating carrier limits as production constraints. Use the same explicit semantic context for refinement predicates; typed quantifiers remain over their declared scoped domains, actual collection binders range over actual entries. This does not relax scoped type membership, operation relation tuples, modeled states or witness enumeration. No implicit U growth. If a necessary judgment is not available in the given profile, propagate incomplete/undefined/invalid as appropriate; do not fabricate truth. C02 admission includes actual call definedness even where its arguments exceed U; a separately scoped validity claim is not sufficient.

### Regular expressions

`matches(term, STRING)` requires a string-sorted operand and a statically decoded pattern literal. Decode the Unvibe JSON string first, then parse the regex over exact UTF-16 code units. The regex fragment consists of literals, escaped metacharacters, concatenation, grouping, alternation (`|`), postfix `?`, `*`, `+`, positive/negative character classes and inclusive code-unit ranges, and absolute start/end assertions (`^`, `$`). Search succeeds if some contiguous substring (including empty) matches, subject to assertions. Anchors refer only to absolute input boundaries, with no special treatment of line endings. Case-sensitive; no normalization. Negated classes complement over all 65,536 UTF-16 code units, independently of U. The carrier limits enumerated input strings, never pattern meaning or exact concrete evaluation.

For deterministic edge cases, use alternation below concatenation below postfix repetition; grouping overrides precedence. Empty pattern, empty groups and empty alternatives denote epsilon. A postfix quantifier applies to one consuming atom or group; reject repeated postfix operators and directly quantified anchors. In classes, initial unescaped `^` negates; `-` between two class literal units denotes an inclusive range, otherwise use escaped `-` for a literal hyphen. Reject empty classes (including negated empty classes), descending/malformed ranges and unclosed classes. Other regex metacharacters are literal inside classes unless they serve class syntax; escape reserved metacharacters with backslash (including backslash itself). Outside classes, unescaped `.` and `{`/`}` are unsupported, not wildcards or repetition; escape them for literal use. Unknown escapes (including shorthand classes and numeric backreferences), lookaround, special groups, flags and bounded repetitions are rejected. Literal newline, NUL and surrogate code units may be represented through the outer JSON string escape layer. No regex-specific Unicode escape or shorthand is required. These edge-case conventions fix the closed fragment, not a host regex dialect.

Language validates regex syntax during scope-independent static validation, even in unreachable/guarded predicates. Use a finite-automaton reference evaluator with boundary assertions (or equivalent boundary-aware construction); no delegation to host regex defaults. Undefined operand follows C02 Strong Kleene semantics; resource interruption is incomplete, not false or undefined. Invalid patterns are static diagnostics. Logical verifier may use equivalent automata-based inclusion/intersection or other sound optimizations, but none is mandatory. The active G4 defines the outer string literal; canonical pattern content preserves decoded units, without requiring regex language equivalence normalization.

## 7. Operations and required relations

Example fragment within a module (with `BoundedInteger` in scope):

```unvibe
type Money
    int where self >= 0
end type
type Account
    product balance: Money end product
end type
operation Withdraw
    context
        state: Account
    end context
    input: BoundedInteger(1, context.state.balance)
    next: Account
    equation
        next.balance = context.state.balance - input
    end equation
end operation
```

Operation denotes a relation R(c,i,n,o) over declared dependent components. Context state is abstract state; other fields are read-only environment data (tenant ID, credentials, policy); requires is a named table of available operation contracts, not actual selected outcomes. Context and input are argument values; next/output are result values. Omitted components denote unit, omitted equation true. Omitted or explicit unit next means preserving read (effective state remains c.state); no implicit frame for non-unit next. Operation context fields follow the dependent product rules; input may depend on context, next on context/input, output on context/input/next. Context cannot depend on result. The operation's top-level tuple has exactly these four slots; open product semantics applies to user value types. This fixed semantic record is not an open user Product. Required operation aliases are metadata, excluded from data equality and carrier enumeration.

Let D be the dependent context/input product and O(c,i) the dependent next/output product. R is the set of tuples in these domains satisfying the equation. For all admitted arguments require some result; do not require unique result. Empty argument fibers mean operation unavailable there. Overall empty D is separately reported as non-vacuity failure when a realized operation is required. Results truncated by U can cause scoped totality failure; never silently enlarge U or call it an unbounded defect. No separate domain or precondition/postcondition syntax. A rejected request that must produce a result is modeled by an explicit result variant.

**Required computations.** An alias names a relation available through context.requires. Each syntactic requires predicate occurrence denotes existence of a tuple of that relation satisfying equality bindings on the supplied slots; unbound slots range over their domains. Nested field bindings constrain paths, not assign values. Repeated occurrences are distinct witnesses unless related by lexical variables. This occurrence-based decision supersedes v3.1's shared-witness-per-alias proposal; it allows repeated use of the same operation. State/context/next bindings are allowed, extending the original input/output-only API; no hidden state effects or sequencing. For example:

Example fragment within a module:

```unvibe
operation Double
    input: int
    output: int
    equation output = input * 2 end equation
end operation
operation Combined
    context
        requires
            f: Double
            g: Double
        end requires
    end context
    input: int
    output: int
    equation
        exists a: int
            exists b: int
                context.requires.f(input: input, output: a)
                and context.requires.g(input: a, output: b)
                and output = b + 1
            end exists
        end exists
    end equation
end operation
```

The equation describes relational joins. A data dependency from f's result to g's argument yields an execution dependency; independent calls may run in parallel if they share no conflicting state/resources. Negated/disjunctive relation occurrences remain logic, not scheduled calls. A required relation's allowed outcomes are not assumed to be controllable by its consumer. To recognize a constructive implementation using a required operation, verify that every allowed returned outcome of the chosen invocation is safe for the remainder of the construction (or bind a verified stronger contract). Existential satisfiability alone is insufficient. Relations can be composed by shared state values without adding imperative syntax.

### Binding formation and evaluation

An operation-context required alias denotes a resolved relation over the fixed context/input/next/output tuple (section 7), not a function value. Each required-relation predicate occurrence existentially quantifies an independent admitted tuple of that relation, subject to equality constraints between the explicitly bound slot/field paths and the evaluated terms. Unbound slots and fields are existential; nested brace bindings are path constraints, not product construction or assignment. No implicit state effects, sequencing, shared witness per alias, or imperative calls. An empty nested binding imposes no field equality; its slot and structural applicability remain statically checked. Reject unknown aliases, unknown or invalid paths, duplicate/overlapping bindings of the same path or ancestor and descendant, and statically incompatible sorts; retain applicable dependent membership/definedness checks at scoped admission. Evaluate bindings under the caller's lexical environment. For admitted defined calls, absence of a witness is false; undefined binding evaluation follows the existing definedness semantics, not an ordinary false result. Budget exhaustion/cancellation remains incomplete, not false or undefined. Construction Plan recognition may derive executable calls only under C05, without changing the relation's semantics. Module-level requires/provides remain symbol sets under A02.

## 8. Typestate and behavioral predicates

Example fragment within a module (with `Account` in scope):

```text
type AccountState
    sum Open: Account Closed: unit end sum
end type
operation CloseAccount
    context state: AccountState.pick(Open) end context
    next: AccountState.pick(Closed)
end operation
typestate Accounts
    states: AccountState
    initial: AccountState.pick(Open)
    terminal: AccountState.pick(Closed)
    operations close: CloseAccount end operations
end typestate
```

AST contains states, initial, optional terminal (default never), operation aliases and optional invariant over the machine specification record (original semantics). No transition declaration. For each admitted operation tuple derive edge (s, alias, input, output, s') with s=c.state and s'=effective next. Environmental values and required witnesses are quantified existentially for edge existence; universal safety over all reachable edges therefore covers every possible environment value. No persistence of environment data across steps unless modeled as state. Initial must be nonempty and included in states; terminal subset of states. Verify operation totality and state closure on all operation tuples before reachability pruning. A typestate invariant over the record is evaluated on the fixed record in the finite interpretation; state predicates belong in state types or reachable-state checks. For graph checks terminal means permitted termination, not a forced stop; for `terminates` stop at first terminal visit. `deadlock_free` rejects reachable nonterminal states without successors; `progress` rejects nonterminal deadlocks and infinite silent-only paths before termination when actions are designated silent (otherwise typestate operations observable). `terminates` rejects any reachable cycle outside terminals. Reachability includes zero steps. Use BFS and SCC; no trace length limit.

### Reference behavior semantics

Language owns an executable reference interpretation of every admitted predicate, including `reachable`, `deadlock_free`, `progress` and `terminates`, with the exact finite semantics in sections 8–9. The semantics service evaluates these predicates in any admitted logical context, including under quantification and in dependent expressions, without asking Verification or a verifier plugin for truth values. The reference interpretation derives finite graphs as part of semantic evaluation. A specialized verifier may use the same service or independently solve the claim with a semantics-preserving method; no method can redefine truth.  Reject cyclic model-formation/evaluation dependencies during static validation, except explicitly specified recursive semantics; graph cycles themselves remain valid model structure. Do not require successful proof of a predicate as a prerequisite to evaluate it. Distinguish invalidity, semantic undefinedness, resource exhaustion/incomplete and false; preserve C02/C03. A resource failure cannot be hidden as a semantic truth value. Keep the four existing predicate productions and AST families until C04b explicitly approves a semantics-preserving stdlib alternative. Stdlib declarations are interpreted by Language; core does not import stdlib or allow arbitrary host predicate callbacks.

### Behavior graph value

`behavior_graph(reference)` denotes the finite graph value derived from an admitted typestate, session, role or composition in the applicable semantic context. The minimum graph value is an ordinary product with `nodes`, `initial`, `terminal` as sets of integers, and `transitions` as a set of products with `source: int`, `target: int`, `silent: bool`. Use canonical structural state identity to assign deterministic graph-local IDs. No new DSL value kind, host identity or authored edges. Preserve full labeled semantic graph and state correspondence separately for existing refinement and analysis rules. Exact original-state lookup and complete graph projection equivalence remain unresolved; see section 15.

Language computes this term using the existing finite behavior semantics, without verifier calls. Require complete exploration of the relevant graph, distinguish graph cycles from definition cycles, and preserve C02/C03 definedness and scope discipline. Derived graph values may exceed carrier bounds as exact intermediate terms; node IDs and projected records do not extend the modeled carrier. Incomplete computation never produces an accepted partial value. No proof of the queried behavioral property is required before graph formation. Existing behavioral atoms remain in core.

### Graph-level derived properties

Use actual finite graph-value collections and named predicates for reusable symbolic properties. Let R be projected transitions, I initial nodes, T terminal nodes, and A = I union nodes reachable from I via R+. For first-terminal checks use Rpre consisting of transitions with source outside T, and Apre reachable from I via Rpre including I. A nonterminal deadlock is a node in A outside T without an outgoing transition in R. A preterminal cycle is a self-pair in the positive closure of Rpre at a node in Apre outside T. A preterminal silent cycle uses the silent subset of Rpre, but its source may be reached by any preterminal path, including visible steps. These are candidate building blocks for the historical predicates, not a redefinition of their exact verdicts. The sections 8–9 convention remains normative; resolve residual termination/deadlock interpretation and original-state-to-node mapping explicitly before removing any core atom. Do not replace receptiveness or full labeled simulation with graph projection.

## 9. Sessions, roles and compositions

Global protocol AST = Send(from,to,operation,payloadType) | Seq(steps) | Branch(decider,branches) | Loop(controller,body) | Continue | End. Local protocol AST = Send(peer,operation,payloadType) | Recv(peer,operation,payloadType) | Select(branches) | Offer(branches) | Seq | Loop | Continue | End. These are the original closed algebras. `done` is End within a loop; `continue` restarts innermost loop. Normal block completion proceeds to its continuation; normal loop-body completion exits. Outside loop, continue/done are rejected. All participants distinct, at least two; no self-send; choices nonempty with distinct labels. Send references operation, whose input is wire payload; no restatement of equation. Role control locations have unique syntactic paths; phase labels (initial, send:op, recv:op, select:label, offer:label, continue, end) are derived and may coincide, but never merge distinct control locations for analysis.

Example fragment within a module:

```unvibe
session Closing
    participants Client, Service
    send Client -> Service: CloseAccount
end session
role ServiceView
    project Closing for Service
end role
role ClientView
    conjugate ServiceView
end role
```

Project global choreography by retaining sender send, receiver recv, deleting uninvolved message steps, preserving order and loop control. Decider gets select; others get offer only if branches have distinct first observable receives (peer, operation) after silent control steps, or projected branches are structurally identical and merge. Reject ambiguous projectability and nonlocal loop choices under the same knowledge-of-choice rule (unfold one iteration with explicit continue/end markers; noncontrollers must distinguish repeat/exit or have identical observable behavior). Projected role canonical ID Session.Participant, declaration name is alias. Conjugation swaps send/recv and select/offer; peer identifiers remain as declared. No protocol phase is authored.

Role-to-typestate realization uses an explicit refinement with abstraction or gluing and an exhaustive action mapping. Each concrete operation alias maps to a canonical role label `send:Peer:Op` or `recv:Peer:Op`, or `silent`. Missing or duplicate mappings are invalid. No automatic gluing or implicit hiding. Composition participant bindings reference a suitable explicit role-to-typestate refinement, not a shorthand exposure; resolve its underlying role and machine and discharge the applicable realization obligations.

**Atomic abstract synchronization.** Compose a finite global control graph with local role control locations and each participant's reachable machine state. Initially all local machines in initial states, protocols at start. Internal machine operations may interleave without changing protocol positions. A global send advances both endpoint role controls and global control together when both mapped machine edges are enabled with structurally equal input payload; other states unchanged. The local operation may have different identity, state and output; the action mapping makes its role identity explicit. Other visible local actions are disabled unless the session allows them. Choice and loop control move silently, with a choice label propagated through projected branch control; nondeciders cannot use it to enable an observable action until knowledge-of-choice is established. Implement this by maintaining each nondecider's set of possible local branch positions until a distinguishing receive, rather than exposing the global decision as input. All compatible positions are finite. A session finishes when global and local protocols reach normal termination; endpoint machines need not be terminal for session termination. Async behavior is modeled by explicit buffer typestates; no implicit unbounded queues. This is an abstract model, not a runtime transport specification.

Receptiveness: for each reachable protocol point and enabled outgoing sender payload admitted by the protocol, each eligible receiver configuration must have a matching receive (possibly preceded by finite silent steps). No receiver may accept an out-of-contract payload. Progress: no reachable nonterminal deadlock, no infinite silent-only execution before termination. Repetition of observable messages is legal; termination is a separate check. No fairness is assumed. The finite checker searches all branches and all environment choices. The exact branch projection algorithm above is deliberately conservative; reject ambiguous protocols rather than claim projectability.

## 10. Refinement calculus

Example fragment within a module (with `Money` and `Account` in scope):

```unvibe
refinement StoredBalance
    abstract: Money
    concrete: Account
    abstraction concrete.balance end abstraction
end refinement
```

A step relates an immediate concrete artifact C to an abstract artifact A. The step retains its own identity, its concrete node, immediate abstract parent, gluing and provenance. The chain is acyclic. Allowed explicit pairs: plain type to plain type, operation to operation, role to typestate, session to session, typestate to composition (abstract category first). Exactly one of abstraction or gluing is required for explicit refinement. Abstraction is a term alpha(c); gluing is a predicate G(c,a). Abstraction induces G(c,a) iff alpha(c)=a. No general surjectivity or output coverage requirement. Representation equivalence, if required, is an additional explicit claim.

**Data refinement.** Require C inhabited when the abstraction is a required inhabited contract. For each c in C there exists a in A with G(c,a). For functional abstraction, require alpha defined and in A for every c. Concrete values may represent a proper subset of the abstract values. A refinement does not imply that every use of a type can be substituted contravariantly: operation applicability is checked separately.

**Operation refinement.** Let D_A, D_C denote admitted argument tuples, R_A and R_C the result relations. `inputs ... end inputs` defines H(dC,dA) over argument records (context/input only); it is required for explicit operation steps. Require for every dA in D_A a dC in D_C related by H. For each such related pair require nonempty R_C(dC), and for every concrete result rC require an abstract result rA satisfying R_A(dA,rA) and G((dC,rC),(dA,rA)). If abstraction is used, its argument projection must agree with H. Every concrete tuple must map to an abstract tuple; newly admitted concrete inputs are permitted only if the step supplies an abstract interpretation for them (identity input interpretation may not achieve this). Preserve input coverage, not output coverage. Environment obligations and required contracts are part of D and must be related explicitly. The finite check uses nested loops, not symbolic inversion. Existence of an input translation is not yet a constructive translation; section 11 checks the latter.

**Behavioral refinement.** Use finite labeled transition systems with initial states, internal label tau, visible labels including input/output observations and declared terminal observations. `actions` maps concrete operation aliases (or canonical protocol labels) to abstract labels or silent. Every concrete visible label must be mapped explicitly; no implicit hiding. Internal control edges remain silent. Visible payload/result observations must agree structurally with the abstract observation; representation-changing observations require an explicit operation refinement that supplies the corresponding translation, otherwise reject the step. Graph gluing binds concrete and abstract state values (role state has phase and control location; composition has participant states and control locations). A graph-state encoding uses fixed semantic records, not arbitrary extension fields.

For G restricted to the reachable graphs, compute greatest simulation S contained in G: initialize S=G and repeatedly remove (c,a) if some concrete edge c --l--> c' has no abstract weak match ending at a' with (c',a') in S. For l=tau the match is zero or more tau steps; otherwise tau* l tau*. Stop when no pair is removed. Require every concrete initial state to relate to an abstract initial state. For a required initial configuration supplied by an external caller, additionally preserve its admissibility as an input; do not require all internally chosen abstract initial states to remain possible. At each retained reachable related pair preserve abstract externally offered inputs: every abstract enabled input has a matching concrete weak action with that input (no requirement to preserve all abstract output choices). Each reachable concrete terminal configuration must match an abstract terminal by silent closure; terminal correspondence must not discard externally required capabilities. Reject reachable infinite concrete silent-only paths prior to termination, and nonterminal deadlocks in required-progress protocols. This is divergence-sensitive weak simulation plus input receptiveness and progress, not trace equivalence. Observable nondeterminism may decrease. If matching a sequence requires a new internal state, introduce it in the refined typestate, not a transition declaration.

A silent closure is computed with BFS. Simulation elimination terminates after at most |C|*|A| pair removals. Check obligations on all retained pairs, including reachable configurations under all environment choices. The chosen policy is conservative: simulation witnesses may be relational, while constructiveness of translations remains a separate judgment. No claim is made about infinite state systems outside U.

A session-to-session refinement uses the complete global protocol observation graph, not a single participant projection. In composition, receptiveness is checked independently of synchronized-edge reachability: a blocked send must not disappear merely because it has no synchronized edge. Both graphs must be complete within scope. A failure witness identifies the failed matching obligation and relevant elimination dependencies, not merely an arbitrary trace.

## 11. Constructiveness

Distinguish satisfiability (existence), scoped totality (a witness for every admitted argument), recognition (a candidate built from known terminating rules), verification (evidence of termination and contract satisfaction for that candidate) and target materializability (representation, primitives, resources and adapter realization). A candidate alone is not evidence. A valid specification can have no recognized construction. A finite enumeration of the analysis carrier is not a production construction unless the carrier independently is the semantic domain.

Initially known slots are input, context and literals. Apply a finite worklist of syntax-derived slots and rules; deterministic canonical ordering and finite alternatives; record data/control/state dependencies. Recognize constants and defined projections, total primitives with known operands, product required fields (no arbitrary extensions), known admissible sum variants, intersections/refinements with all constraints checked, finite collections and known finite `map`/`filter`, equality oriented to an unknown slot with constructible right side, required calls with known arguments and sufficient constructive contracts, exhaustive decidable match/choice, explicit structurally decreasing recursion only. The new exact closure term is a known finite operation when its operand is constructible and defined; behavior graph construction remains scope-dependent semantic analysis, not an automatic production algorithm. No arbitrary equation inversion, unbounded search, implicit frame, or invented algorithm. A stateful call must depend on prior relevant state even if it has no ordinary data dependency. If a candidate fails, try only remaining finite recognized candidates; an unsuccessful search does not prove that no construction exists.

Represent a plan as immutable technology-neutral data, with stable semantic identity, subject/contract identity, explicit inputs/context, slots, primitive operations, dependency edges, branch selection/coverage, required-call bindings and state threading, result assembly, relevant assumptions and provenance. Use ordinary canonical value/term identities; no embedded target source, arbitrary host callbacks or hidden runtime invocation. Acyclic except explicitly certified structural recursion; all required output/next/witness slots must be produced. Preserve declared frame and extension constraints where applicable. There is no authored Construction Plan syntax or target-specific representation in the language.

Derive a scoped plan-soundness obligation against the original relation and declared dependent contracts. Check every admitted context/input, all allowed nondeterministic dependency outcomes (not just one existential witness), all branch paths and applicable termination/definedness conditions. Apply complete scoped admission before conclusive acceptance; check produced next/output membership and every constraint under the original scoped semantics, including bounded witness exclusion. A verified stronger constructive dependency may narrow the outcomes only with its applicable evidence. Missing required dependency evidence is an open prerequisite, never a proof; target materialization remains outside release scope.  Do not claim unbounded construction correctness from bounded verification alone; target representation and resource proofs are distinct future evidence.

Recognition failure is not refutation. Report recognized candidates separately from scoped proof verdicts; incomplete search is distinct from complete non-recognition. No target code generation is part of the language.

## 12. Constraint definitions and explicit satisfaction obligations

### 12.1 Define a reusable constraint

Example fragment within a module:

```text
constraint ResponseTime
    variables duration: int end variables
    equation duration <= 200 end equation
end constraint
```

A `constraint` declaration is a reusable named predicate over a typed observation record. It defines what counts as an acceptable observation, not where the requirement applies. Declaring, importing, requiring or providing a constraint does **not** by itself activate the constraint, create an experiment or assert any successful satisfaction result. It is intended for additional requirements (latency, availability, usability, other qualities) whose observation values may not follow from the formal model. Do not treat it as a universally quantified theorem over arbitrary values of its variables. The predicate is deterministic on a defined typed observation.

### 12.2 Attach a constraint with `satisfies`

The clause `satisfies ConstraintReference` declares a satisfaction obligation of its enclosing subject. It is an explicit requirement, not a proof, a Boolean predicate in an equation, a refinement of a value type, or a request to execute a measurement. It does not change the subject's modeled value set or transition relation. A constraint may be used by any number of subjects; each subject/constraint pair is a distinct obligation. Several constraints can be attached by repeating the clause; all attached constraints are required, not alternatives. No `end satisfies` delimiter is used.

A clause may appear after the ordinary body and before the closing delimiter of a `type`, `operation`, `typestate`, `session`, `role`, `composition`, `refinement` or `predicate` declaration. At module level it may appear as a module member and attaches to that module as a whole (including an external module); it does not attach to the nearest preceding declaration or implicitly to every module member. A constraint definition itself does not admit a satisfaction clause. There is no top-level satisfaction clause outside a module, no wildcard constraint reference and no implicit subject by name or proximity.

Resolve each reference in the subject's owning module under section 3. It MUST denote a `constraint` declaration, not a type, predicate or other declaration. If external, its exact qualified SymbolId MUST be public and included in the expanded `requires` set. Duplicate resolved attachments to one subject are invalid. An attached constraint on a provided declaration is part of its public requirement contract: the closure and visibility rules also apply to the referenced constraint and its public dependencies. A module-level attachment is part of the module's local acceptance requirements and must reference a local or required public constraint. It may reference a private local constraint: it is not itself an exported symbol, and consumers check current module acceptance rather than obtaining visibility into that constraint. Module identity includes the attachment and its constraint dependencies.

Complete example file:

```unvibe
module Quality
    constraint ResponseTime
        variables duration: int end variables
        equation duration >= 0 and duration <= 200 end equation
    end constraint
    constraint Availability
        variables successful: bool end variables
        equation successful = true end equation
    end constraint
    provides ResponseTime Availability end provides
end module

module Service
    requires Quality.* end requires

    operation Read
        input: int
        output: int
        equation output = input end equation
        satisfies Quality.ResponseTime
        satisfies Quality.Availability
    end operation

    provides Read end provides
end module
```

Here, `Quality` defines two reusable constraints; neither is an active obligation of `Quality`. `Service.Read` declares two distinct obligations. If no observation experiment is bound, the obligations remain open, even if the operation is formally total. The requirement on `Read` does not apply to other operations merely because the same constraints are in scope.

### 12.3 Evidence and activation

An experiment specification supplied by the host binds a declared subject/constraint obligation to observation acquisition, observation binding, units, environment, test protocol, sample acceptance and evidence lifetime. The experiment is not the source of the authored requirement. A host may still evaluate an unattached constraint explicitly against observations as an independent experiment; that evaluation does not create an authored obligation or silently attach it to the model. For acceptance of a subject, derive its active authored obligations exclusively from its declared `satisfies` clauses. Module acceptance also requires the applicable attached obligations of its owned declarations, including private declarations, and current dependency acceptance. A missing experiment, unavailable observation, or expired/mismatched evidence never discharges an attached obligation. Attachments are not inherited automatically by unrelated declarations or copied to refining subjects; accepting a concrete realization of an abstract contract still requires applicable declared abstract obligations, and evidence must be explicitly bound to the relevant realized subject/version. Formal refinement alone does not establish empirical satisfaction. Each accepted observation must satisfy the declared variable types and be evaluated against the constraint. Evaluate observation values in a declared adequate finite carrier, or an exact concrete evaluation profile for closed observations with no scoped quantifiers; a measurement that cannot be evaluated in the declared profile yields incomplete evidence, not a silently discarded sample or a valid violation. Neither `satisfies` nor the existence of an attached obligation introduces an implicit predicate asserting empirical success inside formal logic. Formal checks on explicitly modeled observations may use ordinary predicates and type relations; empirical evidence remains distinct.

Empirical result: falsified (valid observed violation); not-falsified (specified experiment completed, no violation); incomplete (missing data, invalid observations or unfinished experiment). Not-falsified may satisfy an acceptance policy but never means logically proven. Store measurement data or digest, environment, procedure version, subject version, and validity conditions. Missing evidence is an open gate. A DES model can generate observations; a model result establishes only what follows from the model and its assumptions. No physical performance theorem follows from finite model verification alone.

Observation values are validated at runtime against the DSL-defined variable types; no second normative host type system is assumed. The observation provider need not know the constraint. Missing or ill-typed observations are incomplete evidence, not falsification. An out-of-carrier actual observation is not automatically invalid; exact concrete membership is available when applicable, otherwise an adequate explicitly scoped profile is required.

## 13. Formal obligations and result semantics

The following catalog describes the bounded formal obligations. Constraint evidence and module acceptance are separate. Type verification does not require `never` to be inhabited; an explicitly requested inhabited contract or a realized export that must supply a value does require non-vacuity. An unconstrained operation with missing equation is a valid relation but may need further construction refinement.

| Subject / claim | Reference decision procedure |
|---|---|
| type membership and definedness | iterate finite U and evaluate formation-dependent membership and predicate definedness |
| inhabited contract | find a member; refute only on exhaustion |
| closed predicate | finite recursive evaluation, including all quantifier valuations |
| operation | for each admitted context/input find at least one next/output witness; check definedness and any explicit membership requirements |
| typestate | initial nonempty/subset, terminal subset, operation totality and state closure, invariant definedness/truth; derive graph |
| reachability | BFS including zero steps |
| deadlock / progress / termination | BFS, outgoing-edge tests, SCC/cycle checks as defined in sections 8–9 |
| session / role | formation, projectability, finite control graph; check protocol progress |
| composition | participant/role correspondence, synchronization, receptiveness, progress |
| explicit data refinement | for each concrete value find related abstract value; required non-vacuity |
| operation refinement | input coverage and all concrete outcomes preserved, per section 10 |
| behavioral refinement | weak matching, greatest simulation fixed point, initial/input/terminal and divergence checks |
| module | close local formal obligations and verify contract compatibility; dependency evidence gates separately |

Reference pseudocode:

```text
interpret(T,U,environment):
    for value in enumerateUniverse(U):
        if member(T,value,U,environment): yield value

verifyUniversal(bindings,claim):
    require complete relevant scoped admission
    for valuation in dependentCartesianProduct(bindings):
        result = evaluate(claim,valuation)
        if result is undefined: report admission diagnostic
        if result is false: return refuted(valuation)
    return verified

verifyTotal(R,D,O):
    require complete relevant scoped admission
    for d in D:
        found = false
        for result in O(d):
            if R(d,result): found = true; break
        if not found: return refuted(d, exhausted_result_domain)
    return verified

weakSimulation(C,A,G):
    S = G intersect (reachable(C) x reachable(A))
    repeat:
        remove pairs failing concrete-edge weak matching into S
    until unchanged
    check initial, input receptiveness, terminal and divergence obligations
```

Admission must establish definedness separately from early-exit proof search: a falsified instance must not mask undefined expressions in a different valuation if the overall claim is to be admitted. Formation uses finite AST traversal, kind/sort checks and acyclic dependencies. Enumerators may be lazy. Optimizations (interval extraction, dependent field ordering, partial constraint propagation, memoization, symmetry reduction, irrelevant-field elimination) MUST preserve exhaustive result and admission semantics. If an optimization cannot establish safe pruning, fall back to complete enumeration. Cache by canonical artifact, U, lexical environment and relevant scope/contract dependencies. Never treat a sampling budget as exhaustive. A deterministic canonical witness order is integers ascending, strings length then UTF-16 lexical order, structures by depth/size then canonical encoding, bindings by declaration order after dependency sorting. An implementation may return another valid counterexample if it records it; proof truth is invariant under ordering.

**Formal result algebra:** verified (complete proof in stated carrier/scope, possibly conditional on enumerated assumptions); refuted (actual scoped counterexample or exhausted existential search); incomplete (resource/cancellation). Invalid source or undefined expression is an admission diagnostic. Construction recognition and evidence acceptance have independent statuses. An overall acceptance decision requires applicable formal proofs, recognized/verified construction where needed, and applicable explicit assumptions and empirical evidence. No conflation of those outcomes. A scoped verification result identifies obligation, semantic version, canonical semantic hash, carrier hash, effective quantified domain, external assumptions, and proof procedure version; graph counterexamples include path/cycle. A missing witness requires exhaustion evidence. No proof claim is issued after timeout. Decidability follows by finite U, guarded structural recursion, finite expression trees and quantification, acyclic relational dependencies, and finite graph/fixed-point algorithms. This is a semantic argument, not a machine-checked proof of kernel correctness.

## 14. Canonical representation and identity

The immutable vendor-neutral syntax AST retains unresolved names and source occurrences. Linking and static validation produce the canonical semantic AST, the normative shared model. Verifier IR, behavioral graphs, Construction Plans, proof evidence and source metadata are separate artifacts. No general mathematical equivalence normalization is required.

SymbolId is the ordered pair of decoded module and declaration names; no dot joining or UUIDs. Symbol identity is distinct from content identity. SemanticHash includes canonical declaration content (including authored constraint attachments) and relevant transitive semantic dependencies. ContractHash covers provided symbols and their semantic dependency closure, including any constraints attached to those symbols; ModuleHash covers all owned semantic declarations, expanded requires/provides, module-level attachments and relevant dependency identities. Constraint attachment identity is the resolved subject identity (module or SymbolId, distinguished by kind) together with the resolved constraint SymbolId. Evidence is not part of this identity; it is checked separately against the current subject and constraint versions, experiment and validity conditions. DocumentHash covers source content and metadata separately. Source URI, formatting, comments and descriptions do not enter semantic hashes. Package resolution is explicit; duplicate module identities in a linked model are rejected under A02.

Canonical wire format is versioned JSON encoded as UTF-8. Use deterministic object-key ordering (UTF-16 lexical), preserve ordered arrays and sort unordered entries by canonical encoding. Distinguish all value kinds; encode mathematical integers as tagged canonical decimal strings (no leading zeros, plus sign or negative zero). Preserve exact UTF-16 code units without Unicode normalization; escape lone surrogates as lowercase JSON unicode escapes. This is a pinned JSON canonicalization profile, not a claim of strict RFC 8785 compliance for lone surrogates. The ordering and binding rules below apply. Quoted and unquoted equivalent names and alpha-equivalent binders share canonical identity.

Hash canonical bytes using SHA-256 with explicit domain (identity kind), schema version and semantics version in the encoded envelope. No host object identity or callbacks. For permitted recursive declaration groups, compute strongly connected components of the resolved semantic dependency graph, encode members in canonical SymbolId order with internal references by SymbolId and external dependency hashes, hash the group, then derive each member hash from group hash and member SymbolId. Prohibited semantic cycles remain invalid. Proof keys remain separate and include claim, scope, assumptions, semantics and verifier identity plus existing trust/evidence prerequisites. Metadata-only changes preserve otherwise reusable proof evidence and rebind diagnostics to current source.

Canonicalization operates on the linked, statically validated model, not on raw source text. Preserve decoded, case-sensitive names and exact UTF-16 code units; compare names lexicographically by unsigned UTF-16 units (shorter prefix first), never locale collation. Compare SymbolId segments lexicographically, not dot-joined text. Use A03 canonical UTF-8 bytes for ordering unordered structural values (unsigned byte lexicographic order). Retain syntax occurrences and original source order independently in metadata.

- Order modules by name, owned declarations by SymbolId, expanded requires/provides and each subject's satisfaction attachments by resolved SymbolId, sum variants and pick selections by decoded tag. Reject duplicates according to the formation rules before sorting; do not silently repair invalid declarations.
- Product field dependency graphs use resolved sibling-field references. Canonically topologically sort prerequisites before dependants, selecting the smallest decoded field name among currently ready fields; reject prohibited cycles. Field names remain semantic identity. Preserve parameter declaration and argument order and dependency visibility; do not reorder parameters. Preserve session sequences, match/branch ordering where semantically significant, list order and multiplicity, operand order, and all other ordered syntax. Set values use canonical value order; map/record entries use canonical key order with duplicate-key rules unchanged. Required-relation bindings are unordered equality constraints, ordered by canonical resolved slot/field path after rejecting duplicates/overlaps. Do not merge separate existential relation occurrences.
- Resolve lexical binders before normalization. Encode bound-variable references using zero-based de Bruijn indices: 0 is the nearest enclosing binder, 1 the next, etc. Each binder is introduced only over its existing lexical scope (not its own domain unless independently permitted); ordered multiple parameters introduce binders in their declared order. Normalize quantified, map/filter, match and type/predicate parameter binders. Preserve special semantic slots, field names, operation aliases, role/participant identities, module and declaration names and variant tags. References to named fields/symbols are not bound-variable references. Resolve host named scope restrictions to the canonical binding identity in the selected claim before hashing; never retain source spelling as proof identity. Preserve original binder names, occurrence-to-node associations and source spans outside semantic bytes.
- No general commutativity, associativity, logical simplification, algebraic rewriting or equivalence checking is required. Preserve expression tree structure; alpha-equivalent bindings and explicitly unordered rearrangements have identical canonical bytes, but mathematical equivalence alone does not require identical bytes or hashes.
- Canonicalization must be deterministic and idempotent on its admitted representation, preserve interpretation and definedness in every applicable scope and environment (under the corresponding binder mapping), and preserve behavior. It must not depend on source file layout, traversal order, host locale, or verifier. Hash only the canonical semantic content and the A03 dependency/version envelope. Metadata remains separate.



### Encoding conventions

`SyntaxNode` is a closed tagged tree: rule nodes carry a `GrammarRule` and ordered child token/rule occurrences; tokens carry exact token kind and raw lexeme, spans are UTF-16 half-open `[start,end)` offsets in source identified by canonical URI. Include explicit punctuation and keywords, omit EOF and hidden comments from rule children, retain all comments separately in source order. The root is `program` (or `predicate` for an explicit closed fragment with enforced EOF). Whitespace is retained by original `Source.text`. Use `null` for absent optional semantic fields; never emit `undefined`. All required fields present and no unknown fields in canonical nodes. An invalid parse returns structured diagnostics and no usable model; retain recognized partial metadata separately. Quoted and unquoted names decode to the same names. Metadata `path` is an absolute sequence of object field names and zero-based ordered-array positions into the canonical model. Use all syntax occurrences that lower to a canonical node (e.g. redundant parentheses); binders attach to the quantifier/match/map/filter/parameter owner path with original name; a leading universal scope selector resolves to its exact quantifier path before canonical hashing. Source locations never enter semantic bytes.

Canonical values are tagged as `unit`, `null`, `bool`, `int`, `string`, `product`, `record`, `list`, `set` or `map`. The two empty values `unit` and `null` are distinct. A sum is a product with `tag` string field, not a separate value tag; result lowers to `Ok(value)` / `Err(error)` tagged product. Products and records are distinct kinds. Constructed sets are deduplicated by structural equality; encoded set constants reject duplicate elements, and map/record/product constants reject duplicate keys. `Scalar` used in `literal` only includes active syntax scalar values (unit literal type is written `unit`); reject impossible canonical nodes even if TS shape permits them. Bound counts are decimal nonnegative strings in syntax-derived AST; host collection maxima are safe nonnegative integers. Exact integer text is `0` or `-?[1-9][0-9]*`, without signed zero. BigInt at host boundaries is explicitly converted into tagged decimal data for hashing; reject functions, symbols, cycles, floats in semantic values and unknown host shapes. Arrays and objects are deeply immutable snapshots, not just readonly views of caller objects.

Canonical JSON: object keys sorted unsigned UTF-16; arrays preserve their already canonical semantic order; strings escape quote, backslash, U+0000..001F (short JSON escapes for BS, TAB, LF, FF, CR; lowercase `\\u00xx` for others) and lone surrogates as lowercase `\\uxxxx`; encode valid pairs as their Unicode scalar UTF-8 bytes, with no Unicode normalization, slash escaping, indentation, BOM or final newline. Host integer metadata numbers are nonnegative safe integers encoded in ordinary decimal. Reject non-finite numbers, invalid canonical numeric text, unknown schema versions and duplicate JSON object keys. No locale dependence. For canonical product fields and binder handling use A10; dependencies identify resolved fields, not source names accidentally matching a binder. Order sets and map keys by canonical value bytes, order product/record keys by decoded name. Canonical field/declaration normalization occurs before serialization, not by arbitrary sort of ordered AST arrays.

### Semantic lowering

- `program` loads file-level path or wildcard imports through the explicitly permitted source resolver, resolves lexical modules, validates provided sets, then expands module wildcard requirements before semantic linking. `metadata` retained outside semantic model. `name` decodes JSON or identifier. Resolve references by exact local declaration or required external symbol. No package-derived implicit symbol or global declaration. A projected-role declaration retains its SymbolId and canonical projection identity (session SymbolId + participant), not an alias in module requires.
- `typeDecl` parameters are positional dependent binders; trailing `where` lowers to relation; `relation` introduces `self` for the base. `ref` becomes guarded recursiveRef; ordinary named type refs become apply with zero or more arguments. `result` lowers to sum with `Ok` product `value` and `Err` product `error`. `pick` preserves selected tag identity and base parameters. Product field references resolve to the field slot rather than de Bruijn position. Collection bounds default min zero, max null. `intersect` requires at least two operands. Sort checking uses shape compatibility, not membership or semantic entailment; conflicting scalar intersections are Bottom, collection intersections may still admit empty values. No universal authored sort.
- Operation omitted context fields/required table are empty, omitted input/next/output unit and equation true. Context state absent encoded null. Typestate omitted terminal never; omitted invariant true. Context requires alias is resolved in its owning operation; nested bindings flatten to slot plus field path, reject duplicates or prefix overlaps. Empty nested binding adds no equality. Relation occurrences remain independent.
- Arithmetic operators left fold at each precedence tier, unary minus nests; implication right associative, and/or left fold in source order. Parentheses erase only syntax, not the inner semantic expression. Literals and encoded values lower to exact constants; `const` has no runtime execution. Projection root resolves bound index, field or special slot. Quantifier binder domain is evaluated outside its own lexical scope, body inside. Collection map/filter similarly introduce one binder. Match retains case order, narrowing type, optional target type and optional else; branch binder enters only its case. Predicate call resolved by named predicate symbol and positional arguments. No arbitrary term function calls.
- Global/local step lists preserve order. `seq` stays a nested step node; branch/select/offer preserve case order and labels; loop retains controller for global. Control IDs are AST paths, not phase labels. Role explicit/projection/conjugation are distinct declaration bodies. Composition participants are names mapped to explicit refinement IDs; refinements carry explicit gluing/input mapping/action mapping, null action target means silent. No inferred exposure mapping. Canonical graph nodes have IDs assigned by sorted canonical state bytes, edges sorted by canonical source, target, action and observations; retain original state mapping in internal graph representation. Public `behavior_graph` ordinary Value contains only graph-level integer sets and transition products, not compiler or verifier metadata.
- Constraint variables are named fields; predicate equation evaluated over admitted typed observations. Lower each subject's `satisfiesClause` occurrences to an unordered set of resolved constraint SymbolIds, empty for an unattached subject. Module and declaration semantic nodes carry this set; a constraint definition always has an empty attachment set. Preserve each original clause occurrence in source metadata. Satisfaction attachments are not expressions in a formal predicate AST. Expand wildcard selectors to resolved symbol sets before canonical ordering; wildcard spelling and import form are syntax/source metadata only. All declarations and attachments statically validate before proof or evidence evaluation. The semantic rules in the preceding sections govern these nodes.

## 15. Conformance examples and known boundaries

Complete example file (syntax and types):

```unvibe
module AccountExample
    type Amount int where self >= 0 and self <= 3 end type
    operation Increment
        input: Amount
        output: int
        equation output = input + 1 end equation
    end operation
    type Status sum Open: product balance: Amount end product Closed: unit end sum end type
    provides Amount Increment Status end provides
end module
```

Complete example of a reusable predicate and dependent type:

```unvibe
module Validation
    predicate Between(value: int, lo: int, hi: int)
        value >= lo and value <= hi
    end predicate
    type Percentage int where Between(self, 0, 100) end type
    provides Between Percentage end provides
end module
```

The following expected cases describe language judgments, not results from an implemented verifier. Choose a sufficiently large carrier unless the case explicitly concerns truncation.

| Case | Expected |
|---|---|
| forall x:int, x+1>x with exact arithmetic | verified |
| forall x:never, false | verified (vacuous) |
| exists x:never, true | refuted |
| product id:int intersect product name:string | includes values with both fields; permits extensions |
| two identifiable values with same id and differing extra field | structurally unequal |
| dependent input bound 1..balance with balance 0 | empty fiber; operation unavailable |
| Double on int carrier -2..2 with input/output int | totality refuted at 2 or -2 |
| same Double with semantic input -1..1 and same carrier | totality verified |
| output choice among two allowed values, verified explicit constructor | constructive without uniqueness |
| guarded field access on absent variant | defined when guard false |
| unguarded absent projection | admission failure |
| false and undefined (either operand order) | false, defined |
| duplicate set element or map key in encoded constant | invalid constant (map expression over set deduplicates results) |
| recursive tree with structurally guarded ref | finite enumeration at U depth |
| recursive predicate or unguarded type alias cycle | admission failure |
| read with unit next | derived self-loop, not unit state |
| unreachable state | not visited by BFS; closure still checked globally |
| reachable silent-only cycle in required-progress realization | refuted |
| missing participant role binding or ambiguous choice projection | admission failure |
| data refinement int to nonnegative int with identity abstraction | preservation verified, no output coverage demand |
| operation refinement rejects formerly accepted input | applicability refuted |
| required-operation nondeterministic result can violate consumer equation | constructive plan rejected even if existential relation total |
| private module change with unchanged public contract and unchanged semantic proof inputs | consumer conditional proof reusable; current dependency acceptance checked separately |
| constraint declared/provided but not attached | reusable definition; no active authored obligation |
| subject contains `satisfies C` without a bound experiment | active obligation; incomplete/open evidence |
| subject attaches two distinct constraints | both obligations required independently |
| satisfaction reference is private, not required, unknown or not a constraint | invalid model |
| `requires M.*` where M provides A and B but owns private C | explicitly requires M.A and M.B only |
| wildcard import without a module requirement | source loaded, no external symbols visible to the consumer |
| `requires M.* M.A` where A is provided | expands to the same set as `requires M.*` |
| missing or ambiguous wildcard module source | invalid import |
| empirical constraint passes all specified observations | not-falsified, not verified |
| truncated exhaustive run | incomplete |

**Residual specification boundaries.** The active G4 is authoritative for syntax; a grammar alone does not establish semantic admission or identical lowering by independent implementations. The complete correspondence of the four core behavioral predicates to graph-level library definitions, including original state-to-node identity and terminal/deadlock conventions, is not yet established. Core predicates remain part of the language. Exact behavior-graph domain and original-state lookup, complete graph/state and observation schemas, and kind-specific constructive coverage for all exported contracts remain subject to the design boundaries recorded in v6.24. Edition 6.25 adds wildcard selectors and constraint attachments only; it does not resolve those remaining behavioral questions. The earlier full system specification v6.24 predates these amendments; its parser, linker, canonical schema, obligation derivation and host binding contracts must be aligned with this reference before implementation. No general unbounded decision procedure or proof of implementation correctness is asserted.

**Provenance.** Edition 6.25 amends the standalone language reference with explicit satisfaction obligations and wildcard imports/requirements. Consolidated from v6.24 `references/language.md` (retained mathematical definitions), `references/Unvibe.g4` (active syntax), `language-semantics.md`, `behavioral-semantics.md`, `modules.md`, `construction-plans.md`, `canonical-representation.md`, `parser.md`, and `wire-and-loading.md`. These names identify source documents, not required companion files. Implementation-specific architecture, task DAG, host API, standard-library source packages and historical grammars are intentionally excluded.
