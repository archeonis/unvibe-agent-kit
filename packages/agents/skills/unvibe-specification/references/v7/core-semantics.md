# Unvibe 7 — Core Semantics

**Source revision:** Unvibe 7 consolidated candidate 0.2 (2026-12-17).

**Scope:** Semantic categories, first-class types, formation, evaluation, finite verification and general refinement. The [language reference](language.md) and [grammar](../Unvibe.g4) define surface notation. Mathematical equations and judgments in this document are not source constructs. The language package includes complete declarations in `examples/core.uv`.

## 1. Four semantic categories

| Category | Definition | A declaration denotes |
|---|---|---|
| Type | A typed description of a domain of admissible values. | A type value, possibly parameterized by earlier typed values. |
| Term | A pure expression that denotes a value when defined under an environment. | A typed value or a parameterized value-producing definition. A value may itself be a type. |
| Predicate | A proposition over terms and typed domains. | A reusable logical proposition, possibly parameterized by earlier typed values. |
| Refinement | A directed, explicitly interpreted relation between a concrete and an abstract type, with obligations establishing valid narrowing or representation. | A typed description of the endpoints and interpretation, and a derived validity obligation. |

These are the only semantic declaration categories. Modules, imports, requires/provides and metadata organize source and visibility; they are not domain semantics. The standard library has no privileged syntax or semantic capabilities. Operations, graphs, typestates, sessions, composition, architectures and quality models are ordinary definitions in that library. User libraries have the same capabilities.

**Type refinement** creates a restricted type; **a refinement declaration** relates two types. A predicate defines or tests a logical property. Declaring a type or predicate does not assert that it is inhabited or universally true. A typed term or declared refinement introduces a specific obligation; a declaration is not evidence that the obligation is satisfied.

## 2. Common semantic model

### 2.1 Environments and judgments

Γ is an ordered context of resolved definitions and lexical value/type-valued bindings. Later bindings may depend on earlier ones. ρ supplies values to free binders. σ is a host-selected profile, including a finite verification scope when needed. It is not embedded in type identity. All dependent evaluations use compatible profiles.

| Judgment | Meaning |
|---|---|
| Γ ⊢ T : Uᵢ | Well-formed type expression at universe level i. |
| Γ ⊢ t :ᶠ T | Static formation/sort relative to T; not a proof of arbitrary dependent membership. |
| Γ ⊢ p : Prop | Well-formed predicate; Prop is a syntactic sort, not a universal object type. |
| ⟦T⟧ρ,σ = τ | Type expression evaluates to a normalized type value τ. |
| ⟦t⟧ρ,σ = v | Term evaluates to a value v. |
| ⟦p⟧ρ,σ = r | Predicate evaluates to T (true), F (false) or U (undefined). |
| Mσ(v,τ) = r | Membership of actual supplied value v in τ. |
| Eσ(τ) = S | Complete scoped enumeration of τ in the agreed finite carrier. |
| C ⊑[G] A | Concrete C refines abstract A via explicit gluing G, subject to §6. |

Static formation checks binding, symbol visibility/category, arity, dependency order, universe levels, structural sorts, recursion and the admissibility of operations. It does not silently prove arbitrary refinement membership. When a judgment requires semantic evaluation, derive a check/proof obligation instead. For a type-valued parameter whose domain shape is not statically known, the only unconditional term operations are those valid for its declared classifier or type-parametric structure (equality, pass-through, collection construction, membership in the type). Projection, arithmetic and similar sort-specific operations require an admitted structural sort judgment, obtained from the declared bound or an explicit typed narrowing/match, not an unchecked universal sort. Dependent result membership and structural type equality may be discharged at admission for evaluated type arguments; formation errors and arbitrary partiality are not silently deferred. For example a term annotation can be well-formed and yet fail its value's membership claim.

### 2.2 Values and equality

Admit a disjoint, tagged algebra of exact values: unit, bool, mathematical int, UTF-16 string, null (a distinct singleton), finite labeled products, tagged sums, ordered lists, extensional sets, maps with unique keys, and normalized type values. Recursive values are finite inductively constructed instances. Refinement records are ordinary products, not proof objects.

Equality is structural: different primitive tags differ; integers compare mathematically; strings compare exact UTF-16 code units; products compare field sets and corresponding values; sums compare tag and payload; lists compare positionally; sets compare by membership; maps compare key/value pairs. Duplicate record/map keys are invalid; sets deduplicate structurally. No identity by host pointer, implicit coercion, floating point, I/O, arbitrary callbacks or cyclic host object references. Cyclic graphs are finite data containing edges/IDs.

Type-value equality compares normalized descriptions (§3.5), not an analysis carrier's member enumeration.

### 2.3 Result algebra

Keep separate:

1. Defined value or true/false predicate result.
2. Semantic undefinedness (U), e.g. a well-sorted lookup of a missing key.
3. Invalid source/admission (e.g. unknown symbol, ill-typed binding or an undefined required root valuation).
4. Incomplete computation (e.g. no required scope, interrupted enumeration, exhausted budget).
5. Execution fault (evaluator defect or malformed host result).

