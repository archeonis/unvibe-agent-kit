# Unvibe 8 — Unified type algebra

**Status:** consolidated v8 candidate revision 0.3, 2026-12-20
**Companion grammar:** Unvibe.g4 (combined ANTLR4 grammar)
**Baseline:** Unvibe Language Specification v7, core revision 0.3.
**Purpose:** specify arbitrary agent-produced artifacts with the smallest practical number of semantic mechanisms.

This document supersedes the v7 distinction between type, term, predicate and refinement declarations. It is the proposed language specification, not an implementation or a proof that every previous library already executes equivalently. The version number 8 identifies an incompatible **candidate**, not a released version. The canonical source extension of this bundle is .uv. Language selection belongs to host configuration, not filename inference alone.

## 1. Design decisions

There is precisely **one semantic declaration category: type**. A type is a first-class descriptor of admissible possibilities. The same algebra represents general domains, exact artifacts, truth, type-valued data, typed relations, models and their refinements.

- A completely specified ordinary artifact is a **point descriptor** (a singleton), not an inhabitant of a separate source-language value algebra.
- Literals such as 5 and "Ada" denote points directly; no Literal(5) wrapping is required.
- A predicate describes an admissible truth domain, not a second declaration category or a callable runtime object.
- A refinement is expressible using ordinary descriptors, relations and truth claims, not a declaration form or an implicit proof result.
- A type may be empty; its existence does not imply an artifact exists. A descriptor can be defined without its extension being known or enumerable.
- All artifact domains use the same semantics. The shipped libraries are general algebra and behavior/protocol models; domain-specific artifact vocabularies are not core semantics.
- Preserve explicit module ownership, word blocks, symbol-only requires/provides, host resolution, finite scoped analysis, pure computations, generic recursion and independent evidence. No global user declarations, law, constraint/satisfies, external module/adapter, primitive operation/behavior/session/refinement declarations, special library semantics, or source-level check/scope.

Two choices are important for rigorous unification:

1. **Point versus domain is a property of a descriptor and of a required operation, not a second ontology.** A general descriptor cannot be passed to integer arithmetic or injected into a concrete record as if it were a single integer or record. Exact point construction is explicit.
2. **Mentioning a descriptor at a higher universe level is not the same as interpreting its extension.** Quote and El expose this distinction. They are rank operations within the same algebra, not a new value category. A bare type expression remains directly usable as a domain. Explicit quoting is the canonical notation in this candidate; implicit quoting is deliberately not introduced.

The design does not assert that every extensional singleton is effectively recognizable, that every type is inhabited, that all artifacts are completely observable, or that bounded verification establishes unbounded facts.

## 2. Objects, points and extensions

### 2.1 One carrier of descriptors

Let D be the stratified algebra of well-formed finite descriptor expressions, including finite guarded recursive graphs and captured, typed expression bodies. Let Point(D) identify the canonical exact descriptors below. These are **elements of D**, not objects in an additional source value universe. A host representation may use different tags internally.

Canonical point forms:

- Exact mathematical integer, Boolean data, UTF-16 string, unit, null.
- Exact finite labeled record; every field contains a point descriptor.
- Tagged sum point, with one decoded variant label and point payload.
- Exact finite ordered list, extensional set, unique-key map of points.
- Quote(T), the exact point containing the descriptor T as data one level higher.

Every point p is itself a singleton descriptor. Its extension contains p and only p. A general domain T describes points admitted by its membership relation. Domains include primitive domains, products, sums, collection families, unions, intersections, restrictions, inductive recursive descriptions and universe classifiers.

Notation used in this document (not additional concrete syntax):

    D                  descriptor algebra
    p, q ∈ Point(D)    canonical points
    T, S, R ∈ D        any formed descriptors
    Mσ(p,T)            membership of point p in descriptor T
    Eσ(T)              complete scoped enumeration of T
    T ⊑σ A             inclusion of admitted scoped points, with admission
    Eq(T,S)            normalized structural descriptor equality

For a point p, Mσ(q,p) = Eq(q,p) on defined admitted q. Never admits no points. No rule identifies a description with the set of members found by a search. A scope in which T has exactly one member does **not** make T a point. Even a domain proven extensionally singleton is not automatically a canonical point; construct its point explicitly, or use a separately justified constructive selector (no general choice operator in Core).

Examples:

| Expression | Form | Extension / interpretation |
|---|---|---|
| Int | Domain | All exact integer points |
| 5 | Point | The singleton containing the point 5 |
| Restricted(Int,x=>x>0) | Domain | Positive integer points |
| Restricted(Int,x=>x=5) | Domain | Extensionally the singleton 5 when admitted, not automatically a constructive point |
| Unit, unit | The same canonical point | Singleton unit |
| Null, null | The same canonical point | Singleton null |
| Never | Empty domain | No points; not an undefined result |
| Quote(Int) | Point at a higher level | Contains the descriptor Int as data |
| U₀ | Domain at the next level | Admitted quoted descriptors of level at most zero |

Arithmetic and projection act on points, not on arbitrary classes of points. 5+1 = 6 is an exact point computation. Int+1 has no silently inferred point meaning; use an explicit construction of a family or its image if that is intended.

### 2.2 Stratification and first-class types

A well-formed descriptor has a statically established nonnegative universe level. Base domains and ordinary primitive points have level zero; a compound level bounds its constituent descriptors/points. Uᵢ has level i+1. Quote(T) is a point of level level(T)+1. Uᵢ admits exactly Quote(T) for valid descriptors whose least level is at most i. The same point may be admitted cumulatively by higher universes; its identity does not change.

    Quote(Int) belongs to U₀        true
    Quote(5) belongs to U₀          true
    Quote(U₀) belongs to U₁         true
    Quote(U₀) belongs to U₀         false
    El(Quote(Int))                  Int
    El(Quote(5))                    5

Quote accepts a descriptor, including a point. El requires a quoted descriptor point and returns its contained descriptor. Quote(5) is **not** the numeral 5, and Quote(Int) is not the integer domain. Quote is not an implicit conversion to the members of its payload; El is not arbitrary extraction of a member from a domain. In particular El(Int) is invalid. The notation above uses membership exactly as it is defined; the mathematical shorthand "Int : U₀" means the quoted Int descriptor is classified by U₀, not that every integer belongs to the universe. There is no Type:Type, any, dynamic universe index, universal heterogeneous value or unrestricted reflection.

Levels are static, exact integers (U followed by canonical Unicode subscript digits; U₀, U₁, U₁₀, etc.; no leading-zero multi-digit level). Constructor bounds: max of constituent bounds, including dependent field/family bounds; Restricted inherits its base bound, regardless of higher-level captured predicate parameters. Recursive groups require finite static bounds. Quote raises the bound by one; El obtains the bound from its admitted classifier. The empty domain and the unit point are level zero. Empty constructor collections use level zero where no contained type code occurs. Open product level describes declared fields, not unknown extra fields. A fully specified record point has a level covering **all** its fields, even fields hidden by an open annotation. A level bound for a symbolic descriptor may exceed the least level of the evaluated descriptor, but must never underapproximate it.

