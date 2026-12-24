# Unvibe language reference

Use this guide to write `.uv` source. The semantic reference and combined grammar define the language. [Semantics](semantics.md) · [Grammar](https://github.com/archeonis/unvibe-agent-kit/blob/main/packages/language/grammar/Unvibe.g4)

## Type declarations

```uv
module Example
    provides
        Account Balance AccountPoint AccountValid Increase Contract
    end provides

    type Balance: Int = Restricted(Int,n=>n>=0) end type

    type Account = product
        id:String,
        balance:Balance
    end product end type

    type AccountPoint: point Account =
        record id:"A",balance:10 end record
    end type

    type AccountValid(a:Account) = a.balance>=0 end type

    type Increase(a:Account,n:Balance): point Account =
        record id:a.id,balance:a.balance+n end record
    end type

    type Contract = product
        input:Account,
        increase:Balance,
        output:Restricted(Account,b=>
            b.id=input.id and b.balance=input.balance+increase)
    end product end type
end module
```

All definitions above are types. Account describes possible records. AccountPoint describes one actual record. AccountValid describes a truth domain. Increase is a descriptor-producing family with a constructive result contract. Contract describes a dependent operation relation, not an imperative operation. Fields in a product can depend on earlier fields. A record constructor has no implicit field binders.

## Types as arguments and stored data

```uv
module ParameterExample
    provides Pair Box ExamplePoint end provides

    type Pair(A:U₀,B:U₀) =
        product first:El(A),second:El(B) end product
    end type

    type Box = product T:U₀,item:El(T) end product end type

    type ExamplePoint: point Box =
        record T:Quote(Int),item:5 end record
    end type
end module
```

Pass a descriptor as a point using Quote; interpret quoted data with El. Pair(Quote(Int),Quote(String)) is a type. Quote(Int) is a higher-rank point, not the integer domain. Unit/unit and Null/null are canonical points. A numerical literal is already an exact singleton.

## Syntax map

| Need | Expression |
|---|---|
| Primitive domains | Int, String, Bool, Never, Unit, Null |
| Literal exact descriptors | 5, "a", true, false, unit, null |
| Universe classifier | U₀, U₁, U₂, … |
| General structural domain | product a:Int,b:String end product |
| Exact structural point | record a:5,b:"x" end record |
| Tagged alternatives | sum Ok:Int,Error:String end sum |
| Exact tagged point | Variant("Ok",5) |
| Union/intersection/difference of domains | Union(A,B), Intersect(A,B), Difference(A,B) |
| Restriction | Restricted(Int,n=>n>0) |
| Collection domains | List(Int), Set(Int), Map(String,Int) |
| Dependent map domain | Map(Int,k=>Restricted(Int,v=>v>=k)) |
| Exact collection points | [1,2], set[1,2], map "a"->1 end map |
| Guarded recursive descriptor | recursive P . sum Done:Unit, Next:List(P) end sum |
| Truth | Unit, Never, n>0, not P, P and Q, P or Q, P implies Q, P iff Q |
| Actual membership | 5 belongs to Int |
| Actual collection membership | 5 in set[5,6] |
| Scoped typed quantification | forall x:Int where x>=0 end forall |
| Actual collection quantification | exists x in xs where x>0 end exists |
| Collection construction | collect set x in xs where x>0 yield x end collect |
| Map/list/set processing | keys(m), entries(m), cardinality(xs), fold(xs,0,(x,a)=>x+a) |
| Exact repeat | repeat(5,0,(i,a)=>a+i) |
| Scoped extension | Members(T) |
| Definedness | defined(e), DefinedTruth(P) |
| Conditional/local computation | if P then a else b; let x=5 in x+1 |
| Inclusion contract | type Positive: Int = Restricted(Int,n=>n>0) end type |
| Point contract | type Five: point Int = 5 end type |
| Metadata | describe "Text" before a module or type |

Bool literals are ordinary data; a truth condition is a descriptor bounded by Unit. For example, `if flag=true then ... else ...` observes a Boolean data point. A truth family may produce Never with no invalidity; only selected claims must be established. Neither true nor false is a synonym for Unit or Never.

Product means open product domain, never a record literal. All product, record and sum fields require commas between entries. Use Intersect(T,Collection.FieldSet(set["a","b"])) to constrain an actual record field-name set. No exact/open modifiers. Sum constructors and patterns require admitted labels. Variant avoids name collisions. Record fields, list elements, set entries and map keys/values must be exact points.

## Modules

```uv
import "../stdlib/collection.uv"
module Client
    requires
        Collection.*
    end requires
    provides
        NonemptyInts
    end provides
    type NonemptyInts = Collection.NonEmptyList(Quote(Int)) end type
end module
```

The example uses a file path relative to the examples directory. `import Collection.*` alternatively loads files through the host's explicit module index. Both forms require symbol authorization by requires. Provides exposes local declaration names only. All user definitions occur inside modules. Types use the same declaration form for value contracts and propositions. A refinement can link a scope, carrier, executable artifact or observation type.

## Verification

A result annotation `: T` asserts inclusion in T for admitted argument assignments (actual membership when the result is a canonical point). `: point T` adds a defined canonical point guarantee. Neither narrows or casts the result. A scoped inclusion cannot be reported as an unbounded proof; a canonical point must be checked even outside the carrier. An unannotated type is not automatically inhabited, true, or verified. Select truth, inclusion, membership or inhabitation separately through the host. A pure library expression does not observe an external artifact; extraction and trust require independent host evidence. See semantics.md §§7–9, typescript-api.md and verification-selections.json.

### Refinement declarations

A module can link an external implementation to named model declarations. For
a direct artifact refinement, the `concrete` path resolves relative to the
declaring file and selects the module's default export. Link the `carrier` and
`scope` point declarations under normal module visibility rules. Formation
checks their signatures without loading the artifact.

~~~unvibe
refinement ImplementationRefines
  abstract initial Counter.Initial step Counter.Step end abstract
  concrete "../src/counter.mjs"
  gluing Counter.Gluing
  carrier Counter.Carrier
  scope Counter.Scope
end refinement
~~~

The initial declaration is a parameterless point. The step accepts a state
and a command. Its point contains `next` and `output`, or is a set of such
successors. The gluing proposition accepts an abstract state and an observed
concrete state. Verification matches the observed result and the gluing
relation against the same abstract successor.

A behavior refinement uses `abstract behavior Module.Model end abstract`
in place of `abstract initial … step … end abstract`. The point declaration
supplies the abstract model. The same concrete clause and two-argument
gluing predicate relate its states to observations of the implementation.
For a parameterless truth declaration, `abstract truth Module.Claim end
abstract` checks the declaration on the selected specification and has no
concrete clause.

For an observation predicate, use `abstract predicate Module.Allowed end
abstract`. The declaration takes one point and returns truth or a point
`Bool`. Link the observation type and its `scope` point. When the type requires
an observation argument, link it through `carrier`. The host selects a
registered provider of the linked observation type.

For a point contract on a single call, use `abstract operation
Module.Contract end abstract` with `concrete`, an input set in `carrier` and the
sampling controls in `scope`.


A scoped model refinement links a `scope` record point and any `carrier`,
`invariant`, `witness` or `cases` declarations needed by the claim.

| Abstract clause | Governed declaration |
| --- | --- |
| `abstract safety Module.Model end abstract` | A parameterless behavior point. The refinement links the state invariant and scope |
| `abstract deadlock Module.Model end abstract` | A parameterless behavior point |
| `abstract leadsTo Module.Model Module.Pending Module.Done end abstract` | A parameterless behavior point and two unary truth predicates. The scope can supply fairness |
| `abstract simulation Module.Mapping end abstract` | A parameterless `Behavior.MappedRefinement` point with a finite scope |
| `abstract inhabitation Module.Domain end abstract` | A parameterless domain with a finite scope |
| `abstract constructive Module.Result end abstract` | A point contract with finite argument cases supplied by the linked point |

The host selects compatible plugins and reports the available evidence at the
chosen scope. See [TypeScript API and verification boundary](https://github.com/archeonis/unvibe-agent-kit/blob/main/packages/language/reference/typescript-api.md) for the host API.
