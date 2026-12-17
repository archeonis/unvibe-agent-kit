# Unvibe 7 — Language reference

**Source revision:** Unvibe 7 consolidated candidate 0.2 (2026-12-17). The [core semantics](core-semantics.md) and [grammar](../Unvibe.g4) are complementary: syntactic acceptance alone is not semantic admission.

## 1. Design

Unvibe has four semantic declaration categories:

| Declaration | Denotation |
|---|---|
| type | First-class description of admissible values. |
| term | Pure, possibly dependent value-producing definition. |
| predicate | Logical property over typed terms and domains. |
| refinement | Explicit directed interpretation between concrete and abstract type values. |

Operations, relations, graphs, typestates, sessions, roles, composition, source models, architectures and quality observations are defined in ordinary libraries. The compiler does not dispatch semantic validation by library name.

The language is word-block based. Declarations and structural blocks use opening and closing keywords such as module/end module and product/end product. Parentheses are grouping and application; square brackets denote collection literals and lookup. No curly braces or statement sequencing. There are no external module declarations and no adapter-binding syntax. Their deletion does not delete the domain concepts of external system, adapter, connector, or participant from Architecture.

## 2. Source, loading and visibility

Unvibe source files use the version-independent `.uv` extension. The language version is selected explicitly in project/host configuration, independently of source filenames; this specification defines v7. No source-level version declaration is introduced.

A program consists of zero or more file imports and explicitly named modules. A user declaration must occur inside a module. The library uses one module per file for readability; the grammar permits multiple modules per file.

```text
import "./relation.uv"

module Example
    requires
        Relation.Pair
        Relation.MakePair
    end requires

    provides
        Position
        Origin
    end provides

    type Position = Relation.Pair(Int,Int)
    end type

    term Origin:Position = Relation.MakePair(Int,Int,0,0)
    end term
end module
```

- import "path" selects another source file using the host's canonical resolver. import Module.* is shorthand for loading source files that provide the named module via the resolver's explicit module-to-file index. It does not open a module into lexical scope.
- requires Module.Symbol authorizes access to a provided symbol. requires Module.* authorizes all currently provided symbols of that module. It cannot grant private access.
- provides lists local declared names; there are no type annotations, assignments, wildcards, automatic forwarding or implicit reexports in provides. The default is private.
- A loaded module name must be unique within the project resolution. Requires references must resolve to declared, authorized provided symbols. Identifiers are case-sensitive. Duplicate declared names, duplicate module ownership, inaccessible references, and circular module dependency graphs are invalid. Type-recursion rules are independent of module dependency cycles.
- Local names resolve in their module and lexical binding scope. Required names can be referenced by qualified name; unqualified imports are admitted only when uniquely resolved, not by arbitrary priority. A local name cannot silently override an ambiguous imported reference. The canonical model uses resolved identities, not strings.
- Every module is ordinary, including one that specifies a software component's abstract boundary. A host manifest can associate a specification identity with an external implementation, connector, extractor or acquisition adapter. No source token grants this binding, and pure library terms cannot call the external implementation.
- Optional describe "text" metadata (description is a compatible alias) precedes a module or declaration. Comments and whitespace are trivia; metadata does not change mathematical denotation. Preserve comments/source spans for tooling.

Resolver configuration and trust are project/host data; the language has no implicit runtime module loader or effects.

## 3. Lexical notation and blocks

Identifiers use ASCII letters/underscore followed by letters, digits, underscore or Unicode subscript digits (for U₀, U₁, ...). Strings are double-quoted, with JSON-style escapes, including UTF-16 code units encoded as Unicode escapes. Primitive types and intrinsic operation names are case-sensitive. Integer literals are decimal; unary minus is a separate operator. Comments use // or /* ... */. The grammar's structural keywords are reserved; some contextual labels (abstract, concrete, gluing, refinement, unit) are allowed as record fields, and abstract/concrete are also ordinary value binders outside the implicit refinement context.

All these structural forms have explicit closing keywords:

| Opening form | Ending |
|---|---|
| module, requires, provides | end module, end requires, end provides |
| type, term, predicate, refinement | end type, end term, end predicate, end refinement |
| product, sum, map | end product, end sum, end map |
| forall, exists, collect | end forall, end exists, end collect |
| match, case | end match, end case |
| gluing, abstraction | end gluing, end abstraction |

if P then t else u and let x=t in u are expression forms, not statement blocks. Their bodies are delimited by the enclosing expression and grammar; use parentheses when mixing them with operators. The let binding RHS is a value expression (a conditional may return a value); parenthesize a full expression if needed. No independent statement or assignment mechanism.

## 4. Types and dependent values