Types can be passed explicitly as rank-lifted points:

```uv
module Families
    provides
        Pair Identity Box SelectedType Example Selected
    end provides

    type Pair(A:U₀,B:U₀) =
        product first:El(A), second:El(B) end product
    end type

    type Identity(A:U₀,x:El(A)): point El(A) = x
    end type

    type Box =
        product T:U₀, item:El(T) end product
    end type

    type SelectedType(flag:Bool): point U₀ =
        if flag=true then Quote(Int) else Quote(String)
    end type

    type Example: point Box = record T:Quote(Int), item:5 end record
    end type

    type Selected = El(SelectedType(true))
    end type
end module
```

This is still one algebra: every literal, Quote, El, product, relation and call produces a descriptor. A rank-lifted descriptor point can occur inside an arbitrary admitted artifact. There are no raw host callbacks or opaque host objects as points.

### 2.3 Equality and identity

Equality compares normalized structural descriptors, not sets of scoped members and not host object addresses. For points compare exact primitive tags and content; records compare decoded field sets and corresponding points; variants compare label and payload; lists preserve order/multiplicity; sets compare membership; maps compare key/value associations; quote compares the contained normalized descriptor. A quotation of a lazy domain evaluator formed with an explicit scope also carries that scope's identity, including its carrier, catalogs, and provenance. Decoding it under a different or missing scope is incomplete; it cannot supply premises for the new scope. Scope-bound quotations are not portable in the point wire format. Different primitive tags differ. Union/intersection operand normalization must preserve all dependent environments; do not identify arbitrary algebraically or logically equivalent descriptions merely because a solver found equal bounded members.

Normalize transparent aliases, explicit captures, alpha-equivalent lexical bodies, canonical dependent field order and finite recursive graphs; deterministic structural representations and semantic revision participate in identity. Exclude source spans, comments, display names where alpha-renamable and verification results. No general extensional equivalence algorithm is assumed. The stable byte serialization and hash schema are a separate wire-format task; v7 identities and proof caches cannot be silently reused.

A comparison T=S yields a truth descriptor. It can compare two general descriptors or two exact points; this is one equality operation. T and Quote(T) are distinct except where explicit canonical alias rules apply (Quote is never erased). Restricted(Int,x=>x=5) and 5 are not assumed structurally equal. To compare extensions use a typed quantified claim over the chosen scope, or a separately justified unbounded proof.

## 3. Core judgments, outcomes and declarations

### 3.1 Formation and evaluation

An environment Γ contains resolved declaration identities, ordered lexical bindings, type-family signatures and relevant dependency information. A lexical parameter declared x:T is bound to an admitted point of T. Let bindings can instead name any formed descriptor. A family invocation returns a descriptor; its result can be a general domain, a point, a quoted descriptor point or a truth-domain. These are not distinct declaration categories.

The front end checks:

- name resolution, module authority, arity, dependency order;
- static universe bounds, structural guarantees, whether an operation requires points or domains;
- truth-domain formation (below), contextual sum tags and generic binder positions;
- guardedness, decreasing structural computation and absence of illegal cycles.

Use bidirectional structural formation with finite contextual constraints (empty collections, constructors, nested branches, dependent parameters/fields). An expected shape is not proof of actual membership. A parameter domain of unknown structural shape cannot be treated as Int, record, list, etc. without a statically admitted guarantee. A non-point descriptor cannot be implicitly sampled or converted to a point. Where ordinary membership, equality or definedness must be checked for a well-formed operation, record explicit obligations; do not defer binding, static shape or recursion errors. A dynamically produced descriptor may be kept symbolic with a well-founded static upper bound, not an untyped placeholder. Concrete parameters are substituted in dependency order, capture avoiding.

For a valuation ρ and host profile σ, evaluation produces a descriptor, or semantic undefinedness (U), or a non-semantic failure. Separate:

1. Defined descriptor, including Never and exact points.
2. Semantic U (e.g. well-sorted missing map key or unmatched variant case).
3. Invalid source/admission (unresolved name, structural sort error, malformed point, duplicate decoded fields, invalid actual argument).
4. Incomplete computation (scope absent/incomplete, time or work limit, interrupted enumeration).
5. Execution fault (defect, inconsistent host result).

No collapse of incomplete/fault/invalid into U, Never, false or empty collection. A finite description may exist even though a membership computation is U or scope-dependent. Type formation is not universal membership proof. Under a required root valuation an unresolved U blocks a conclusive answer, except where the required truth is genuinely defined by the semantics.

### 3.2 Declaration form

```uv
module Measurements
    provides
        Small Reading GreaterThanZero Increment ReadingExample
    end provides

    type Small = Restricted(Int,x=>x>=0 and x<=10)
    end type

    type Reading = product count:Small, label:String end product
    end type

    type GreaterThanZero(n:Int) = n>0
    end type

    type Increment(n:Int): point Int = n+1
    end type

    type ReadingExample: point Reading =
        record count:4, label:"ready" end record
    end type
end module
```

Syntax summary:

    type Name(parameters)? = expression end type
    type Name(parameters)? : domain-expression = expression end type
    type Name(parameters)? : point domain-expression = expression end type

The colon introduces an optional **inclusion contract** on the result, not a new declaration kind. For every admitted parameter valuation ρ, evaluate the annotation A and the body C to defined, formed descriptors in their dependent environments. The intended relation is C ⊆ A: every member of C is a member of A. A carrier-relative check uses a common complete admitted carrier, compares membership on all relevant candidates, and establishes only scoped inclusion. A sound proof may establish a result beyond that scope. A counterexample is an admitted actual member of C that is not a member of A. Undefined relevant membership or an incomplete carrier must not be silently omitted. If C evaluates to a canonical point p, check actual membership Mσ(p,A) directly, even if p lies outside the carrier; do not conclude inclusion from an empty scoped extension of p. Scope-dependent restrictions still use the stated σ. An empty C can satisfy inclusion vacuously; nonemptiness is a separate claim.

The optional modifier `point` adds a constructive guarantee: C must be a defined canonical point p and Mσ(p,A)=T for each selected admitted valuation. A general descriptor cannot satisfy this guarantee merely because it has one member under a scope. If the body is statically incapable of producing a point (e.g. Int), formation fails. A formed point outside A refutes the annotation. This preserves the former v7 typed-term contract without treating terms as a separate entity. In parameter/field/quantifier binder positions the original x:T point-binding rules remain unchanged; `point` is only a declaration result modifier.

