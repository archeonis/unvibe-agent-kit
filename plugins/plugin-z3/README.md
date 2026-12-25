# Scalar model checking

Install **@archeonis/unvibe-plugin-z3** alongside the Unvibe CLI. Register
the installed package in your project's **package.json**.

~~~json
{"unvibe":{"plugins":["@archeonis/unvibe-plugin-z3"]}}
~~~

Use a scope record to select mathematical integer and Boolean domains. A
transition checker continues to use its separately configured finite or depth
scope. An explicit finite scalar check supplies an evaluator carrier or, for
construction, a set of named argument cases.

~~~unvibe
module Example
  type Scalar:point product kind:String end product =
    record kind:"unbounded" end record
  end type

  type Nonnegative = Restricted(Int, n=>n>=0) end type
  type CounterRule : Int = Nonnegative end type
  type LowerBound = forall n:Int where n+1>n end forall end type

  refinement Includes abstract inclusion Example.CounterRule end abstract
    scope Example.Scalar
  end refinement
  refinement Step abstract truth Example.LowerBound end abstract
    scope Example.Scalar
  end refinement
end module
~~~

The fragment supports linear integer arithmetic, Boolean points, Unit truth,
scalar membership in literal sets, inclusion, and point construction. An
outer typed universal can introduce scalar variables. Nested quantifiers
expand over finite collections or the evaluator carrier. General quantified
formulas, nonlinear multiplication, structured relations, and transition
systems stay outside this backend's fragment. The existing model checkers
can still cover supported finite structures when configured.

Assignments from the solver are rechecked against linked native semantics
and use exact decimal integer transport. Portable witness replay checks
the model, claim, and scope. UNSAT evidence records the solver version and
translation revision. It represents a trusted solver conclusion. An
unavailable translation, relevant undefinedness, exhausted work limit, and
solver timeout are distinct outcomes. The optional setup module may export
a **timeoutMs** setting between 1 and 60000 for each solver query. The
default is 5000 ms.
