# P1 · Stronger evidence about running implementations

Extend the existing SUT session and ObservationHost contracts with testable control of environment behavior and a clear account of what the adapter can observe. Keep actual and stub components behind the configured SUT profile. Use the linked `.uv` scope and existing saved-case replay.

## Baseline and integration

Extend the merged managed SUT lifecycle and the existing ObservationHost
transport. Keep the approved model-generated setup and linked sampling scope
as the source of states and command words. Audit actual checks and replay on
two managed configurations sharing the same refinement. A deliberately lossy
gluing relation is a qualified observation, and a missing observation leaves
the managed check open. Reuse the fixed-budget comparison discipline from M4.

Use an opt-in named SUT registration to supply an ordered environment
schedule. The kernel offers a virtual monotonic clock and an explicit
decision operation for the adapter's named fault and scheduling choices.
The adapter wires its own real and stub components to those hooks. The
kernel does not virtualize ambient timers or network clients. Reset the
tape immediately before each model-selected reset and record the typed
entries actually consumed during reset and execution. Open and close
remain outside the tape. Controlled trace replay uses a separate version
and binds the exact profile, reset row, schedule identity, tape version,
typed decisions, model and tracked sources. Prior evidence versions
remain usable for uncontrolled profiles. A controlled profile rejects them
as proof of its scheduled run. A mismatched choice, transcript, or
unavailable trusted clock stays open or invalid with its reason.

Implement the finite-prefix monitor over linked Behavior graphs and recorded
ordered state and event observations, including the actual prefix checked.
The capture declares complete or partial observation and gives each row a
contiguous sequence number. Equal observation times are allowed when row
order is explicit. A deadline uses nonnegative integer milliseconds from
the trusted tape. A response at exactly the deadline is timely. An unmet
response stays pending until an ordered observation establishes a time
strictly after its deadline. A gap or partial capture cannot establish
absence through a later point. An unmarked omission is undetectable from
the observed rows alone. Missing state has its own diagnostic. The evidence
describes the recorded execution and its explicit monitor assumptions.

Pilot one-variable symbolic boundary selection in a standalone numeric
TypeScript harness. Use compiler syntax to admit a narrow pure fragment
of exact integer input, literal comparisons and arithmetic returns. Derive
boundary values from guarded comparisons within an explicit work limit,
screen them with the linked point contract, then execute and replay the
actual function. Unsupported calls, external bindings or ambient state
leave the harness open. Keep this method separate from native PBT and MBT
routing and report proof and execution coverage separately.

## Tasks and acceptance criteria

| ID | Task | Acceptance criteria |
|---|---|---|
| S1 | Audit observation fidelity and lifecycle on profiles with real and stub components. | Managed runs reset to the selected model-generated state and replay its exact values, actions, and observations in a fresh session. A negative fixture drops a required state observation and leaves the managed check open with its existing execution-fault diagnostic and no conformance evidence. A second fixture demonstrates that a deliberately lossy gluing relation cannot distinguish a seeded outcome, and a strengthened relation distinguishes it. |
| S2 | Add technology-neutral fault schedules and deterministic time and scheduling through SUT profiles. | A transient dependency failure and a seeded scheduling error produce modeled traces reproducible from saved inputs, fault schedule, and clock decisions. A happy-path run and a controlled timeout produce distinct traces. Controlled trace replay reuses the tracked environment definition and verifies the recorded choices. Replaying a saved case restores initial data and releases resources after success, cancellation, and failure. |
| S3 | Add runtime monitors for supported finite-prefix safety properties. | A recorded observation stream identifies the precise offending prefix for an illegal transition. Missing events, an incomplete trace, and absent required state observations remain distinguishable from a clean complete trace. Monitor output reports observed prefix and assumptions. Use the trusted clock supplied by S2 for deadline judgments. An unfinished eventual-response obligation stays pending unless the observed deadline has passed. Missing or unordered events that prevent establishing the deadline keep the judgment open. |
| S4 | Pilot concolic or symbolic input generation on pure, side-effect-free numeric TypeScript contracts using a standalone harness. | A boundary missed by a fixed sample is reached by a generated input. The input is screened by the `.uv` contract and replayed on the actual function. A function requiring unsupported ambient state is explicitly excluded. Reports identify the supported fragment, modeled environment, and path or time limits. |
| S5 | Measure additional findings separately by technique. | With the fixed baseline budgets, report detection and replay for seeded timing, recovery, and authorization-behavior defects. Preserve method-specific evidence and document any observability assumption on which a result depends. Compare cost and additional findings against the existing PBT and MBT run. |

## Task DAG

```mermaid
flowchart LR
  I4["I4 · Baseline corpus"] --> S1
  M4["M4 · Fixed-budget comparison"] --> S5
  S1 --> S2
  S2 --> S3
  S1 --> S4
  S2 --> S5
  S3 --> S5
  S4 --> S5
```

The baseline is defined in the [intent plan](01-intent-evidence.md). The [mutation plan](05-mutation-testing.md) supplies the fixed-budget comparison discipline.

## Exit gate

At the preregistered budget, demonstrate one seeded timing defect and one recovery defect missed by baseline PBT and MBT. Replay both findings and pass a matched clean control. Label results according to the observation and execution method and record the precise assumptions under which each claim was checked.

## Reproduced results

Run the comparison after building the workspace.

```sh
node --test --test-name-pattern='fixed sampling budget compares' evals/scenarios.test.mjs
```

The baseline requests four samples per method with seed `83143`, one
authored setup row and a maximum depth of one command. PBT and MBT run
against the same refinement and controlled environment for each case.
Each saved sample is replayed independently through its original method.
The monitor uses the representative capture from the joint baseline run
only after both method-specific replays reproduce it. Each replay restores
the authored initial state and setup and validates the typed environment
tape.

| Case | PBT and MBT | Captured-prefix monitor |
|---|---|---|
| Timing defect | No counterexample in the observed sample | Reply at 11 ms exceeds the 10 ms deadline |
| Recovery defect | No counterexample in the observed sample | A reply without the recorded retry violates the recovery graph after a transient fault |
| Authorization route defect | Both refute and replay the scalar decision | The visible grant violates the denial route for the authored unprivileged request |
| Matched controls for all three cases | No counterexample in the observed sample | Each captured prefix is consistent |

One local run measured 2.4–3.8 seconds per joint baseline, 2.4–3.3 seconds
per replay and 0.5–1.1 seconds per monitor check, including model loading.
The scenario emits the measured times on each run. These figures describe
the fixture and host that ran it. The timing claim depends on virtual time
being captured from the same execution. The recovery claim depends on
capturing retry attempts as ordered observations. Authorization evidence
covers the authored route. The installed-package suite repeats the timing
case with a clean consumer and local tarballs.