Neither annotation is a cast, intersection or executable guard. The body determines the descriptor; the annotation contributes a verification obligation and a conditional static guarantee about the result (including canonical point shape only if established independently or explicitly guaranteed by `: point A`). A caller may use a conditional guarantee only with tracked dependencies on its verified obligations; it must not report a verified result based on an unaccepted guarantee.

Examples: `type Positive: Int = Restricted(Int,x=>x>0) end type` declares a domain inclusion; `type Five: point Int = 5 end type` declares a point guarantee. `type Identity(A:U₀,x:El(A)): point El(A) = x end type` is a dependent constructive contract. `type IntCopy: Int = Int end type` is legal; `type IntCopy: point Int = Int end type` is not.

Unannotated definitions may evaluate to any formed descriptor, including an exact point, an empty type, a truth descriptor or a family returning domains. Formation alone establishes neither nonemptiness nor universal truth. Zero-argument declarations can be referenced without (), and definitions with parameters require actual invocation. Type-family arguments are evaluated points, so use Quote(T) to pass a descriptor as data. Earlier parameters may determine later parameter domains or the result.

Parameterless declaration name denotes its evaluated descriptor. A parameterized definition is a first-order family of descriptors; it is not itself an arbitrary first-class function. Relations/domain families represent higher-order contracts. Calls to named definitions and generic intrinsics are the only applications, apart from contextual sum tag construction. Arrow binder bodies are lexical arguments of Restricted, dependent Map, fold and repeat. No runtime lambda, arbitrary dynamic invocation, effects or source reflection.

### 3.3 Inhabitation, truth and constructive contracts

The single type declaration mechanism supports several explicit host-selected claim forms:

| Claim | What must be established |
|---|---|
| Formation | Formed descriptor(s), correct universes and required definedness/admission |
| Actual membership | Mσ(p,T) = T at a concrete supplied point |
| Scoped membership | p ∈ Eσ(T), which also requires scope admission |
| Inhabitation | A point of the selected domain exists, with declared scope or proof |
| Truth | A truth-domain descriptor admits unit |
| Inclusion/refinement | Explicitly selected truth family and all linked validity/admission premises |
| Annotated inclusion contract | Defined descriptors and scoped inclusion or sound stronger proof; actual membership for canonical point results |
| Annotated point contract | Defined canonical point and actual result membership on all selected admitted parameter assignments |

No separate declaration is needed to define a truth claim. No automatic universal truth follows from the existence of a type declaration, including one named "Refinement", "Invariant" or "IsValid". The default verification selection can derive all annotated inclusion and point contracts and required formation/admission. All formerly active v7 refinements or attached requirements must be explicitly selected through host manifest data when migrated. Importing ordinary library descriptions alone activates no assertion or experiment.

## 4. General type algebra and exact construction

### 4.1 Domain constructors

Let M abbreviate actual membership. Domain constructors operate on formed descriptors, point descriptors included.

| Source form | Membership / formation |
|---|---|
| Never | F for any well-formed point |
| Int, Bool, String | Corresponding exact primitive points (Int unbounded, String UTF-16) |
| Unit, Null | Canonical singleton unit/null points |
| 5, "a", true, false | Structural equality with the literal point |
| product fields end product | Open record domain: all required fields present and admitted by their dependent domains; extras permitted |
| sum tags end sum | Tagged point of a declared label with admitted payload |
| List(T), Set(T) | All finite lists/sets of points admitted by T |
| Map(K,V) or Map(K,k=>V) | Unique-key finite map; keys in K, values in V or dependent V |
| Intersect(T₁,...,Tₙ), n≥1 | Conjunction of memberships in all constituent domains |
| Union(T₁,...,Tₙ), n≥1 | Disjunction of constituent memberships; not a tagged sum |
| Difference(T,S) | M(p,T) and not M(p,S); no ambient universal complement |
| Restricted(T,x=>P) | Base first: F→F, U→U, T→truth(P under x=p) |
| recursive X . T | Least inductive solution of a guarded structural type equation |
| Uᵢ, Quote(T), El(q) | Stratified type-code membership, exact code point, decoding as in §2.2 |

Intersect and Union are generic domain constructors. They do not reshape, merge, pick or cast actual points. They differ from infix set operations on exact collection points. The empty domain is Never; unbounded universal domain is not provided. Arithmetic, projection and iteration require admitted structural guarantees. A union of structurally distinct domains is not a tagged sum unless its points actually have variant tags. When a union/intersection is used for operations, the applicable shape must be established by formation, not guessed from one constituent.

A product type is **always open**, including product end product. No exact/open modifier. Dependent fields are bound as actual point descriptors, with forward field references admitted only in an acyclic dependency graph. Index all decoded field names, resolve dependencies by binder identity, reject cycles and duplicates, then evaluate in topological order (decoded UTF-16 name order as tie-break). Required absent/false field yields F; an undefined earlier dependency makes dependent checks U, but independent F can still determine F. Extras are permitted but not implicit named binders or readable through a domain that does not guarantee their shape. Product level is determined by the declared family, not unknown extra fields. Intersection retains independent scopes and shared-field constraints; no flattening that loses dependency meaning.

### 4.2 Exact structural points

```uv
module Shapes
    provides
        Person Ada People Choice Selected ExactPerson
    end provides

    type Person = product name:String, age:Int end product
    end type

    type Ada: point Person =
        record name:"Ada", age:36, email:"ada@example.test" end record
    end type

    type People: point Set(Person) = set[Ada]
    end type

    type Choice = sum Found:Person, Missing:Unit end sum
    end type

    type Selected: point Choice = Found(Ada)
    end type

    type ExactPerson =
        Intersect(Person,Restricted(product end product,
            r=>keys(r)=set["name","age"]))
    end type
end module
```

"record" is the exact record point constructor; "product" always denotes the open domain constructor. Both are descriptors. This is a deliberate syntactic separation of **operations**, not value and type languages: product name:"Ada" end product remains open (not singleton); record name:"Ada" end record is exact. A field in record must evaluate to a point, including Quote(T) if a general descriptor is stored. A record field expression uses the surrounding lexical context; fields do not introduce implicit local bindings in the exact-record constructor. Duplicate decoded labels invalid; input order kept in source, structural equality ignores field order. Canonical encoding orders fields by decoded UTF-16 name.

This removes the v7 context-dependent interpretation of product (type versus value) without restoring exact/open shape modifiers. For exact record **domains** use the ordinary FieldSet type: Restricted(product end product,r=>keys(r)=names). Independent Intersect(Person,FieldSet(names)) preserves strong Kleene conjunction and can independently falsify wrong shape even if a different field check is U.