Resource and execution errors are never semantic U or F. Strong Kleene logic handles U only. Complete all applicable formation and relevant admission checks before conclusive formal verdicts. For a required judgment, an undefined final result on a relevant root valuation blocks a conclusive verdict; a different false instance cannot mask that failure. A defined logical expression may render a subexpression's U semantically irrelevant (§5.2). A well-formed false membership claim is a refutation, not a syntax error or a change to the value. No dependency is accepted merely because its declaration is present.

## 3. Type

### 3.1 Definition

A type denotes a domain through a generic membership interpretation. It is not identical to an enumeration. Its normalized description is a first-class semantic value. Where its predicate contains scope-dependent quantification, its interpreted membership can depend on σ without altering that description's identity. No promise of effectively enumerable unbounded denotations is made.

A type of tuples can describe a relation. A type whose elements are relation values can describe a family of operations or models. Both are ordinary types; no Operation or Model type kind is built into Core.

### 3.2 First-class types: cumulative stratified universes

Adopt U₀, U₁, U₂, …, where Uᵢ classifies well-formed closed type values whose least level is at most i. Ordinary Int, String, Bool, Null, Unit and Never have level 0. Uᵢ has level i+1. Therefore Uᵢ belongs to Uᵢ₊₁ but not Uᵢ. No Type : Type, no universal any and no unrestricted self-reference.

A compound type's level is bounded by the maximum level of its constituent domain types, including statically declared level bounds of dependent fields, and recursive definitions. Restricted inherits the base type level; its defining predicates may use higher-level arguments so long as formation/evaluation remains stratified and acyclic. For a literal/singleton description, the level must cover the complete structural value (including type values in nested products/sums/collections); a type value of level j requires level j+1 when used as a contained value. A dependent descriptor uses the least statically established level bound for its entire dependent family; a concrete instantiation may normalize to a lower-level descriptor if its normalized constituents justify it. No type can gain its own membership by recursive universe classification. Cumulativity reuses the same type value when classified at a higher level; it does not change its identity.

Levels are nonnegative, statically known integers. Static level parameters are allowed only after elaboration to concrete levels. No unrestricted quantification over levels or dynamically escalating level. A type-valued term declares a universe bound for its result; every branch must respect it.

For a well-formed term t with universe-valued type Uᵢ, using it in a type position interprets its returned type value (written El(t) when clarification is necessary). This is a general type/term bridge, not a domain-specific primitive. A type declaration is a named type-valued definition, possibly with typed parameters; a term returning a universe can produce the same type value.

    type Pair(A : U₀, B : U₀) =
        exact product first : A, second : B end product
    end type

    term Identity(A : U₀, x : A) : A = x
    end term

    term SelectType(flag : Bool) : U₀ =
        if flag = true then Int else String
    end term

    type Box =
        exact product
            T : U₀
            value : T
        end product
    end type

Box has level 1, because U₀ has level 1. A Box with fields T=Int, value=17 admits that value; T=Int, value="17" does not. Type arguments are immutable ordinary semantic values, not strings, opaque host objects, source ASTs or unchecked solver results. No source reflection/dynamic parsing primitive.

A type term need not be among the finite catalog of enumerated type values to be classified or passed as an explicitly supplied argument. Scoped quantification over a universe of types uses an explicitly declared finite catalog (§7); it is not enumeration of all syntactic type definitions.

### 3.3 Primitive type constructors

For a defined actual value v, the following are the normative membership descriptions. Dependent constituent type/term expressions are evaluated in their lexical environment. Wrong ordinary value tag, wrong required product shape, and an absent required field give false membership, not an undefined projection. A malformed supplied value (e.g. duplicate record keys) is invalid before membership.

| Constructor | Membership |
|---|---|
| Never | Always F. |
| Unit, Null, Bool, Int, String | T for the corresponding primitive tag. Int includes every mathematical integer; scope is not a type restriction. |
| Literal(w) | Structural equality with evaluated w. |
| ExactProduct(fields) | Record with exactly the declared keys; each field belongs to its dependent declared type. |
| OpenProduct(fields) | Record containing every declared field; each declared field belongs to its type. Extra fields are ordinary values but not implicit named binders. |
| Sum(tag ↦ type) | Tagged value with declared tag and payload belonging to its corresponding type. Unit may encode a nullary variant. |
| List(T) | Finite ordered list; all entries belong to T. |
| Set(T) | Finite set; all structurally distinct entries belong to T. |
| Map(K,V) | Finite map with unique structural keys; each key belongs to K and associated value belongs to V (possibly dependent on key). |
| Intersect(T₁,…,Tₙ), n≥1 | Conjunction of all constituent memberships on the same v, without projection or conversion. |
| Restricted(T, x ↦ P) | Guarded base membership and defining predicate P(v); see below. |
| Recursive(α,Tbody) | Least inductive solution of a guarded structural type equation. |
| Uᵢ | Universe classifier from §3.2. |
| El(t) | Interpret the evaluated universe-valued term as a type and apply membership. |

