# Choose a standard-library model

Start from the subject and the requirement you need to express. Import the relevant modules and list the symbols your module uses in `requires`. For `import Module.*`, the host must resolve the installed stdlib module. Use the reference shipped by the project's installed Language package for complete signatures.

| Module | Choose it when | Start with |
| --- | --- | --- |
| `Collection` | You need an invariant or operation over a list or set | `UniqueList`, `NonEmptySet`, `Indices`, `Subset` |
| `Strings` | A domain rule depends on string content or prefixes | `Prefix`, `NonEmpty`, `Units` |
| `Relation` | You need finite pairs, possibly with several outputs per input | `Value`, `Image`, `Total`, `Functional` |
| `Graph` | The subject is a node and edge model and the claim concerns paths or cycles | `Valid`, `Reach`, `Acyclic` |
| `Refinement` | You need a value-level interpretation or actual concrete-to-abstract witnesses | `Witnesses`, `CoversActual`. Use scoped `Covers` for descriptor-based coverage |
| `Operation` | One call admits arguments and allows one or more argument/result pairs | `Admissible`, `Outcomes`, `Deterministic` |
| `Behavior` | Initialization and sequences of steps matter | `ValidMachine` for action contracts, `ValidLTS` for explicit transitions, `Project` to obtain an LTS |
| `Session` | You need a global protocol of messages, branches or loops | `ValidSpec`, `InputWire`, `ToLTS` |
| `Role` | You need one participant's view of a protocol or a machine-to-role relation | `Project`, `ProjectionResult`, `ToLTS`, `ValidRefinement` |
| `Composition` | Independently modeled participants must synchronize and make progress together | `AssignedPlan`, `WireSafe`, `Receptive`, `Compatible` |
| `Ast` | A rule concerns syntax, logical statements, keywords or identifiers | `Node`, `ControlBody`, `Keyword`, `Identifier` |
| `Call` | A rule concerns calls in source | `Direct` for direct calls, `Member` for receiver calls |
| `Dependency` | A source policy depends on import spelling or resolved dependency edges | `Specifier` for spelling, `Scope` and `ScopedEdge` for policies between source layers |
| `Metrics` | A rule compares measured function properties | `Function`, such as `parameterCount` or the observed statement-read pairs |
| `StaticRules` | You need to check the exact diagnostics from a rule fixture | `ExpectedFinding` with file, position and message |
| `Judge` | A reviewer must assess a qualitative requirement against cited material | `Rubric` for criteria, `Assessment` for criterion-level verdicts and references |

Use the smallest model that preserves the relevant requirement. A single-call contract can include pre-state and post-state if that is all the claim needs. Introduce a behavior model when prior history matters. Use a session for the global interaction, a role for what one participant can observe or do, and a composition to check the interaction of specific participant machines. Use a graph when edges and reachability suffice.

## Check values, relations and witnesses

Save as `spec/releases.uv`. The finite sets come from the model. In `Refinement.Witnesses`, each pair maps `first` (concrete) to `second` (abstract).

```uv
import Collection.* import Strings.* import Relation.* import Graph.* import Refinement.*
module Releases
  requires Collection.UniqueList Strings.Prefix Relation.Total Graph.Acyclic Refinement.Witnesses end requires

  type NamesMatch =
    ["release/a","release/b"] belongs to Collection.UniqueList(Quote(String))
    and Strings.Prefix("release/","release/a")
  end type
  type DependenciesAreAcyclic =
    Graph.Acyclic(Quote(String),record nodes:set["app","core"],
      edges:set[record first:"app",second:"core" end record] end record)
  end type
  type VersionsCovered =
    let pairs=set[record first:10,second:1 end record,record first:20,second:2 end record] in
    Relation.Total(Quote(Int),Quote(Int),set[10,20],pairs)
    and Refinement.Witnesses(Quote(Int),Quote(Int),set[1,2],set[10,20],pairs)
  end type

  refinement Names abstract truth Releases.NamesMatch end abstract end refinement
  refinement Dependencies abstract truth Releases.DependenciesAreAcyclic end abstract end refinement
  refinement Versions abstract truth Releases.VersionsCovered end abstract end refinement
end module
```

Adding `core → app` refutes the cycle claim. Removing the pair for concrete version `20` violates totality and witness coverage.

## Specify one operation

An explicit domain states every admitted input independently of the outcomes. This example allows either result for input `0` and requires an outcome for input `1`. Select `Operation.Deterministic` separately when the requirements demand one result per input.

```uv
import Operation.*
module Allocation
  requires Operation.Admissible Operation.Outcomes end requires
  type Allocate: point Operation.Admissible(Quote(Int),Quote(String)) =
    record domain:set[0,1], outcomes:set[
      record first:0,second:"standard" end record,
      record first:0,second:"reserve" end record,
      record first:1,second:"reserve" end record
    ] end record
  end type
  type ZeroOptions =
    Operation.Outcomes(Quote(Int),Quote(String),Allocate,0)=set["standard","reserve"]
  end type
  refinement AllowedOptions abstract truth Allocation.ZeroOptions end abstract end refinement
end module
```