Tag(payload) constructs an exact sum point against a statically unambiguous sum domain with that label (payload belongs to corresponding type). The ordinary generic constructor Variant("label",payload) is the explicit alternative: the first argument is a statically known string label; it synthesizes the singleton tagged shape when no expected sum is present, and checks contextual payload when an expected sum is present. No arbitrary function call is inferred from a tag; ambiguous name/tag collision is invalid, use Variant. Nullary variants use Unit payload. TagIs(point,"label") produces a truth descriptor; requires an admitted sum shape and a statically resolvable literal label within that shape. Unknown label is a formation error. Tag values compare by label and payload; tags are not module-declaration identities. Old tag(p)=Tag syntax has no special rule; migrate to TagIs or not TagIs.

Finite list [p,q], set[p,q], and map p->q,... end map construct exact points. A list is ordered, a set deduplicates by structural point equality, and a map rejects duplicate actual keys (no silent overwrite). Empty forms are [], set[], and map end map. All entries must be points, not arbitrary descriptor domains. To store the description Int itself use Quote(Int). Collections may contain points of different shapes where a formed compatible domain admits them; no implicit Any. A point's complete nested structure determines its level. When a collection is used with a required typed shape, infer or check contextual domain; empty collections need a context only where a static element/key/accumulator type is required, not to construct the exact empty point.

A record literal with fields T:Quote(Int),item:5 admits the dependent Box of §2.2; replacing item with "5" refutes membership. This is not a special dependent record kind.

### 4.3 Structural recursion

Recursive descriptor references must be strictly positive beneath a constructor whose membership descends into a strict finite structural subpoint: required field, variant payload, collection element, map constituent. Intersect/Union preserve positivity but do not alone introduce descent. Reject self-universe, negative, alias and nondecreasing computation cycles; dependencies through predicates/computation cannot disguise recursive type references. Guarded mutual recursive groups within one module are finite graphs. Guarded descriptions may be empty and no scope enumerator unfolds them to generate candidate points.

Type declarations may compute points recursively just as v7 terms did. The recursive invocation must be statically recognized as strictly decreasing on an admitted finite structural argument. Track origin through match payload, strict field/collection constituent, index/entry and aliases; a mutually recursive group requires a common structural measure. A recursive family may return a point, a domain or a truth; the same termination discipline applies. Distinguish structural type recursion from computational recursion by resolved graph and occurrence/guard analysis, not declaration keyword. No arbitrary numeric recursion/asserted decreases. The concrete decidable guard/decrease algorithm is an implementation closure task; until admitted, uncertain recursion is rejected, not presumed terminating.

## 5. Logic as truth-domain algebra

### 5.1 Truth domains

A truth-domain descriptor P is a formed descriptor with a statically admitted upper shape bound of Unit (never contains a defined point other than unit). Its truth observation is:

    truthσ(P) = Mσ(unit,P)

Use Unit to denote canonical true and Never to denote canonical false. The Boolean data points true and false have domain Bool and are not truth-domain synonyms. This preserves the ability to model a Boolean field without confusing data and claims. No separate predicate declaration or separate proposition universe is needed. A condition expects a truth-domain guarantee obtained from syntax/constructor rules, a checked family summary or a structural bound; arbitrary domain membership in Unit is not assumed. The elaborator's point/domain/truth-domain requirements are formation judgments of the one algebra, not different semantic declaration sorts.

A well-formed comparison such as n>0 produces Unit for T, Never for F, or semantic U when the operation is undefined. A Restricted(Unit,x=>...) can be a truth-domain descriptor whose membership is not decided by constructing it. Empty is a defined false truth; U is absence of defined truth and is not Never. True/false literal points used as v7 predicate constants migrate to Unit/Never. Compare a Boolean point with true to obtain a truth-domain; use if P then true else false for conversion to Boolean data. A truth family can be defined with ordinary type:

```uv
module Logic
    provides
        IsPositive Within BooleanResult ClosedClaim
    end provides

    type IsPositive(n:Int) = n>0
    end type

    type Within(n:Int,limit:Int) = n>=0 and n<=limit
    end type

    type BooleanResult(n:Int): point Bool =
        if IsPositive(n) then true else false
    end type

    type ClosedClaim = Within(4,10)
    end type
end module
```

The host may select ClosedClaim for truth verification; it is not automatically an assertion.

### 5.2 Strong Kleene operations

Truth observations range over T/F/U. A logic expression normalizes to Unit, Never or U when evaluated, or may retain a symbolic truth descriptor before observation. Strong Kleene not flips T/F, preserves U. AND is F if any operand F, T if all T, otherwise U. OR is T if any operand T, F if all F, otherwise U. Implication is not P or Q; equivalence is (P implies Q) and (Q implies P).

For **defined truth-domain descriptors**, Intersect(P,Q), Union(P,Q), Difference(Unit,P) express AND, OR, NOT by ordinary membership. If a truth expression fails to produce a descriptor because its computation is semantically U, logical operators still implement Strong Kleene on truth observations (e.g. Never and U = Never; Unit or U = Unit). Do not implement this as an eager constructor that requires all descriptor arguments to be defined and thereby erases the Kleene rule. Derived logical forms are interpreted by these observation rules. General domain constructors still require formed, defined descriptor arguments. U is not an element of any domain and cannot be captured as a point or returned as false.

Resource failure, invalid admission and execution fault are not U and must not be hidden by choosing truth of another branch. All branches must be statically formed; sound evaluation may avoid irrelevant semantic U and computations only when applicable admission and completeness requirements are met. Definedness on a mandatory root assignment must be checked separately if the claim requires it.

### 5.3 Atoms

- T=S and T!=S compare normalized descriptor identity; structural point equality is its special case. Undefined operand gives U; different defined shapes can compare unequal.
- < <= > >= require exact integer points; no implicit conversion.
- p belongs to T is actual point membership; p must be a point, T a formed descriptor. not belongs to is logical negation. Do not equate p belongs to T with a domain inclusion when the left is not a point (Never is not a point). To compare broad domains use an explicit inclusion claim.
- p in S tests membership in an actual finite set/list or the keys of an actual map. not in negates. Use entries(map) for explicit entry-domain quantification. S must be a point collection; no automatic scoped enumeration.
- TagIs(p,"label") is a structural, domain-checked tag test.
- defined(e) produces Unit if evaluation of the formed expression produces a descriptor and Never if evaluation gives semantic U. For a truth-domain whose descriptor is defined but its membership may be U, use DefinedTruth(P), which observes truth(P) rather than merely the descriptor. For exact point-valued expressions defined(e) retains v7's partial-operation interpretation. DefinedTruth(P) itself returns Unit for T or F and Never for U, including U while evaluating P; it requires a formed truth-domain expression. Neither primitive converts faults, invalidity or incompleteness into Never.
- Membership in a restriction first tests base membership; a nonmember is not passed to its typed binder. Union/intersection combine memberships under strong Kleene; no implicit point projection.