List/set/map types have no implicit declared size bounds. Specify those with Restricted and ordinary cardinality predicates. Result is a tagged sum. Record as a dynamically keyed collection is a String-keyed map; fixed/open products retain their distinct shape semantics. Relation is constructed from product and set/refinement.

Dependent products: field dependencies must be acyclic; validate names and evaluate in a deterministic dependency-first order (canonical decoded-name tie-break for independent fields). Bind admitted previous field values when evaluating later types. Reject duplicates and cycles. An absent/false required field gives F. If a necessary earlier membership is U, its dependent checks are U, but independent false conjuncts still determine F by strong Kleene semantics. A type whose fields cannot be simultaneously satisfied may be empty; its formation is not automatically invalid.

Restricted(T,P) first tests Mσ(v,T). If F, return F without evaluating P on a nonmember of its typed domain. If U, return U. If T, evaluate P(v). This is a typed guard, not an arbitrary predicate short-circuit convention. For all defined admitted base values this is ordinary set comprehension. A type constructor has no proof-acceptance side effect.

**Design choice:** keep both product shapes. Exact shape is the recommended/default v7 shorthand; open shape is explicit. Preserve the v6.25 meaning of previously open products during migration rather than silently making them exact. This general mechanism replaces the special exact four-slot operation tuple.

### 3.4 Guarded recursion

Admit inductive structural recursion. Recursive type references must be strictly positive beneath a constructor whose membership descends into a strict finite subvalue (field, variant payload, collection element or map constituent). Guarded mutually recursive type groups may be elaborated as simultaneous inductive definitions inside one owning module with the same rule for every recursive path. Reject alias cycles, negative self occurrences, universe self-containment and recursive occurrences in nondecreasing type computations/predicates. A guarded recursive type with no base member may be empty. No arbitrary recursive type families. Recursive type descriptors used in scoped enumeration are not unfolded to create candidates; the finite carrier is generated independently and membership descends on each finite candidate. Model cycles are finite graph references, not recursive evaluator calls.

### 3.5 Identity and equivalence

Encode normalized type constructors, captured typed arguments, lexical dependent bodies (only free captured values, canonical binders and resolved definition dependencies), and least universe level. Normalize transparent aliases and alpha-renamed binders; use dependency-aware field ordering. Recursive groups use a finite canonical definition graph, not infinite unfolding. Include relevant semantic version/dependencies; exclude comments, source paths and verifier results. No attempt to normalize arbitrary mathematical logical equivalence.

Structural type equality compares normalized descriptions. Extensional equality is an explicit predicate over domains, e.g.:

    ExtEq(A,B) = forall v in Members(A) . v in Members(B)
                 and forall v in Members(B) . v in Members(A)

This is equivalence in the selected scope, not unrestricted mathematical type equality. Int and Restricted(Int,x=>x=x) can share scoped members without equal normalized type values.

## 4. Term

### 4.1 Definition and named terms

A term is a pure, referentially transparent value expression with explicit lexical bindings. Its result is uniquely determined under a fixed profile/environment when defined. It may be semantically partial. It cannot execute external effects. Data, type values, models and relations are values of the same term category.

    term f(x : A, y : B(x)) : C(x,y) = e
    end term

Derive the validity claim: for every scoped admitted argument assignment (x,y), e is defined and its actual value belongs to C(x,y). For a parameterless term there is one empty argument assignment; this checks its returned value. Do not require every parameter domain to be inhabited. Static structural compatibility is not proof of dependent membership. Evaluate the body without assuming its return contract to establish the contract itself.

Call arguments must satisfy their declared types in order; actual arguments and results can lie outside the finite enumerated carrier if exact membership permits them. A false result annotation is a refuted membership obligation, not a coercion/filter. An invalid required contract cannot be assumed true by its callers; distinguish local conditional proof from current acceptance. Nondeterminism is represented by a relation or set value, not by a term returning an arbitrary different value for the same valuation.

### 4.2 Expression inventory

All forms have generic formation, evaluation, definedness and identity. The following is the initial semantic inventory; the concrete grammar may derive several surface forms from one core descriptor.