```text
type Box =
    exact product
        T: U₀
        value: T
    end product
end type

type NonNegative = Restricted(Int, x => x >= 0)
end type
```

Types are ordinary immutable values. U₀ classifies level-zero types, Uᵢ is itself at level i+1, and Uᵢ is cumulative. A universe-valued term in a type position interprets the returned type value; El(t) is an explicit spelling. This admits dependent parameters and fields without treating every value as a type. There is no any, Type:Type, dynamic universe index, opaque host value or unrestricted runtime reflection.

### Type constructors

| Form | Meaning |
|---|---|
| Never, Unit, Null, Bool, Int, String | Primitive domains. |
| Literal(v) | Exact singleton containing v. |
| exact product ... end product | Record with exactly the declared named fields. |
| open product ... end product | Record allowing additional fields. |
| product ... end product (type context) | Exact product shorthand. |
| sum Tag:T ... end sum | Tagged union; Unit payload for nullary tag. |
| List(T), Set(T), Map(K,V) | Finite collections. No hidden cardinality bounds. |
| Intersect(T₁,...,Tₙ) | Conjunction of type memberships, n ≥ 1. |
| Restricted(T,x=>P) | Type formed by retaining base values satisfying P. |
| recursive X . T | Guarded inductive recursive type. |
| U₀, U₁, ...; El(t) | Type-value classifier / explicit interpretation. |

A map's value type may depend on its key, written Map(K,k=>V(k)); the binder is lexical and is not an executable callback. Exact/open modifiers apply only to type products. A plain product in value context is a literal, not a declaration of fields. Names are decoded, cannot be duplicated, and dependent field evaluation follows the acyclic dependency ordering of Core §3. Every bare name in a type position must denote a well-formed type value. Parameter annotation and invocation must satisfy dependent types in order; normalizing a reference is not proof of arbitrary dependent membership.

## 5. Terms and expressions

```text
term Increment(n:Int):Literal(n+1) =
    n+1
end term

term Select(flag:Bool):U₀ =
    if flag=true then Int else String
end term
```

A term is referentially transparent and has a declared result type. A typed definition introduces a membership/definedness obligation at every admitted relevant parameter valuation. A parameterless term checks one value. A false result annotation is a refutation, not an implicit conversion or filter. No external callbacks, clock, random choice, I/O, arbitrary recursion or side effects.

- Primitive values: mathematical integers, true/false, unit, null, strings.
- Product values: product a:1, b:"x" end product. Fields may be separated by commas or whitespace. Sum values: Tag(payload), interpreted against a statically resolved sum domain. List [a,b], set set[a,b], map map a -> b, c -> d end map. The empty forms are [], set[], and map end map. Map and product duplicate keys are invalid; sets deduplicate structurally.
- Field projection t.field, index/key lookup t[k], typed name application F(x,y). Missing lookup in the correct sort gives semantic undefinedness; incorrect sort is invalid. No dynamic invocation of arbitrary function values.
- Computations: +, -, *, ++ (typed string/list concatenation), union, intersection, difference. Integer comparisons are exact. No initial division/floating-point semantics.
- Generic intrinsic spellings: cardinality(collection), keys(map), entries(map) (exact products with key/value fields), Members(T) (exact finite scoped enumeration), fold(collection,seed,(entry,acc)=>body), repeat(N,seed,(index,acc)=>body). Indices are zero-based. codeUnits(string) and fromCodeUnits(list) implement the core UTF-16 conversion. The inverse requires units 0..65535. These are generic operations, not library-name magic. Type-level constructors and intrinsics are statically checked according to core-semantics.md.
- A recursive term or predicate call must be recognized as strictly structurally decreasing on an admitted finite inductive argument. An arbitrary cycle or asserted unchecked decrease is invalid.
- The => syntax is allowed by the parser in call arguments; formation restricts it to the lexical binder positions of generic Core forms (Restricted, dependent Map, fold, repeat). It is not a first-class lambda calculus. No arbitrary predicate/function passed as a runtime value.

### Finite comprehensions and match

```text
collect set n in numbers where n>0 yield n*n end collect

collect list item in xs yield item end collect

collect map e in entries(m) yield e.key -> e.value end collect

match item
    case Some(x) then x end case
    case None(u) then 0 end case
end match
```

Comprehensions iterate exact actual finite domains. Multiple generators are nested left-to-right lexical bindings (later domains may depend on earlier ones). A pattern generator Tag(x) matches expression binds the payload on a matching tag, else yields no binding; undefined input remains undefined. List results preserve order and multiplicity; sets deduplicate; duplicate map keys fail admission. Undefined filter prevents a successful result. Match is typed, branch selection is unambiguous and partial if no branch matches.