### 5.4 Quantifiers and finite domains

    forall x:T where P end forall
    exists x:T where P end exists
    forall x in S where P end forall
    exists x in S where P end exists

The colon form is retained as concise notation for the complete scoped enumeration of T, semantically equivalent to iterating Members(T) with the same admission and scope requirements. It is not quantification over an arbitrary truncated sample or an unbounded theorem. The in form quantifies actual complete finite collection contents (map keys, or explicit entries(map)). Multiple binders nest left-to-right, dependent on previously bound points. Each truth body is formed even if the domain is empty. Universal combines truth observations by AND, existential by OR. Empty universal Unit; empty existential Never. A typed domain with missing scope or undefined relevant membership is not an empty domain; a domain computation that is U yields semantic U. An incomplete required scope is incomplete. An implementation may use a sound decision procedure equivalent to complete interpretation rather than materialize every point.

## 6. Pure descriptor computation

All of these operations return descriptors. A point is directly usable as an argument when a point is required; no value(p) or singleton extraction primitive is introduced.

| Operation | Formation and result |
|---|---|
| Named reference/application | Ordered typed point arguments; returns the family's descriptor, with dependent substitutions and optional inclusion/point contract |
| +, -, *, unary - | Exact integer points, exact integer result; no floating point/coercion/division |
| ++ | Two string points or compatible list points; exact concatenation |
| union, intersection, difference (infix) | Finite set points; exact extensional set construction; named Union/Intersect/Difference operate on general domains |
| projection p.field | Point record and statically known admitted field; yields that exact field point; unknown field not silently synthesized |
| p[k] | List integer index or map key with admitted sort; missing/out of range gives U; wrong sort invalid |
| cardinality(c) | String/list/set/map point; exact integer count (string UTF-16 code units) |
| keys(m), keys(r) | Map keys in their actual key domain; exact decoded record field-name set (including extra fields) |
| entries(m) | Exact set of record points with precisely key and value fields; dependent value type preserved |
| codeUnits(s), fromCodeUnits(xs) | Exact UTF-16 conversion, inverse requires 0..65535; invalid required unit value is admission failure; no ambient regex engine |
| Members(T) | Complete scoped Eσ(T), returns exact set point |
| collect | Iterate all actual finite values; nested lexical bindings, where truth-domain, exact point yield; map form yields key and value; duplicate actual map keys invalid |
| let x=e in e' | Bind a formed descriptor (not necessarily a point); lexical substitution, no mutable assignment |
| if P then A else B | Select one descriptor branch when truth T/F; condition U gives U even if both branches equal. Both branches must be formed; no unselected evaluation needed |
| match p ... end match | Statically admitted tagged point, resolved patterns/payload bindings; one unambiguous branch, arbitrary formed result descriptor; unhandled case U, duplicate/ambiguous cases invalid |
| fold(c,seed,(entry,acc)=>body) | Exact finite list/set/map point; list order, deterministic canonical order for sets/maps (map item is key/value record); seed and body are points satisfying a common admitted accumulator domain; no opaque callback |
| repeat(N,seed,(index,acc)=>body) | N exact integer point, negative U, execute N iterations with index 0..N-1; point accumulator; budget failure incomplete |

Binders in Restricted and dependent Map receive an admitted point; fold/repeat bodies have exactly two lexical parameters; other binder argument positions invalid. Type family calls do not execute external code. A family may compute a domain from points using these constructs; contextual expected result shape must be checked, not assumed. A branch returning Unit or Never is a truth-domain, not a Boolean data point.

Examples:

```uv
module Computation
    provides
        Five Incremented Family Decremented Squares Chars Keys
    end provides

    type Five = 5 end type
    type Incremented = Five+1 end type

    type Family(limit:Int) = Restricted(Int,n=>n>=0 and n<=limit)
    end type

    type Decremented = let x=5 in x-1 end type

    type Squares(xs:List(Int)): point List(Int) =
        collect list n in xs yield n*n end collect
    end type

    type Chars: point List(Int) = codeUnits("abc") end type

    type Keys = keys(record x:5, y:"ready" end record) end type
end module
```

Set/map equality and deterministic traversal must use one documented total structural order: compare constructor tag order fixed by implementation schema; integer magnitude/sign mathematically; strings/labels UTF-16; recursively compare child sequences lexicographically with length tie-break; records sort fields by decoded label; sets sort members; maps sort canonical keys; quoted descriptors compare normalized finite expression/recursive graph encodings. Source traversal order and host object identity are not admissible. Exact order/encoding schema must be versioned and pinned before implementation release; fold on sets/maps is not arbitrary nondeterministic order, and order independence of a particular library computation remains a proof obligation if required.

## 7. Refinement as ordinary type families

Refinement is not a language keyword, declaration form, fifth AST category, builtin graph algorithm or proof flag. Express the interpretation, its admissibility and coverage using ordinary descriptors and truth-domain families. The standard library may provide reusable names for these descriptions. A host-selected truth claim is distinct from its definition.

### 7.1 Scoped inclusion

For compatible complete scopes and admitted endpoints, narrowing without representation change means every scoped concrete member belongs to the abstract domain **as a scoped witness**. The scoped sets are constructed in one common carrier, so actual membership implies scope membership for an already admitted concrete candidate.

```uv
module InclusionExample
    provides
        Small Included Narrow
    end provides

    type Small = Restricted(Int,x=>x>=0 and x<=10) end type

    type Included(A:U₀,C:U₀) =
        forall c:El(C) where c belongs to El(A) end forall
    end type

    type Narrow = Included(Quote(Int),Quote(Small)) end type
end module
```

Select Narrow explicitly as a truth claim. An empty concrete domain makes coverage vacuous; separately select an inhabitation claim if nonvacuity is required. Do not infer proof outside σ.

### 7.2 General gluing/refinement

The following library illustrates the **generic** pattern. The pair domain is exact by explicit FieldSet restriction; no shape keyword. G is a descriptor over concrete/abstract pairs. Check required pair-domain admission independently in the compatible scope; on every relevant pair require a defined interpretation; for every concrete member require an abstract witness in the selected scope. In the definition below the first conjunct prevents a gluing domain with admitted extraneous points from being silently filtered away. These independent root checks matter even if a false conjunct already refutes the combined truth: only a complete admitted result is a conclusive verification verdict.

```uv
module ScopedRefinementExample
    provides
        Pair FieldSet Included Covers
    end provides

    type FieldSet(names:Set(String)) =
        Restricted(product end product,r=>keys(r)=names)
    end type

    type Pair(A:U₀,C:U₀) =
        Intersect(
            product concrete:El(C), abstract:El(A) end product,
            FieldSet(set["concrete","abstract"]))
    end type

    type Included(A:U₀,C:U₀) =
        forall c:El(C) where c belongs to El(A) end forall
    end type

    type Covers(A:U₀,C:U₀,G:U₀) =
        (forall g:El(G) where g belongs to Pair(A,C) end forall)
        and
        (forall c:El(C), a:El(A) where
            DefinedTruth((record concrete:c, abstract:a end record) belongs to El(G))
        end forall)
        and
        (forall c:El(C) where
            exists a:El(A) where
                (record concrete:c, abstract:a end record) belongs to El(G)
            end exists
        end forall)
    end type
end module
```