| Form | Rule |
|---|---|
| Literals, references, type construction | Exact tagged values, resolved lexical bindings and normalized type descriptions. |
| Product, sum, list, set, map construction | Evaluate constituent terms, construct immutable values. Duplicate record/map keys invalid; set deduplication exact. |
| Projection/index/key lookup | Present field/index/key yields value. Well-sorted missing lookup yields U; wrong static sort invalid. List index zero-based nonnegative. |
| Integer arithmetic | +, −, × with exact mathematical integers. Division is not a required initial primitive; any later division must specify zero and rounding semantics. |
| Strings/lists | Exact concatenation and length; strings use UTF-16 unit length, lists use entry count. String→UTF-16 code-unit list (codeUnits) and validated inverse fromCodeUnits (0..65535) support derived string algorithms. No ambient regex engine. |
| Cardinality and collection entries | Exact finite cardinality, map keys/entries and typed product selection. Do not introduce an untyped heterogeneous record-value escape; typed traversal may use an explicit sum/descriptor. |
| Set operations | Union, intersection, difference, membership-preserving structural set construction; derive via finite comprehensions, insertion or fold when possible. |
| Named term/predicate application | Evaluate args, validate dependent parameter domains, evaluate the lexically resolved definition; predicate result is not automatically a Bool term. |
| Let / finite pattern match | Evaluate bound value; extend environment. Select one unambiguous alternative; unhandled well-sorted match yields U, invalid pattern/ambiguity is a formation error. |
| If(P,t₁,t₂) | If P=T compute t₁; if F compute t₂; if U return U. Fault/incomplete propagates. No evaluation of unselected branch. |
| Finite comprehension/map/filter | Enumerate actual entries completely; for lists preserve ordered multiplicity, for sets deduplicate. A U filter predicate makes result U, not a partially filtered successful set. No implicit map key collision policy. |
| Members(T) | Exact complete scoped Eσ(T); requires an admitted finite scope; no truncated result. |
| Generic fold, repeat, guarded recursion | See §4.3. |
| Boolean extraction | Compare a Bool term with true to obtain predicate; turn P into a Bool term via If(P,true,false). U and incomplete never become false. |

Named terms and predicates are first-order definitions with typed/type-valued parameters. Their definitions are not arbitrary first-class function/predicate values in initial Core. Higher-order abstract contracts can be represented as type values or sets of relation tuples. A fold body has lexical binders, not an opaque host callback. An unrestricted first-class function calculus is not required for the proposed library derivations; increase generic expressiveness only when a bootstrap counterexample demonstrates a need.

### 4.3 Termination discipline

Use three general mechanisms.

1. Fold over a provided finite collection with typed accumulator, initial value and lexical binder body. Lists use list order; sets/maps use a specified deterministic canonical enumeration. Order-independence is a property of the derived operation when required, not assumed for an arbitrary fold.
2. Repeat(N,seed,body): compute exactly N iterations with typed accumulator and iteration index for defined nonnegative integer N. Negative N is semantic U for this partial primitive. Stop early only when equivalent results are established.
3. Structural recursive definitions on a designated finite inductive argument. Each recursive call must be recognized as decreasing by strict structural subvalue under a decidable elaboration. Mutual recursion is allowed only with a common decreasing structural measure admitted by this rule. Reject recursion relying solely on an unproved assertion of decrease. Reject other cyclic definitions.

Termination of the computation does not establish type membership of its result. Budget exhaustion remains incomplete even if theoretical termination holds. Finite monotone fixed points are derived terms, e.g. positive transitive closure over V×V stabilizes within |V|² strict additions and greatest simulation over finite G within |G| strict removals. Libraries define their updates and prove sufficient bounds. The kernel has no special graph fixed point or protocol decisions in evaluation.

## 5. Predicate

### 5.1 Definition

A predicate is a pure logical proposition over typed terms and domains. Its semantic range is T/F/U; U is absence of defined truth, not a low-confidence measurement or resource interruption. After applicable admission, a defined predicate has ordinary Boolean truth. Named predicate:

    predicate P(x : A, y : B(x)) = body
    end predicate

Derive well-formedness/definedness on admitted parameter assignments, not universal truth of P. A predicate can be valid and always false. A universal property must be selected as a claim or expressed by membership in a type that requires it.

Predicates do not know whether values came from a formal model, simulation, source extractor or live experiment. Acquisition and proof/evidence strength are host concerns.

### 5.2 Logical operators

Adopt Strong Kleene semantics. Not(T)=F, Not(F)=T, Not(U)=U.

| AND | T | F | U |
|---|---|---|---|
| T | T | F | U |
| F | F | F | F |
| U | U | F | U |

| OR | T | F | U |
|---|---|---|---|
| T | T | T | T |
| F | T | F | U |
| U | T | U | U |

Implies(P,Q) means Not(P) OR Q. Equivalence is conjunction of both implications. Logical semantics is independent of operand evaluation order. Eager or short-circuit decisions are permitted only when they preserve defined truth and applicable admission; execution faults and incomplete work are not U. An explicit selected branch of a term or the guarded Restricted membership rule is semantically distinct from an arbitrary implication.

### 5.3 Atoms and quantification