## 6. Predicates, quantification and obligations

```text
predicate Within(n:Int,limit:Int) =
    n>=0 and n<=limit
end predicate

type Range(limit:Int) = Restricted(Int,n=>Within(n,limit))
end type

term Example:Range(10) = 4
end term
```

Predicates use the separate Prop judgment, not a first-class Bool value. Direct named predicate calls and true/false are admitted as predicates. A Bool term can be compared with true; conversion of predicate P to Bool is if P then true else false. Predicate match, predicate let, or conditional branches containing propositions elaborate through the same typed bridge, preserving undefinedness; a conditional with undefined condition is undefined, even with equal branches.

Quantifiers:

```text
forall x:T where P(x) end forall
exists x in values where P(x) end exists
```

The first enumerates the complete admitted scope for T. The second uses actual finite values; it does not intersect them with an unrelated carrier. Multiple binders are dependent lexical nesting. Empty universal is true and empty existential false, never as a replacement for incomplete enumeration.

Atoms include structural =/!=, integer < <= > >=, x in xs, x belongs to T, and their explicitly negated forms. tag(value)=Tag denotes a structural tag test with resolved tag identity, not a string or dynamically invoked function; defined(term) detects semantic undefinedness, not incomplete work or a fault. Logical not, and, or, implies, iff use Strong Kleene truth; implies is right-associative and iff is a conjunction of implications. The comparison and set/arithmetic operators bind more tightly than logical operators (highest multiplication, then + - ++, set operators, comparisons, not, and, or, implies, iff). Chained comparisons are not shorthand; write explicit conjunction.

Defining a predicate does not assert universal truth of its body. A type is a domain definition, possibly empty. To assert a closed property, declare a term of Restricted(Unit,u=>P), use a typed term with the relevant contract, declare a refinement, or explicitly select a claim through the host verification API. There is no constraint/satisfies/law syntax, scope/check declaration or hidden assertion side effect.

## 7. General refinement

```text
refinement Narrow
    abstract: Positive
    concrete: Small
    gluing
        concrete=abstract
    end gluing
end refinement
```

Endpoints are evaluated type values. The implicit lexical values concrete:C and abstract:A are bound for the gluing body; a predicate body defines the typed interpretation on pairs. Equivalently a well-formed gluing type of exact concrete/abstract pairs or an admitted finite relation value can supply that interpretation. These forms are distinguished by their static sort, not by names. A functional abstraction may instead be written:

```text
refinement Identity(A:U₀)
    abstract: A
    concrete: A
    abstraction
        concrete
    end abstraction
end refinement
```

In an abstraction body only the implicit concrete value is available, not an arbitrary abstract witness. The returned abstract value must belong to the abstract type. Shadowing implicit endpoint binders is invalid. General validity requires defined interpretation and a permitted abstract witness for every concrete member in the compatible selected scope. The separate Operation/Behavior/Role libraries strengthen coverage into their own specified preservation obligations. General refinement alone is not a proof of operation totality or implementation behavior. No dedicated inputs/actions/realization syntax is needed.

## 8. Evaluation, verification and external observations

Core semantics specifies exact actual membership, complete scoped enumeration, type normalization, equality, strong Kleene logic, dependent formation and the generic refinement calculus. Host scope/profile specifies finite carrier and type catalog; it is not part of the type's definition. An exact evaluation may admit actual values outside a scoped enumeration. An incomplete scope cannot silently truncate a required collection.

The trusted verifier owns claim selection, scope, complete admission, provenance, independent evidence and verdict distinctions. Refuted, incomplete, invalid and execution fault are distinct. Empirical sampling can falsify an applicable observation contract; no violation in a sample is not a universal proof. Source extraction observations require independent inventory and trusted implementation provenance.

External module and adapter bindings from pre-v7 source become ordinary specification modules and separate external integration configuration. A Source/Architecture model can describe an external participant, connector instance, role binding and adapter unit as typed data. Quality can describe an observation profile and accepted measurement type. These descriptions do not instantiate or execute a host adapter.

## 9. Parser / elaborator boundary

The combined ANTLR grammar recognizes a common surface expression grammar; the elaborator assigns Type/Term/Predicate sorts and validates all names, arities, constructor positions, bound variables, dependent levels, structural sorts, type admission and recursion. A successful parse never asserts membership or proves any property. In particular a syntactically valid arbitrary call or binder is still rejected if not part of an admitted definition/intrinsic. The grammar contains no domain declaration categories or special syntax for a standard library.

The `@archeonis/unvibe-language` package ships the standard library in `stdlib/` and complete modules in `examples/`. Its ANTLR parser and static linker do not implement the full elaboration described here.