All three conjuncts describe scoped judgments. G must be a formed descriptor; a malformed relation point must not be converted into a well-formed domain by filtering it. For a supplied **actual relation point** S, validate S against Set(Pair(A,C)) as an actual point contract (all actual entries, including those outside the scope), then use G = Restricted(Pair(A,C),p=>p in S). Never infer actual relation membership from the filtered descriptor alone. For a functional abstraction F, define an ordinary point-producing family with result contract A on concrete inputs; the gluing descriptor is its graph. Separately require definedness/range on every admitted concrete argument and scoped coverage. Example:

```uv
import Refinement.*
module Mapping
    requires
        Refinement.Pair
        Refinement.Covers
    end requires

    provides
        Small AbstractOf Graph Claim
    end provides

    type Small = Restricted(Int,x=>x>=0 and x<=10) end type
    type AbstractOf(c:Small): point Int = c end type

    type Graph =
        Restricted(Refinement.Pair(Quote(Int),Quote(Small)),
            p=>p.abstract=AbstractOf(p.concrete))
    end type

    type Claim =
        Refinement.Covers(Quote(Int),Quote(Small),Quote(Graph))
    end type
end module
```

The annotation on AbstractOf yields its independent point contract. A scoped abstract domain might omit the actual value returned by AbstractOf; Claim would then not establish scoped coverage. No unconditional injectivity, surjectivity, behavioral substitutability, implementation totality or nonemptiness follows. A relation with multiple witnesses is legitimate, but is not a constructive unique mapping. Structural narrowing and representation changes are modeled with ordinary type families. No new root symbol magically creates a proof.

### 7.3 Actual finite refinement witnesses

The shipped Refinement library additionally provides three ordinary type families over actual point collections. These use Relation.Value(C,A), i.e. exact first=concrete, second=abstract pairs. Pair(A,C) in the scoped Covers function instead uses fields concrete and abstract; an explicit record projection converts between the representations.

- ActualIncluded(A,C,cs): every actual point in cs belongs to El(A); cs is admitted as Set(El(C)).
- Witnesses(A,C,aa,cc,g): every c in cc has an a in aa paired by g. Entries of g elsewhere are permitted; this is a subset-witness check.
- CoversActual(A,C,aa,cc,g): Witnesses plus every pair in g belongs to the actual selected endpoint sets cc and aa.

All actual entries are admitted as supplied; no finite carrier truncation of these collections. They represent exactly what was provided, not proof that the supplied set covers the implementation or that its model is complete. A functional abstraction can supply a relation graph, but functionality and totality on the selected domain must be established separately. Compatible finite model relations can be composed using Relation.Compose; witness coverage composes for matching endpoint sets. Evidence from one refinement edge is not automatically reusable for another.

### 7.4 Stronger behavioral refinement

A relation of tuples may remove outcomes for some admitted arguments while remaining a subset. That is not by itself a legal operation refinement. Operation.Refines checks exact coverage of abstract arguments by H (abstract input → concrete input), exact concrete domain coverage, admissible contracts, actual G outcome-pair correspondence (concrete → abstract), consistency of G with H, and coverage of **every** concrete outcome for every H-related abstract input. Generic actual coverage is necessary but not sufficient.

Behavior.Refines adds domain-specific simulation, initial/terminal correspondence, enabledness of abstract inputs and progress/divergence requirements. Role.ValidRefinement and Composition use these ordinary behavioral relations. A participant assignment allocates a machine and its role-refinement witness to a session participant, not a new semantic relation; they confer no special core semantics. See stdlib-reference.md and reference/behavioral-refinement.md.

### 7.5 Refinement to code and other artifacts

There is no second semantic relationship called binding, realization or conformance. The concrete endpoint may be a fully specified model or an independently acquired representation of a real artifact. A technology adapter supplies concrete observations or justifies a complete concrete model; it does not select expected abstract results or declare that refinement holds. The same inclusion, relational witness, operation or behavioral claim family then relates the endpoints. Where the concrete representation differs, provide an explicit abstraction/gluing relation and, for operations, the H input relation. A source transformation or adapter is not by itself a refinement proof.

The claim specification, artifact identity/revision, observation mapping, evidence acquisition, completeness basis, selected scope and trusted verification result are different host objects. They do not imply additional declaration categories or verifier directives in the source language. See typescript-api.md for the registration and verification lifecycle. Qualitative and empirical claims may be ordinary truth families over observed or assessed data; their evidence strength is determined independently by the verification policy, never by choosing a special declaration syntax.

## 8. Scope, evidence and artifact verification

A host profile σ supplies one common finite carrier of admissible candidate points, including explicit primitive selections, collection/depth/shape bounds and finite catalogs of quoted descriptors at used universe levels. Infinite mathematical Int still exists; profile bounds are not parts of its description. Carrier construction is independent of whether candidates happen to satisfy the user restriction. Missing necessary carrier/catalog or interrupted generation is incomplete. An explicit empty admitted universe/catalog is valid (and may give vacuity). A scope does not enumerate every mathematical descriptor.

    Eσ(T) = { p ∈ carrierσ | Mσ(p,T)=T }

Complete enumeration requires all relevant candidate judgments to be admitted and defined, or a sound equivalent method. Undefined relevant membership cannot merely be omitted. Actual Mσ does not automatically include p ∈ carrierσ; membership can admit actual points outside the scope. Mathematical equality and primitive arithmetic do not use a bounded integer range. Scope-dependent truth in a restriction may affect membership without changing descriptor identity.

Actual finite point collections contain exactly their computed entries, including points beyond carrier bounds. Do not silently truncate powersets, intermediate collections or models. A computed point may be tested explicitly as a scoped witness; it can fail that query while remaining an actual member of its type. Generic fold/repeat allow exact finite algorithms without special graph or protocol builtins.

A verifier owns scope selection, declaration/claim selection, evidence identity, trusted decisions and admission. Output must distinguish verified (relative to stated assumptions/scope or a genuine unbounded proof), refuted, not-falsified, assessed (qualitative judgment only), incomplete, invalid and execution fault. An artifact satisfying a model must be observed through a complete independently justified extraction/interpretation where applicability requires it; a type of observations is not proof of correspondence to the real artifact. A sample violating an applicable requirement falsifies it; a sample with no violation is not-falsified, not proof of universal live behavior. Proof/test cache identity incorporates semantic version, normalized claim, compatible scope, inputs/dependencies, assumptions, trusted verifier/evidence provenance. No v7 cache migration by reinterpretation.