| Form | Rule |
|---|---|
| True / False | T/F. |
| Equality / inequality | Structural equality/negation; U on an undefined operand. Defined different value tags compare unequal. |
| Integer order | Exact integer comparisons; no coercion. |
| t belongs to T | Mσ(v,τ) for evaluated operands. |
| t in S | Exact structural membership in actual finite S (list entries, set members, explicit map key/entry selection). |
| Shape/tag test | Defined test of decoded label/tag/record shape on a well-formed value; no universal any. |
| defined(t) | T if the well-formed term is defined, F on semantic U. Never converts incomplete, invalid typing/admission or faults into F. |
| forall x : T . P, exists x : T . P | Quantify over complete Eσ(T). Dependent binders evaluate next domain from earlier assignments. |
| forall x in S . P, exists x in S . P | Quantify over all actual finite collection entries, not intersection with carrier. |
| Named predicate call | Typed dependent argument checks and lexical body evaluation. |

Combine universal body results by strong Kleene AND, existential results by OR. Empty universal T, empty existential F. Undefined domain gives U; incomplete/missing required domain never means empty. Do not assert conclusive completeness of an interrupted enumeration. A sound equivalent solver can avoid unnecessary enumeration while preserving applicable admission. During checks of declaration-definedness or typed term validity each relevant root valuation must itself be admissible; one refuted membership cannot hide a different undefined required valuation.

A relation is tested by membership of a tuple in a type or explicit collection. A required relation alias is an explicit dependency term/type and existential binding with equality of selected slots; no special operation-call predicate or execution is needed.

### 5.4 Definition versus authored claim

    type Positive = Restricted(Int, x => x > 0)
    end type
    predicate IsPositive(x:Int) = x > 0
    end predicate
    term Example : Positive = 3
    end term

The first defines a domain, the second names a proposition, the third introduces an actual membership obligation. Replacing 3 with −1 refutes that obligation; the definition does not change/filter the candidate. A type Restricted(Int,x=>false) is a valid empty type.

To assert a closed proposition P, select it in the host proof API or declare a unit term of Restricted(Unit,u=>P). The unit annotation introduces exactly the membership claim, without a new assertion keyword, law or proof-object semantics. No constraint/satisfies construct is needed.

## 6. Refinement

### 6.1 Definition and orientation

C ⊑[G] A: concrete type C refines abstract type A through explicit typed interpretation G from concrete to abstract values. Endpoints are type values and need not have the same representation. Its gluing pair domain is:

    Pair(C,A) = ExactProduct { concrete:C, abstract:A }

An explicit gluing predicate G(c,a) elaborates to a restricted pair type. An ordinary relation type of such pairs or an actual finite relation value can denote an equivalent interpretation. All reduce to membership of (c,a). An abstraction term f(c) denotes G(c,a) iff f(c)=a, with definedness and abstract result-membership obligations. No implicit field/tag/label correspondence.

A named refinement declaration is a typed semantic record/description of the endpoints and interpretation (including resolved typed dependent body as needed). For fixed A and C, the interpretation itself can be represented as a normalized type value G describing permitted pairs, so a first-class record can contain the endpoint and relation type values: no predicate-function value or proof certificate is needed. A finite relation value is represented by restricting Pair(C,A) to actual membership in that value. It may be parameterized by earlier typed values. It has no proof verdict in its identity. It is not a new domain-specific proof engine or a procedure that converts implementation values.

### 6.2 Validity

Under compatible σ define Cσ=Eσ(C), Aσ=Eσ(A). For admitted pairs, Gσ(c,a) denotes truth of interpretation. Generic validity consists of:

1. Endpoints and interpretation are well-formed, and relevant relation membership is defined. A supplied relation of typed pairs must actually meet its declared pair contract; do not silently filter invalid pairs to manufacture validity.
2. **Concrete coverage:** for every c∈Cσ there exists a∈Aσ with Gσ(c,a)=T.
3. For an explicit abstraction term f, for every c∈Cσ, f(c) is defined and f(c)∈Aσ. Its induced gluing is the functional graph of f. Equivalent direct coverage/f-typing proofs are permitted.
4. No automatic surjectivity, injectivity, non-emptiness, constructiveness, operation totality or application-specific property claim.

Coverage is small deliberately: the abstract domain must express the permitted contract/model values. The mapping is part of the authored contract: validity does not assert that every other interpretation, client observation or operation on the concrete values is preserved. An arbitrary mapping between data representations is not proof of application-specific preservation. A refinement can be relational/many-to-many; existence of an abstract witness is not proof of a concrete conversion algorithm. An empty C can satisfy coverage vacuously; a required realization must also satisfy the applicable explicit non-vacuity and contract obligations.

Identity interpretation G(c,a) ≡ c=a yields precisely Cσ⊆Aσ. Ordinary narrower same-representation types use this interpretation. An explicit representation mapping is required when the shapes differ.

Examples (scoped admitted domains shown):

    A = integers 0..10
    C = integers 0..4
    G(c,a) = c=a
    result: valid scoped refinement, not surjective.

    A = integer percentages 0..100
    C = integer tenths of a percent 0..1000
    G(c,a) = c=10*a
    result: refuted at concrete c=1 (no abstract witness).

