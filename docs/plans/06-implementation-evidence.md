# P1 · Stronger evidence about running implementations

Extend the existing SUT session and ObservationHost contracts with testable control of environment behavior and a clear account of what the adapter can observe. Keep actual and stub components behind the configured SUT profile. Use the linked `.uv` scope and existing saved-case replay.

## Tasks and acceptance criteria

| ID | Task | Acceptance criteria |
|---|---|---|
| S1 | Audit observation fidelity and lifecycle on profiles with real and stub components. | Managed runs reset to the selected model-generated state and replay its exact values, actions, and observations in a fresh session. A negative fixture drops a required observation and leaves the relevant check open. A second fixture demonstrates that a deliberately lossy gluing relation cannot distinguish a seeded outcome, and a strengthened relation distinguishes it. |
| S2 | Add technology-neutral fault schedules and deterministic time and scheduling through SUT profiles. | A transient dependency failure and a seeded scheduling error produce modeled traces reproducible from saved inputs, fault schedule, and clock decisions. A happy-path run and a controlled timeout produce distinct traces. Replaying a saved case restores initial data and releases resources after success, cancellation, and failure. |
| S3 | Add runtime monitors for supported finite-prefix safety properties. | A recorded observation stream identifies the precise offending prefix for an illegal transition. Missing events, an incomplete trace, and absent required state observations remain distinguishable from a clean complete trace. Monitor output reports observed prefix and assumptions. Use the trusted clock supplied by S2 for deadline judgments. An unfinished eventual-response obligation stays pending unless the observed deadline has passed. Missing or unordered events that prevent establishing the deadline keep the judgment open. |
| S4 | Pilot concolic or symbolic input generation on pure, side-effect-free numeric TypeScript contracts using a standalone harness. | A boundary missed by a fixed sample is reached by a generated input. The input is screened by the `.uv` contract and replayed on the actual function. A function requiring unsupported ambient state is explicitly excluded. Reports identify the supported fragment, modeled environment, and path or time limits. |
| S5 | Measure additional findings separately by technique. | With the fixed baseline budgets, report detection and replay for seeded timing, recovery, and authorization-behavior defects. Preserve method-specific evidence and document any observability assumption on which a result depends. Compare cost and additional findings against the existing PBT and MBT run. |

## Task DAG

```mermaid
flowchart LR
  I4["I4 · Baseline corpus"] --> S1
  S1 --> S2
  S2 --> S3
  S1 --> S4
  S2 --> S5
  S3 --> S5
  S4 --> S5
```

The baseline is defined in the [intent plan](01-intent-evidence.md).

## Exit gate

At the preregistered budget, demonstrate one seeded timing defect and one recovery defect missed by baseline PBT and MBT. Replay both findings and pass a matched clean control. Label results according to the observation and execution method and record the precise assumptions under which each claim was checked.