The language is equally applicable to source, architecture, process, document, UI, data, configuration and observed quality artifacts, but observable property coverage and evidence strength are separate from expressiveness.

## 9. Modules, symbols and host boundary

A compilation/resolution consists of explicit named modules. Only type declarations are semantic members. A module can expose a symbol list:

```uv
import "./collection.uv"
module Example
    requires
        Collection.*
    end requires
    provides
        ExampleType
    end provides
    describe "A reusable model"
    type ExampleType = product name:String end product end type
end module
```

- import "path" loads a file via the host resolver; import Module.* loads source files through an explicit module-to-file index. Neither opens lexical scope. The bundle uses `.uv`. The extension does not identify a language revision. Host configuration explicitly selects the semantic revision.
- requires Module.Symbol admits access to exactly one provided declaration; requires Module.* expands to all currently provided symbols. provides lists only local names; no assignment/annotation/wildcard/re-export.
- Unique loaded module ownership, case-sensitive unique declaration names, all provides local, all requires authorized, module dependency graph acyclic. Source file import cycles may be deduped by canonical source ID if module requires graph remains acyclic; no implicit requires loading or filesystem/network fallback.
- Lexical binders shadow within explicit lexical contexts. Module-local vs imported name ambiguity is not resolved by arbitrary priority; qualified access requires authorization. A syntactic M.x is classified via resolved module/binder identity and static shape; ambiguity rejected. Core constructor/intrinsic and universe names are reserved by semantic registry; no user redefinition. Former term/predicate/refinement words are ordinary identifiers, not declaration keywords. Library-names are not special. Named tag collision uses explicit Variant.
- Ordered parameter/quantifier/generator scopes, dependent fields as §4.1. Preserve resolved symbol, binder, module identities, exact source spans (UTF-16 half-open), comments and optional describe metadata. No unconstrained source-level runtime reflection. Connectors/adapters/integration and external evidence live in separate host configuration or ordinary domain-library types; not in keyword syntax.

## 10. Surface grammar and generic registry

The supplied grammar is the complete candidate source grammar, not semantic admission. ANTLR lexer/parser can recognize calls and fields before resolution; the elaborator assigns descriptor requirements, not Type/Term/Predicate declaration categories.

- Only type ... end type defines a named semantic entity; optional inclusion contract after colon, optionally strengthened by point. Explicit module/end module and requires/provides blocks remain.
- Product/sum/record fields are comma-separated; whitespace is permitted anywhere tokens allow but is not itself a field separator. No trailing comma. Close product/sum/record with matching keyword; curly braces absent. Named exact record syntax is new. Product is never a contextual record literal.
- No separate declaration for term, predicate, refinement, gluing, abstraction, operation, constraint, law, external module or adapter. No satisfies, check/scope or shape modifiers. Existing qualified field names such as abstract, concrete, refinement are ordinary names.
- describe is the sole metadata spelling (description removed as an alias).
- No separate Literal syntax; numeric/string/Boolean data/unit/null literal points directly. Quote/El are ordinary reserved generic call names. No separate value/singleton extraction operation.
- Colon/belongs to retain typed/actual meaning vs in collection. Typed quantification is retained concise sugar. Binder argument syntax => appears only in call arguments; formation restricts it.
- Precedence high to low: postfix, unary minus, *, + - ++, set point operators union intersection difference, comparisons, not, and, or, implies, iff. Left associative arithmetic/set operators, right associative implies. Comparison and iff are binary, no unparenthesized chains; use explicit conjunction. if and let are expression forms of the lowest precedence; parenthesize when needed.
- let RHS excludes unparenthesized membership/comparison/logical expressions because bare in terminates the binding; e.g. let p=(x in xs) in ... . Conditional RHS may use arbitrary condition and a value-expression RHS per grammar. Type annotations and typed binder domains use valueExpression (syntactic precedence category, **not** a separate semantic value language); parenthesize a full expression if needed.
- Identifiers ASCII letters/underscore followed by letters/digits/underscore/subscript digits. Universe names validated semantically. Strings JSON-style escapes, including exact UTF-16 code units; no Unicode normalization. Integer decimal, negative via unary minus. Comments // and /*...*/ and whitespace retained as trivia. Decoded quoted field/pattern labels supported. Structural keywords reserved; quote keyword labels where necessary.

Core registry (all names case-sensitive; arities and legal binder bodies checked after parsing):

| Names | Form |
|---|---|
| Never, Unit, Null, Bool, Int, String, Uᵢ | Primitive domain/point/classifier |
| Quote, El | One descriptor / one descriptor-code point |
| List, Set, Map | List/Set one type; Map key and value or one-key lexical binder |
| Union, Intersect, Difference | Nonempty variadic Union/Intersect; binary Difference |
| Restricted | Base plus one-point lexical binder body returning truth-domain |
| Variant, TagIs | Label string point plus payload; point and static label string respectively |
| cardinality, keys, entries, Members, codeUnits, fromCodeUnits, defined, DefinedTruth | Unary generic operations defined above |
| fold, repeat | Three arguments, final lexical binder with two distinct names |

Variant/TagIs do not confer permission to access private source symbols. Quote/El do not execute arbitrary host code. Union/Intersect/Difference are ordinary constructor call syntax, not extra keywords. Inclusion annotations and type family bodies can contain any formed descriptor expression subject to the declared inclusion and optional point guarantee. The point token is reserved; a field label with that spelling can be quoted.

## 11. Migration from v7 and implementation boundary

This is an incompatible revision, so migrate mechanically **only where old elaboration/symbol information is available**, then recheck formation, source reachability, library obligations and canonical identity. Do not globally replace every product block, all Booleans or all type-valued references by text alone.