An alternative concrete type restricts C to multiples of 10, or an alternative abstract type admits fractional values by an explicit rational representation. Refinement does not invent rounding. Scope exclusion of a required witness can refute the bounded claim without proving an unbounded defect.

### 6.3 Composition

For C⊑[G]B and B⊑[H]A with compatible scopes, admitted intermediate domain and assumptions:

    J(c,a) = exists b : B . G(c,b) and H(b,a)

Then C⊑[J]A follows by the two coverage premises: the first witness is in the domain of the second. Reflexivity uses identity. Functional abstractions compose as terms with definedness and range checks. Preserve each declared adjacent interpretation and proof provenance. No unconditional composition across different scopes/assumptions or sampled evidence. Application-specific refinement predicates must also hold where selected; coverage composition does not automatically prove every stronger library contract.

### 6.4 Higher-level model contracts

A subtype of relation tuples can remove all outcomes for some input. That is valid tuple inclusion but may be an invalid operation implementation. The operation must itself be a member of a type of admissible operation relations.

With independent argument domain D and result relation R:

    Total(D,R) =
        forall d in D . exists r in R . arguments(r)=d

For structure-changing operation refinement, define a library type of refinement records (abstract and concrete contract values, H maps arguments, G maps results), restricted by:

    forall a in D_A . exists c in D_C . H(a,c)
    forall c in D_C . exists a in D_A . H(a,c)
    forall a in D_A, c in D_C .
        H(a,c) implies
            (exists r in R_C . arguments(r)=c)
    forall a in D_A, c in D_C, r in R_C .
        (H(a,c) and arguments(r)=c) implies
            (exists s in R_A .
                 arguments(s)=a and G(r,s))

Also require typed mappings, explicit applicable context/result agreement and non-vacuity; all concrete tuples must be covered by the admitted concrete argument domain. This preserves existing operation input and outcome obligations, unlike plain inclusion. It does not require every abstract nondeterministic output to remain possible.

The behavioral library similarly defines a contract type over model/refinement records, with greatest weak simulation within gluing, explicit typed action mapping, initial/terminal correspondence, abstract offered input availability, receptiveness and applicable progress/absence of silent divergence. These are ordinary library predicates over complete typed LTS values; validating membership of the record is a normal claim. A behavioral mapping satisfying only base coverage is not proof of these properties. Preserve v6.25 specific obligations and demonstrate parity through the bootstrap gates.

## 7. Exact evaluation and finite scope

### 7.1 Finite carrier

A host scoped profile fixes one common immutable finite carrier Uσ of ordinary structural values, including finite primitive choices/ranges, field/tag universe, shape/collection/depth bounds, and explicitly admitted catalogs of type values at used universe levels. It may supply the exact finite set directly or specify its reproducible complete construction. Candidate universe generation is independent of truth of user refinement predicates. Validate its identity and completeness for the stated scope; promised generation interrupted is incomplete, not a new smaller scope. A catalog of type values is not exhaustive of all mathematical types. An omitted required catalog is incomplete; an explicitly empty declared catalog/domain is valid and may create vacuity.

    Eσ(τ) = { v ∈ Uσ | Mσ(v,τ)=T }

Evaluate every applicable carrier candidate or use a sound semantically equivalent method. Structural sort filters may avoid irrelevant candidates but do not change the result. Undefined membership on a relevant candidate makes complete enumeration inadmissible; never silently exclude it. Interrupted evaluation is incomplete. Typed quantifiers and refinement witnesses use Eσ. Host explicit query restrictions may narrow selected declared binders, not silently narrow intrinsic validity, refinement coverage or existential witnesses. Scope and restriction enter proof identity. No per-type inconsistent carrier or hidden carrier expansion.

### 7.2 Actual membership versus scoped witness

Mσ does not automatically add v∈Uσ. Scoped membership is a distinct derived claim v∈Eσ(τ). A membership query explicitly selects which is required. Named term/predicate calls use actual member checks for argument/result contracts. A scoped term validity proof enumerates admitted arguments and checks actual result membership; a claim that the result must also be an admitted *scoped witness* explicitly checks scoped membership.

With integer candidates {0,1,2}, actual 3 belongs to Int, but 3∉Eσ(Int). Successor(2)=3 is a defined well-typed result; the complete scoped relation of successor tuples may lack the necessary witness at the upper boundary. Distinguish that bounded result from unbounded failure.

An exact concrete profile may omit Uσ if the evaluated type/predicate and transitive definitions avoid scoped enumeration and typed quantifiers, or provide a separately sound method/profile for them. Actual finite collection quantifiers are exact even without Uσ. Missing necessary scoped domain is incomplete, not false. Stable type identity does not imply membership is scope-independent if the definition includes scope-dependent quantification.

### 7.3 Exact finite collections

