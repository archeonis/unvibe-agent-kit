# Bind a refinement to evidence

Put the abstract claim, expected outcomes and gluing predicate in the canonical `.uv` model. A refinement under `spec/` links its carrier and scope as named point declarations. An executable refinement names a module relative to the declaring file. An observation refinement names the type that the kernel requests from registered plugins.

| Abstract clause | What to bind | Check selected by the kernel |
| --- | --- | --- |
| `abstract truth Module.Claim end abstract` | A parameterless truth declaration in the specification | Alloy for supported finite truth claims when configured, otherwise the semantic verifier when Alloy is absent |
| `abstract operation Module.Contract end abstract` | A module exporting a function by default, with an input carrier and `inputs` scope | PBT, plus examples when the carrier explicitly supplies cases |
| `abstract behavior Module.Model end abstract` | A factory, state snapshot and any input or passive-event bindings, plus a two-argument gluing predicate | MBT and targeted PBT from the same `Behavior.ValidMachine` or `Behavior.ValidLTS` model |
| `abstract initial Module.Initial step Module.Step end abstract` | The same factory and gluing setup, with abstract states and commands supplied in the carrier | MBT and targeted PBT from the same initial point and step |
| `abstract predicate Module.Allowed end abstract` | A linked observation type and source scope, with a carrier declaration for any observation argument | The applicable static, empirical or qualitative evidence |

Use the [model-checking forms](finite-model-checks.md) for safety, deadlock, leads-to and weak simulation of the specification.

Use a TypeScript refinement binding when a project needs explicit verifier configuration or custom host integration, such as a named Node test, a CLI process session or a custom property generator. Keep allowed outcomes in `.uv` and preserve the declaration identity when moving an existing binding. See the [standalone and TypeScript APIs](verification-api.md).

## Bind an initial/step specification directly

Use a Node module path relative to the declaring `.uv` file. Link the carrier and scope as parameterless point declarations. The carrier contains `abstractStates`, `concreteStates` and `commands` as sets. Use the same command variants as the step contract. The scope is a record with `kind: "traces"` and `maxSteps`.

```uv
  refinement Implementation
    abstract initial Counter.Initial step Counter.Step end abstract
    concrete "../src/counter.mjs"
    gluing Counter.Gluing
    carrier Counter.Carrier
    scope Counter.TraceScope
  end refinement
```

Generate the factory and instance types from this declaration.

```sh
unvibe generate-sut --entry spec/counter.uv --refinement Counter.Implementation > src/counter.generated.ts
```

The concrete module exports the factory as its default export. Each instance implements `step({ tag, payload })` and the `observeState` symbol from `@archeonis/unvibe-sut-api`. Return a fresh instance from the factory. The state hook returns the concrete snapshot that the gluing predicate expects. The verifier derives PBT and MBT from the same step, carrier and scope. Use `unvibe verify --list` to see the selected methods without importing the implementation, and `unvibe verify --seed N --path PATH` to replay the reported counterexample.

## One function call

Save the following as `spec/next.uv`. The point family supplies both admissible inputs and the expected return value.

```uv
module Next
  type Allowed = Restricted(Int,n=>n>=0 and n<=2) end type
  type Expected(n:Allowed): point Int = n+1 end type
  type Inputs:point Set(Allowed) = set[0,1,2] end type
  type Scope:point product kind:String,runs:Int end product = record kind:"inputs",runs:10 end record end type
  refinement IsSuccessor
    abstract operation Next.Expected end abstract
    concrete "../src/next.mjs"
    carrier Next.Inputs
    scope Next.Scope
  end refinement
end module
```

Save as `src/next.mjs`.

```js
export default function next(n) { return n + 1n; }
```

Install `@archeonis/unvibe-plugin-fast-check` for the PBT check. The default Node representation of `Int` is `bigint`. All selected arguments must be admitted by `Next.Expected` before invocation. Changing the implementation to `n + 2n` refutes the claim.

## Stateful implementation