| Old v7 | v8 canonical transformation |
|---|---|
| type T = expression | type T = migrated expression; explicit domain vs point constructors |
| term f(args):T = expression end term | type f(args): point T' = expression' end type; preserve actual point contract, dependent capture and definedness |
| predicate P(args) = Pbody end predicate | type P(args) = migrated truth-domain expression end type |
| Predicate literal true / false | Unit / Never in truth-domain context; ordinary Bool literals unchanged |
| Literal(v) | v' when v is an exact point; Quote(T') for a descriptor formerly stored as a type-valued value |
| Type passed to Uᵢ / type-valued field or result | Quote(T') explicitly; El(q) at interpretation use; U classification and level checks preserved |
| product in type context | product with comma-separated fields, open domain retained |
| product in value context | record with comma-separated fields, exact point construction |
| tag(p)=Tag / != | TagIs(p,"Tag") / not TagIs(p,"Tag"), resolved label validation |
| Definedness of v7 term | defined(e); for a symbolic truth descriptor use DefinedTruth(P) |
| refinement with gluing predicate/type/relation | ordinary pair-domain restriction + Covers and all applicable admission claims; actual relation checked before restricted pair membership |
| refinement with abstraction term | typed point-producing family + graph restriction + Covers; retain separate result/definedness and coverage selection |
| Applicable active empirical requirement | explicit selected subject/requirement/profile association and independently acquired evidence |
| description metadata, optional comma, iff chains | describe, canonical commas, explicit parentheses/conjunction where semantics was established |

Particularly important v7 examples: Box stores Quote(Int); abstract parameter types use El(A); Collection.FieldSet remains ordinary exact-field restriction on an open product; graph and operation tuple point constructions become record; recursive protocol/role variants still use sum and guarded recursion; fold/repeat seeds and empty sets remain point computations; Session/Role wire type descriptors become explicitly quoted points and Members consumes El(q); Domain-specific Source, Architecture and Quality libraries are excluded from this candidate; migrate their uses into project-specific modules if needed. Old library field labels and binder identifiers that collide with reserved record or point tokens must be quoted (fields) or consistently renamed (binders).

The goal is no loss of the previous modeling capabilities. The v7 core and stdlib semantics beyond these changes must be revalidated rather than claimed equivalent by syntax translation. No compatibility alias for old declaration forms is accepted by the new grammar. The existing v7 parser implementation plan is not automatically valid for v8. The implementation must revise its surface AST (one declaration category, explicit record/product, rank operations, truth-domain judgments), typed object model and obligation derivation. No special cases by module/library name.

Before freezing v8:
- prototype the single-algebra descriptor representation, scope semantics, exact/static rank formation and Quote/El capture and normalization;
- define executable, decidable contextual formation/inference and guardedness rules, version the total structural order and encoding;
- generate and compile actual ANTLR lexer/parser, check ambiguity and all grammar alternatives; test roundtrip spans, malformed syntax and point/domain errors;
- complete executable formation and independent semantic parity for the ten retained libraries and five examples; validate migration of active refinement/evidence claims against the actual host implementation;
- validate the reference evaluator and complete scoped interpreter separately from any solver engine; verify sound correspondence between emitted proof obligations and host verdicts;
- declare genuine specification gaps as blockers, not silently weaken admission or add domain-specific builtin shortcuts.

## 12. Minimum semantic acceptance cases

The table describes **expected** behavior, not execution results. Small independent fixtures should exercise all rows and failure boundaries.

| Case | Expected |
|---|---|
| 5 belongs to Int; 5 belongs to 5; 6 belongs to 5 | Unit; Unit; Never |
| 5+1; Int+1 | exact point 6; invalid point operand |
| Quote(Int) belongs to U₀; Quote(5) belongs to U₀ | Unit; Unit |
| Quote(U₀) belongs to U₀ / U₁ | Never / Unit |
| El(Quote(Int)); El(Int) | Int; invalid |
| type Five = 5, used in Five+1 | valid, 6 |
| type P: Int = Int | valid reflexive inclusion; no point guarantee |
| type P: point Int = Int | invalid required point shape |
| type Positive: Int = Restricted(Int,x=>x>0) | inclusion holds; verification strength depends on the evidence |
| type P: Int = Never | vacuous inclusion; no inhabitation guarantee |
| type P: point Int = 5, carrier excluding 5 | actual membership true; no scoped truncation |
| type Bad: Int = "5" | a formed exact string point with false Int membership; if static operand constraints elsewhere require Int they fail formation; never coerce |
| type P(n:Int)=n>0 at n=-1 | Never, not an invalid definition or failed unselected assertion |
| true belongs to Bool; Unit belongs to Bool | Unit; Never |
| if true then 5 else 6 | invalid truth-domain condition; use true=true or Unit |
| Never and U; Unit or U; not U | Never; Unit; U (genuine semantic U, not operational failure) |
| Restricted(Int,x=>Never) | valid empty domain; selected inhabitation false |
| 5=Restricted(Int,x=>x=5) | not assumed equal by structural normalization |
| Missing map key | U; defined(lookup) = Never |
| Defined truth descriptor with undefined membership | defined(P)=Unit; DefinedTruth(P)=Never |
| Incomplete required scope passed to defined/DefinedTruth | incomplete, never Never |
| Product name:String and record with extra field | actual membership can be Unit; explicit FieldSet exact restriction gives Never for extra field |
| product a:5 end product vs record a:5 end record | open field domain vs exact singleton, not interchangeable |
| record T:Int end record | invalid point construction; use Quote(Int) |
| Box(T=Quote(Int), item=5) / item="5" | admitted / refuted actual membership |
| duplicate exact record labels or actual map keys | invalid, no overwriting |
| Union(Int,String) vs sum I:Int,S:String end sum | untagged union vs tagged variants |
| actual candidate Int point 3, common scope {0,1,2} | actual membership true; scoped membership false |
| actual set with computed 3 outside carrier | 3 is in that set, no truncation |
| forall x:Never where Never end forall; exists x:Never where Unit end exists | Unit; Never with admitted empty scope |
| guarded recursive sum vs direct alias cycle | formed / invalid |
| reflexive scoped refinement with graph of identity | coverage admits each scoped concrete witness in A; nonemptiness separate |
| shape-correct actual relation containing pair outside selected scope | actual pair admission still required; scope does not silently alter it |
| relation subtype removing every outcome for one admitted input | may satisfy generic inclusion; independent operation totality fails |

## 13. Review status and unresolved engineering checks

The proposal preserves the v7 intent while narrowing the source declaration system to one category. It introduces explicit Quote/El rank operations (El retained, Quote replaces ambiguous type-valued literal wrapping), exact record construction, direct singleton literal semantics, truth domains, ordinary Union/Difference constructors and generic Variant/TagIs/DefinedTruth. It introduces general inclusion annotations and retains explicit constructive point annotations, explicit host-selected refinement/verification claims, finite scope and pure generic operations.

This draft specifies the semantics of these decisions; it does not prove a metatheoretic conservativity theorem or implement a checker. Exact universe bounds, termination and normalization algorithms, typed inference/shape admission and canonical encoding need executable conformance before release. Several previously open v7 implementation tasks therefore remain. The review directory contains repeatable independent syntax recognition of the complete library and example sources, the embedded examples, syntax regression fixtures, qualified-link inventory and direct-call checks. See README.md and review/*.txt for recorded results. The checks are not actual ANTLR generation, full lexical and type/rank elaboration, execution, proof of no ambiguity or evidence of complete stdlib parity. The ANTLR tool was not available locally to run generation.

The intended end state is one single type algebra in which point descriptors are exact artifacts, domains describe alternatives, truth is a domain over unit, and refinement is an ordinary relation with verification obligations selected independently of the language's declaration system.