Once a finite term S is defined, `x in S` ranges over all entries, including exact computed values not independently enumerated in Uσ. Do not truncate a computed graph or collection to carrier's size/depth cap; the scope can restrict the *source models* being quantified, not secretly prune an exact derived model. A subsequent scoped witness query can still exclude that derived value; report that explicitly.

Define Power(S) as a pure derived fold over S starting from {empty set}, adding for each x both old subsets and subsets union {x}. This returns all 2^|S| distinct subsets or incomplete. Quantification over Power(S) is an exact enumeration of a given collection's subsets, not the scoped Eσ(Set(T)) with arbitrary carrier collection bounds. This distinction enables complete finite graph/subrelation algorithms without a special-purpose primitive or implicit carrier enlargement.

## 8. Formal verification and evidence

| Claim form | Derived obligation |
|---|---|
| Type validity | Well-formed descriptor and applicable dependent definedness; no universal inhabitation requirement. |
| Term validity | All relevant scoped parameter assignments yield a defined actual value in the declared dependent result type. |
| Predicate validity | Defined well-formed predicate truth on admitted arguments, not universally T. |
| Explicit predicate truth | Selected closed/quantified claim evaluates T. |
| Actual or scoped membership | Mσ(v,τ)=T or v∈Eσ(τ), respectively. |
| Inhabitation | An admitted value exists in the selected domain. |
| Refinement validity | Admissibility and concrete coverage; functional abstraction check if applicable; separate selected library model-contract membership. |

Type/term/predicate/refinement declarations do not establish unchecked truth. Explicit imported contract assumptions allow conditional local proof; current dependency/realization acceptance remains separate and cannot be bypassed. Empty universal domains do not discharge separately required non-vacuity. Proof requests and versioned managed selections are host mechanisms, not source check syntax. Default selection derives typed term and declared refinement obligations plus applicable formation; no domain-specific name matching or implicit activation from importing a reusable definition.

Keep verified/refuted/incomplete formal verdicts separate from invalid admission and execution fault. Include normalized claim, compatible scope/profile, relevant bindings/assumptions/dependency identities, complete admission and appropriate evidence (witness, counterexample, exhaustion or sound solver evidence), current verifier identity/trust and semantic version. Preserve trusted-verifier policy, proof-as-code and runner-independent discovery. No observation execution at discovery. New canonical/semantic version invalidates obsolete v6.25 proof cache keys; no implicit evidence upgrade.

### 8.1 Observations

Actual observation membership has exactly the same mathematical meaning as any other value membership. A valid observed violation falsifies its applicable observation requirement; a completed sample with no violation is not-falsified, not proof of all possible live behavior. An exact finite model proof is about that model under its assumptions, not about completeness of extraction or correspondence to a real system.

No separate constraint/satisfies AST. Source can use ordinary typed requirement/profile records associating subject and acceptable observation type. The versioned project verification selection explicitly lists mandatory subject/requirement/profile bindings. It must preserve every former active attachment when migrating, including module-level and applicable abstract-to-concrete obligations; missing binding remains open. Actual evidence must match the subject/version, requirement and experiment/profile. Importing a reusable predicate never activates an experiment. Formal refinement cannot discharge empirical evidence. The exact mandatory selection schema is a subsequent host-contract task; not a fifth semantic category.

## 9. Representative derived constructs

### 9.1 Relation and operation

    type Tuple(A:U₀,B:U₀) = exact product input:A, output:B end product
    end type
    type Relation(A:U₀,B:U₀) = Set(Tuple(A,B))
    end type

    type IncStep = Restricted(
        Tuple(Int,Int),
        t => t.output=t.input+1
    )
    end type

IncStep is the type of admissible step tuples. Members(IncStep) returns the full scoped relation value, subject to the explicitly defined tuple carrier. Relation(Int,Int) is a type of relation values. A predicate Functional(r) tests that pairs agreeing on input agree on output. An operation family also requiring Total uses an input domain specified independently of the actual relation. A correct constructive term can compute an exact result outside scope; scoped totality must be checked separately. No domain-specific AST.

### 9.2 A type of model values

    type Machine = exact product
        nodes   : Set(Int)
        initial : Set(Int)
        edges   : Set(Tuple(Int,Int))
    end product
    end type

    predicate GraphIntegrity(m:Machine) =
        (forall s in m.initial where s in m.nodes end forall)
        and (forall e in m.edges where
                 e.input in m.nodes and e.output in m.nodes end forall)
    end predicate

    type AdmissibleMachine = Restricted(Machine, m=>GraphIntegrity(m))
    end type

Machine is a type of machine values; AdmissibleMachine is a restricted type of those values. An explicitly constructed machine annotated AdmissibleMachine generates a membership obligation; invalid edges do not disappear from the candidate by choosing its annotation. This is intentionally abbreviated, not the full typestate semantics. Full Behavior/Session/Composition must use complete typed transitions, mappings and applicable obligations.

A design tactic can likewise be a relation type over before/after model values, with transformation and preservation predicates; a deterministic realization is a typed term computing the new model. No domain-specific design engine.

