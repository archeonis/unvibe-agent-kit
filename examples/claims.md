# Verification examples

Install the [CLI](../README.md#get-started) in the target project. The examples below use refinements discovered under `spec/`. Read the report for the exact claim, evidence basis and scope.

## Check that a model has a solution

Install and register the [Alloy plugin](../packages/verification/README.md#external-model-checker-contract). Put this in `spec/counter-domain.uv`.

```uv
module CounterDomain
  type Initial = Restricted(Int,n=>n>=0 and n<=2) end type
  type Inc(n:Initial): point Restricted(Int,m=>m=n+1) = n+1 end type
  type Arguments: point Set(product n:Int end product) =
    set[record n:0 end record,record n:1 end record,record n:2 end record]
  end type

  refinement CanStart
    abstract inhabitation CounterDomain.Initial end abstract
    scope "./initial.model.json"
  end refinement

  refinement HasResults
    abstract constructive CounterDomain.Inc end abstract
    scope "./arguments.model.json"
  end refinement
end module
```

Save `{"scope":{"kind":"finite"}}` as `spec/initial.model.json` and save the following as `spec/arguments.model.json`. The argument records name the parameters of `Inc`.

```json
{
  "scope": { "kind": "finite" },
  "argumentCases": {
    "declaration": "CounterDomain.Arguments",
    "provenance": "All three integers admitted by Initial"
  }
}
```

```sh
npm exec -- unvibe verify --obligation CounterDomain.CanStart --obligation CounterDomain.HasResults --json
```

Alloy can exhibit an admitted initial value and check that all admitted tuples in the supplied scope produce defined, admissible results. Changing the body of `Inc` to `n+2` produces an inadmissible-result counterexample. An empty admitted domain refutes the construction claim. [Feasibility and construction details](../packages/verification/README.md#feasibility-and-construction)

## Check a transition model with TLC

Install and register the [TLC plugin](../packages/verification/README.md#external-model-checker-contract). Save this as `spec/switch.uv`.

```uv
import Behavior.*
module Switch
  requires Behavior.ValidLTS end requires

  type Model: point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Int)) =
    record nodes:set[0,1],initial:set[0],terminal:set[1],labels:set["On"],
      inputLabels:set["On"],edges:set[
        record source:0,target:1,
          observation:Variant("Visible",record label:"On",input:unit,output:1 end record)
        end record
      ] end record
  end type
  type Safe(s:Int) = s>=0 and s<=1 end type
  type Pending(s:Int) = s=0 end type
  type Done(s:Int) = s=1 end type

  refinement SafeSwitch
    abstract safety Switch.Model end abstract
    scope "./safety.model.json"
  end refinement
  refinement NoDeadlock
    abstract deadlock Switch.Model end abstract
    scope "./progress.model.json"
  end refinement
  refinement EventuallyOn
    abstract leadsTo Switch.Model Switch.Pending Switch.Done end abstract
    scope "./progress.model.json"
  end refinement
end module
```

Save `{"scope":{"kind":"finite"},"invariant":"Switch.Safe"}` as `spec/safety.model.json` and `{"scope":{"kind":"finite"}}` as `spec/progress.model.json`.

```sh
npm exec -- unvibe verify --obligation Switch.SafeSwitch --obligation Switch.NoDeadlock --obligation Switch.EventuallyOn --json
```

TLC checks that every reachable state satisfies `Safe`, no reachable nonterminal state is stuck, and each `Pending` state is eventually followed by `Done` under the configured model assumptions. The switch is a model of the transition. A check against a real switch uses a separate factory and state observation binding. [Stateful implementation binding](../packages/agents/skills/unvibe-verification/references/concrete-refinements.md#stateful-implementation)

For two finite models, select a `Behavior.MappedRefinement` point with `abstract simulation Module.Mapping end abstract` and use a finite scope manifest. That point supplies the two graphs, gluing and action and observation mappings. Alloy looks for an admissible weak simulation relation, and TLC checks silent divergence and optional deadlock freedom. [Simulation and saved witnesses](../packages/agents/skills/unvibe-verification/references/finite-model-checks.md)

## Check a TypeScript source rule

Install `@archeonis/unvibe-plugin-typescript@0.2.0` and `typescript@6.0.3`. Save this as `spec/source.uv`.

```uv
import Ast.*
module SourceRules
  requires Ast.ControlBody end requires
  type OneStatement(body:Ast.ControlBody) = body.statementCount=1 end type

  refinement ControlBodies
    abstract predicate SourceRules.OneStatement end abstract
    concrete "./source.concrete.json"
  end refinement
end module
```

Save the manifest as `spec/source.concrete.json`.

```json
{
  "sut": {
    "kind": "observer",
    "package": "@archeonis/unvibe-plugin-typescript",
    "observation": "typescript.controlBodies"
  },
  "carrier": {},
  "scope": { "kind": "each", "sources": "src/**/*.ts" }
}
```

Include `src/**/*.ts` in the project's `tsconfig.json`. This `src/body.ts` passes the rule.

```ts
declare function ready(): boolean
declare function run(): void

if (ready()) {
  run()
}
```

Run `npm exec -- unvibe verify --obligation SourceRules.ControlBodies --json`. Add a second statement to the body to produce a finding. Statement count is based on the AST, so line breaks and omitted semicolons are allowed. The same binding pattern can check resolved dependency directions with `typescript.projectDependencies` or function thresholds with `typescript.functions`. [Source rule predicates and scope examples](../packages/agents/skills/unvibe-specification/references/stdlib-modeling.md#model-source-rules-and-finding-fixtures)

## Recheck recorded evidence

- **PBT and MBT**. Run the same obligation with `--seed SEED --path PATH` from its report. Keep the entire path, including any `pbt:` or `custom:` prefix.
- **Model witness or counterexample path**. Save `result.detail.evidence` as JSON, give its manifest-relative path as `replay` in the model scope manifest, and rerun the obligation. Evidence is tied to the model, claim, scope and selected checker. Remove the `witness` field when supplying `replay`.
- **Exhaustive implementation scope**. For an explicit deterministic Step binding without passive events, run `npm exec -- unvibe verify --obligation Counter.ImplementationRefines --trace-coverage ./coverage.json --json` with an independently justified coverage file that pins the model and binding. [Coverage file fields](../packages/cli/README.md#exhaustive-trace-coverage)

## Use an existing test runner

The [percentage walkthrough](percentage.md) uses a native assertion derived
from an integer domain. The [dependency boundary example](architecture.md)
uses the compiler's loaded-file inventory. The [wallet example](refinement.md)
shows when a storage model and gluing relation add information worth checking.