For a callable implementation with a parameterized point contract, see [the concrete operation refinement](../../unvibe-verification/references/concrete-refinements.md#one-function-call).

## Specify transitions and participant interaction

This finite `.uv` model has a starting state and one admissible command. `Behavior.ValidLTS` suits an explicit edge table. Use `Behavior.ValidMachine` when actions are easier to specify through operation contracts over state and environment.

```uv
import Behavior.*
module Switch
  requires Behavior.ValidLTS Behavior.DeadlockFree end requires
  provides Model end provides
  type Model: point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Int)) =
    record nodes:set[0,1],initial:set[0],terminal:set[1],labels:set["On"],
      inputLabels:set["On"],edges:set[
        record source:0,target:1,
          observation:Variant("Visible",record label:"On",input:unit,output:1 end record)
        end record
      ] end record
  end type
  type NoPrematureDeadlock = Behavior.DeadlockFree(Quote(Int),Quote(String),Quote(Unit),Quote(Int),Model) end type
  refinement NoDeadlock abstract truth Switch.NoPrematureDeadlock end abstract end refinement
end module
```

For a protocol, use the installed Language package's `examples/handshake.uv` as a worked model. It defines a global Client-to-Service `Transfer` with payload `7`, projects both roles, assigns endpoint machines with explicit witnesses and builds the composition. To run the following alongside a project copy, save the example as `spec/handshake.uv` and replace its relative stdlib imports with `import Operation.*`, `import Behavior.*`, `import Session.*`, `import Role.*` and `import Composition.*`. Save this file as `spec/views.uv`.

```uv
import "./handshake.uv"
import Session.* import Role.* import Composition.* import Behavior.*
module Views
  requires Session.* Role.* Composition.* Behavior.* HandshakeExample.* end requires
  type ProtocolGraph: point Behavior.ValidLTS(Quote(Session.Path),Quote(Session.Message),Quote(Int),Quote(Unit)) =
    Session.ToLTS(Quote(Int),HandshakeExample.Protocol)
  end type
  type ClientView: point Role.ProjectionResult(Quote(Int)) =
    Role.Project(Quote(Int),HandshakeExample.Protocol,"Client")
  end type
  type SystemGraph: point Behavior.ValidLTS(Quote(Composition.State(Quote(Int))),Quote(Session.Message),Quote(Int),Quote(Unit)) =
    HandshakeExample.Graph
  end type
end module
```

Handle both `Ok` and `Ambiguous` when consuming a role projection. The handshake uses a finite model evaluation carrier containing `7` for wire enumeration. To compare behavior against an implementation, select the model with `abstract behavior` and bind a factory, state snapshot and passive event observer as required by the model. [Refinement declaration and runnable stateful binding](../../unvibe-verification/references/concrete-refinements.md#stateful-implementation)

## Model source rules and finding fixtures

Use separate refinements when the observation types differ. This example shows source facts and the policy that consumes them. The dependency policy forbids edges that match an authored target layer.

```uv
import Ast.* import Call.* import Dependency.* import Metrics.* import StaticRules.*
module SourceRules
  requires Ast.ControlBody Call.Direct Dependency.Scope Dependency.ScopedEdge Metrics.Function StaticRules.ExpectedFinding end requires
  type OneStatement(body:Ast.ControlBody) = body.statementCount=1 end type
  type NoTodo(call:Call.Direct) = call.name!="todo" end type
  type Layer: point Dependency.Scope =
    record fromPattern:"src/domain/**",targetPattern:"src/http/**" end record
  end type
  type AllowedLayer(edge:Dependency.ScopedEdge) = edge.targetMatches=false end type
  type SmallFunction(fn:Metrics.Function) = fn.parameterCount<=3 end type
  type TodoFindings: point List(StaticRules.ExpectedFinding) =
    [record file:"fixtures/negative.mjs",line:1,column:1,message:"Avoid todo calls" end record]
  end type
end module
```

A single logical statement can span physical lines and omit a semicolon. Bind `OneStatement` to `typescript.controlBodies`, `NoTodo` to `typescript.directCalls`, `AllowedLayer` to `typescript.projectDependencies` with `SourceRules.Layer` as the carrier declaration, and `SmallFunction` to `typescript.functions`. For a fixture containing `todo();` at line 1, column 1, set `scope.expect` to `SourceRules.TodoFindings` and `scope.message` to `Avoid todo calls`. [Observer refinement example](../../unvibe-verification/references/concrete-refinements.md#source-observation)

## Model qualitative assessment

Define specific criteria the evidence can support. Keep the choice of provider and authorization in the binding and setup. Require a finding for every rubric criterion before accepting the assessment.

```uv
import Judge.*
module Documentation
  requires Judge.Rubric Judge.Assessment end requires
  type Rubric: point Judge.Rubric =
    record claim:"The guide documents recovery",
      criteria:[record id:"steps",requirement:"Names the recovery steps and their order" end record]
    end record
  end type
  type Accepted(result:Judge.Assessment) =
    cardinality(result.criteria)=1
    and (forall finding in result.criteria where
      finding.id="steps" and finding.verdict="met" and cardinality(finding.references)>0
    end forall)
  end type
end module
```

An authorized `pi.assessment` observer takes `Documentation.Rubric` as its carrier declaration and projects cited findings into `Judge.Assessment`. Bind `Documentation.Accepted` with `abstract predicate`. Report qualitative evidence at the selected scope.