## 10. Hand-checkable reference cases

These are expected judgments, not test execution results. They are minimum independent fixtures for the bootstrap.

| Case | Expected |
|---|---|
| Int : U₀ and U₀ : U₁; U₀ : U₀ | First two classifier memberships true; last false/rejected as a type formation claim. |
| Box(T=Int,value=5) | belongs to Box. |
| Box(T=Int,value="5") | false membership. |
| Restricted(Int,x⇒false) | valid empty type; scoped inhabitation false. |
| term Example : Positive = −1 | refuted result-membership, not syntax error. |
| IsPositive(−1) | F; definition can be valid. |
| Scope integer candidates {0,1,2}; actual 3 in Int | Mσ=T and scoped membership F. |
| ∀ x:Never . false and ∃ x:Never . true | T and F respectively. |
| F and U; T or U; not U | F, T, U with applicable admission. |
| Interrupted/missing domain computation | incomplete, never an empty domain. |
| ExactProduct{x:Int} and record {x=1,y=2} | F; corresponding OpenProduct membership T. |
| S={0,1,2}; Power(S) | exactly eight subsets, irrespective of ambient collection cap. |
| Int and Restricted(Int,x⇒x=x) | scoped domains extensionally equal; distinct descriptions possible. |
| Relation {(0,0)} on independently declared input {0,1} | Functional true; Total false. |
| C={0,1}, A={0,1,2}, Id | valid scoped coverage, not surjective. |
| C={0,1}, A={0}, Id | refuted at concrete 1. |
| C=Never, arbitrary well-formed A, gluing false | coverage vacuously true, concrete inhabitation false. |
| Two compatible coverage refinements | composition has coverage by existential intermediate witness. |
| Positive closure E={(1,2),(2,3)} | {(1,2),(2,3),(1,3)}; no zero-length self-pairs. |
| Positive closure E={(1,2),(2,1)} | includes both self-pairs; graph cycles do not imply evaluator recursion. |
| One valid successful sample membership | true for that sample, no universal live-system compliance established. |

## 11. Source/linking, identity and architecture

Retain v6.25 mandatory module ownership, explicit symbol-only requires/provides and wildcard expansion, source import not lexical activation, no globals, implicit re-export or module cycles. Type, term, predicate and refinement references are category/visibility checked. Type-valued term evaluation cannot introduce undeclared semantic module dependencies. There is only one module form. No external module declaration or adapter binding syntax is admitted. External implementation identities, connectors, adapters and acquisition configuration belong to ordinary library data or versioned host integration manifests; pure term evaluation cannot execute them.

Elaborated canonical model has the four declaration categories, type/term/predicate expression descriptors, universe levels, lexical bindings and dependent parameters, type-value descriptors, dependency identities and normalized refinement records. Domain-library definitions use ordinary source modules; no special AST for their names. Exact canonical encoding/hash schema is separately specified. Reference Language owns generic interpretation. Logical, behavioral, conformance and observation plugins are decision/acquisition mechanisms; optimized routes must be equivalent to admitted ordinary library expressions. A plugin cannot override the meaning of a keyword or inject arbitrary predicate truth.

## 12. Design closure and limitations

Decisions introduced in this draft within the jointly approved four-category architecture:

- Cumulative level-stratified first-class type values, static levels and finite host catalogs for scoped quantification.
- Structural type-value equality distinct from extensional domain equivalence.
- Exact and open dependent product shapes; exact as recommended v7 shorthand.
- Typed first-order pure named terms/predicates and generic structural recursion/fold/repeat; no unrestricted first-class function/predicate callbacks.
- Strong Kleene definedness and separation of semantic partiality, invalidity, resource failure and evidence.
- Common scoped enumeration plus exact actual membership/finite collection interpretation, including explicit powerset domains.
- Generic concrete coverage through typed gluing, with stronger operation/protocol requirements in model-contract family membership.
- Typed term and declared refinement obligations; mandatory observed requirements selected through explicit host association rather than special constraint/satisfies syntax.

The four semantic categories and proposed common judgments are specified here. Candidate concrete grammar and ordinary-source library drafts are included in this consolidated package. Decidable elaborator rules/diagnostics (including guardedness), machine-readable scope generator/host contracts, canonical byte schema, executable library interpretation, ANTLR generation, closed-regex parity and independent executable equivalence fixtures remain. The full v6.25 session projection/composition, all refinement obligations and evidence associations are **not** claimed proven equivalent by this design alone. Demonstrate D1–D9 of the decomposition before freezing the frontend. Revisit the generic operation inventory only if bootstrap exposes a demonstrable generic expressiveness gap; no domain-specific special case in Core.

This document does not modify the v6.25 packages or claim a completed v7 implementation. Independent parser-rule recognition and finite-model equation reviews are included separately; no actual ANTLR-generated parser, type checker, Unvibe interpreter or verifier implementation was tested.
