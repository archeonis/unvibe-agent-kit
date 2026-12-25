# Sampling coverage in Unvibe

Add `coverage Module.Predicate` to an operation, a Step refinement or a Behavior
refinement. The predicate is ordinary `.uv` code over the **final set** of
distinct conforming observations collected by one check. One predicate can
combine any number of criteria using the language's usual operators.

## Prioritize an operation input

```uv
import Coverage.*
module Counter
  requires Coverage.Call end requires

  type Inputs:point Set(Int) = set[0,1,2] end type
  type Increment(n:Int):point Int = n+1 end type
  type Scope:point product kind:String,runs:Int end product =
    record kind:"inputs",runs:10 end record
  end type
  type SawUpperBound(calls:Set(Coverage.Call(Quote(Int),Quote(Int)))) =
    exists c in calls where c.arguments=2 and c.result=3 end exists
  end type
  refinement Implementation abstract operation Counter.Increment end abstract
    concrete "../counter.mjs"
    carrier Counter.Inputs scope Counter.Scope coverage Counter.SawUpperBound
  end refinement
end module
```

Save the specification as `spec/counter.uv` and the implementation as `counter.mjs`.

```js
export default function increment(n) { return n + 1n; }
```

The operation oracle orders admissible inputs using their model outcomes, then
runs the named domain and ordinary sample. Each call goes through the same
conformance oracle. A single argument is represented by its value. Multiple
arguments use the carrier's list of arguments.

## Require a history from a Step or Behavior

For a protocol with integer concrete state, string labels, integer request IDs
and integer outputs, add this declaration and bind it with
`coverage Protocol.SawRetryForOneRequest` on the concrete refinement. Import
`Coverage.*` and declare `requires Coverage.Trace end requires` in the
protocol module.

```uv
type SawRetryForOneRequest(
    traces:Set(Coverage.Trace(Quote(Int),Quote(String),Quote(Int),Quote(Int)))) =
  exists t in traces where
    (collect list e in t.events yield e.label end collect) =
      ["Send","Timeout","Retry","Ack"]
    and (collect list e in t.events yield e.input end collect) = [1,1,1,1]
  end exists
end type
```

The search explores distinct command histories through the selected model within
`maxSteps`, including histories that converge to the same state. It prioritizes
candidate words before the ordinary sample. Actual command outputs, poll events
and concrete state snapshots supply evidence. Snapshots are taken at execution
boundaries after polling. Events carry `kind:"command"` or `kind:"passive"`.
The record contains a single execution's ordered events, so different traces
cannot be combined to satisfy a same-request history.

## Read and replay the result

```sh
unvibe verify --obligation Counter.Implementation --json > report.json
node --input-type=module -e 'import {readFileSync} from "node:fs"; const r=JSON.parse(readFileSync("report.json","utf8")); console.log(JSON.stringify(r.obligations[0].checks.find(c=>c.key==="pbt").result.detail.samplingCoverage.evidence))' > coverage.json
unvibe verify --obligation Counter.Implementation --coverage-replay coverage.json --json
```

`detail.samplingCoverage` reports the predicate, distinct observation count, the
bounded search, and the execution schedule. `satisfied` means the predicate held
on the observations. `open` means it did not hold on the collected observations
or the evidence was incomplete. `impossible` requires a complete finite
candidate universe and rejection of every subset within the search budget.
An empty set can satisfy a predicate that explicitly admits it. This supplies
no additional conformance evidence. A refuted or interrupted campaign can leave
coverage open, and an empirical coverage hit leaves exhaustive conformance open.
`coverageSearch` optionally sets the work available to each planning phase.
The default is 2,048 and the permitted range is 1–100,000. Trace scopes also
accept `runs` for the ordinary sample, defaulting to 100. Guidance uses a
separate prefix of candidate executions.

Replay checks the selected check identity and the model and tracked executable
source digests, then re-executes the saved schedule in order. A different
observable result leaves reproduction open. Replay reports on that schedule
and leaves the full campaign's saved status available through
`unvibe verify --list --json` and MCP `unvibe_obligations_status`.
Failed or truncated campaigns and exhaustive checks provide a coverage status without a sampling replay artifact. Package or environment inputs outside the tracked source graph are reflected only through their effects during re-execution.
A conformance counterexample remains replayable with `--seed` and `--path`.

## Implementation DAG and acceptance checks

```mermaid
flowchart LR
  D0[Define observation semantics] --> D1[Link and form .uv clauses]
  D1 --> D2[Measure actual observations]
  D2 --> P[Derive operation cases]
  D2 --> M[Derive behavior histories]
  P --> H[Guide sampling within scope]
  M --> H
  H --> I[Report and replay evidence]
  I --> E[Exercise a clean package install]
  E --> R[Review and integrate]
```

| Task | Acceptance check |
| --- | --- |
| D0 | The predicate sees a set of calls or whole traces. Repeated equal observations contribute one element. The replay schedule preserves repeated attempts. |
| D1 | A valid clause resolves using ordinary imports and requirements. A set of the wrong shape is diagnosed before invoking the implementation. |
| D2 | The callback records actual outputs and ordered passive events. Model-planned events absent from execution produce no evidence. |
| P | In the operation fixture the ledger starts with input `2`, as directed by the criterion, and the other admitted inputs still run. |
| M | In the protocol fixture both sampling methods execute the four-event history with the same ID, even though all commands return to the same model state. |
| H | A bounded miss remains open. A complete finite impossibility is marked separately. The normal sample still runs after the targeted history. A deep mutant still refutes both strategies. |
| I | CLI and MCP report the same current coverage. Saved cases replay in order. Changed tracked sources and a permuted command schedule cannot reuse measured coverage. |
| E | The acceptance scenario runs using freshly packed Language, Verification, CLI, SUT API and sampling dependencies. Existing counterexample replay and `--trace-coverage` scenarios still run. |
| R | A separate reviewer checks the changes and the direct merge pipeline runs its full gate on the exact commit. |
