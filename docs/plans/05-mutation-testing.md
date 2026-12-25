# P1 · Specification and implementation mutation testing

Measure whether independently confirmed requirements distinguish meaningful changes to the specification and whether specification-derived verification distinguishes changes to the implementation. Use the same frozen evaluation corpus for before-and-after comparisons.

## Tasks and acceptance criteria

| ID | Task | Acceptance criteria |
|---|---|---|
| M1 | Establish fixture isolation, instrumentation, baseline budgets, and repeatable run identity. Pin the source revision, operator and location, seed, profile, and scope. | Two runs over unchanged inputs yield the same selected mutants and dispositions. Temporary mutations stay isolated from the working source and verification state. A run interrupted between mutants can resume without changing completed results. |
| M2 | Add domain-relevant specification mutations and independent oracles. | Frozen user-approved permit and numerical scenarios detect a mutation that retains a permit after revocation and an off-by-one policy change. The acceptance oracle is fixed before mutating the spec. The report identifies the independent decision, scenario, or higher-level obligation that detected the change. |
| M3 | Run implementation mutants against unchanged `.uv`-derived PBT, MBT, and relevant static checks. | A known calculation mutant and a missing modeled transition are detected by the appropriate checks. A surviving mutant retains a reproduction command and scoped evidence. The target uses the ordinary verification entry point and separate state. Reusing an unchanged verification record never skips a selected mutant. |
| M4 | Report and triage outcomes with comparable costs. | Store killed, survived, equivalent, and unresolved as distinct outcomes. A kill requires a passing baseline and an attributable, independently observed or replay-confirmed violation. An unresolved build failure, flaky repeat, unsupported check, or missing evidence earns neither a kill nor a survivor classification. Require justification for equivalence. Produce a baseline/post-change report holding selected cases, seeds, and budgets fixed. Assign every surviving critical mutant an investigation with a concrete next check. |

## Task DAG

```mermaid
flowchart LR
  I4["I4 · Baseline corpus"] --> M1
  M1 --> M2
  M1 --> M3
  C4["C4 · Approved challenge scenario"] --> M2
  O4["O4 · Obligation regressions"] --> M2
  M2 --> M4
  M3 --> M4
```

See the [intent](01-intent-evidence.md), [challenge](02-specification-challenge.md), and [derived obligations](03-derived-obligations.md) plans for external prerequisites.

## Exit gate

Detect both preselected specification mutants and both preselected implementation mutants within the preregistered budgets. An improvement claim requires at least one baseline miss to become a detection at the same budget. A mutation score measures discrimination within that experiment.