Save the [transition model](../../unvibe-specification/references/stdlib-modeling.md#specify-transitions-and-participant-interaction) as `spec/switch.uv`. Add these declarations to the `Switch` module, before its closing `end module`.

```uv
  type Gluing(abstractState:Int, observed:Int) = abstractState=observed end type
  type Carrier:point product concreteStates:Set(Int) end product =
    record concreteStates:set[0,1] end record end type
  type Scope:point product kind:String,maxSteps:Int end product =
    record kind:"traces",maxSteps:1 end record end type
  refinement Implementation
    abstract behavior Switch.Model end abstract
    concrete "../src/switch.mjs"
    gluing Switch.Gluing
    carrier Switch.Carrier
    scope Switch.Scope
  end refinement
```

Save as `src/switch.mjs`.

```js
import { observeState } from "@archeonis/unvibe-sut-api";

export default function createSwitch() {
  let state = 0n;
  return {
    [observeState]() { return state; },
    step({ label }) {
      if (label !== "On") throw new Error("Unexpected command");
      state = 1n;
      return 1n;
    },
  };
}
```

The behavior model supplies commands and outcomes. When it emits passive events, implement `poll()` to return the next event as `{ label, input, output }` or `undefined` when none are pending. A Unit input or output is represented by an explicit property with value `undefined`. A behavior step receives the model's label and its input as `payload`. Include `evaluationCarrier` in the scope point for operations such as finite wire enumeration.

Removing the assignment in `step` leaves the output correct and violates gluing. A correctly executing sample is empirical evidence, and an unavailable required observation leaves the obligation open. Replay a reported failure using the complete seed and path, including any prefix.

```sh
npm exec -- unvibe verify --list --json
npm exec -- unvibe verify --obligation Switch.Implementation --seed SEED --path PATH
```

## Source observation

Save this as `spec/control-bodies.uv`.

```uv
import Ast.*
module ControlBodies
  requires Ast.ControlBody end requires
  type OneStatement(body:Ast.ControlBody) = body.statementCount=1 end type
  type Scope:point product kind:String,sources:String end product =
    record kind:"each",sources:"src/**/*.ts" end record end type
  refinement SourceRule
    abstract predicate ControlBodies.OneStatement end abstract
    observation Ast.ControlBody
    scope ControlBodies.Scope
  end refinement
end module
```

Install the TypeScript observer plugin and a compiler with the TypeScript program API. Register the plugin in `package.json` under `unvibe.plugins`. The kernel selects a provider of the linked `Ast.ControlBody` observation type. This example uses `@archeonis/unvibe-plugin-typescript@0.2.0` and `typescript@6.0.3`.

Include `src/**/*.ts` in the project's `tsconfig.json` and save this as `src/body.ts`.

```ts
const ready = true;
function run() {}
if (ready) { run() }
```

The body satisfies the rule. Adding a second statement produces a finding. For dataset predicates use `kind:"dataset"` in the scope point. Exact fixture findings use an `expect` field that names a `.uv` list of `StaticRules.ExpectedFinding` and a `message` field. Link an observation argument with `carrier Module.Arguments`.

Use `unvibe verify --list --json` to inspect the inventory and freshness without running checks or writing state. Use `unvibe verify` to execute the selected bindings and record their evidence in `proof-obligations.lock`.

For an explicit `Step` binding with an independently justified fresh reset,
deterministic behavior and no passive events, `verify --trace-coverage FILE`
can check every admitted prefix through the declared depth. The trusted
file pins the specification, executable export and all source bytes. See
[the CLI coverage file](../../../../cli/README.md). Treat other trace runs
as empirical evidence and keep incomplete coverage open.


## Set a PBT or MBT coverage criterion

Use `import Coverage.*` and add a unary truth predicate over
`Set(Coverage.Call(...))` for operations or over `Set(Coverage.Trace(...))` for
a Step or Behavior. Put `coverage Module.Predicate` on the concrete refinement.
Compare events inside one trace when order and correlation matter. Write the
criterion over the final set of distinct observations and use cardinality for
distinct observation counts. A finite miss can remain open even when the model
suggests a valid execution. Read `detail.samplingCoverage` separately from
conformance. Recheck a saved schedule using `--coverage-replay` and one
`--obligation`. [Worked example](../../../../../examples/sampling-coverage.md)
