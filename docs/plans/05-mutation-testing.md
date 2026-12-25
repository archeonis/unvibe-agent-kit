# P1 · Specification and implementation mutation testing

Measure whether independently confirmed requirements distinguish meaningful changes to the specification and whether specification-derived verification distinguishes changes to the implementation. Use the same frozen evaluation corpus for before-and-after comparisons.

## Baseline and experiment boundary

Use the merged I4 permit and numerical cases, C4's confirmed denial decision
and challenge witness, and O4's separation of current evidence from governed
decisions. Use disposable fixtures alongside the existing evaluation corpus.
Preregister exact, operator-tagged edits with source anchors and stable IDs.
Pin the clean source snapshot and experiment definition by content, record
the checkout revision for provenance, and derive the ordered experiment from
those inputs. The first experiment targets only small, named changes whose
ordinary baseline is meaningful. Carry diagnostics forward when a check
cannot form, run, replay, or finish within budget.

Use the current CLI verification entry point for implementation mutants.
Each run supplies the same authored scope and reproducible seed. A copy
starts without prior verification state. The PBT and MBT oracle is the
unchanged linked specification. The static route uses a deterministic
TypeScript observation and a fixed evidence predicate. Run each baseline
and edit under its original case budget. A baseline is eligible when its
scope-matched check completes without a violation or technical unknown.
Completed empirical campaigns supply positive observation counts, while
their proof verdict remains open. Use the actual report and treat missing
or incomplete campaign evidence as unresolved. Repeat observations and confirm
sampling counterexamples by replay. Re-run a deterministic static or
specification observation to confirm its attributed violation.

Compare predeclared baseline and post-change evidence in the same case
matrix and process budgets. For specification mutation, the baseline
point-contract check can accept a well-typed but reversed decision. The
approved outcome stays fixed outside the mutated tree. Recheck the denial
trace or independently approved numerical boundary to demonstrate
discrimination. An unsupported route, a changed execution fault, or an
unstable observation stays unresolved. Coverage and equivalence concern the
declared experiment. Review an equivalence justification as measured
metadata and keep it separate from a passing mutant.

The suite runs as part of the existing scenario test entry point, with
no new published workspace, runtime mechanism, or release workflow.
The reproducible exit report records phase status, budgets, and measured
costs. Keep time outside the deterministic verdict comparison.

## Tasks and acceptance criteria

| ID | Task | Acceptance criteria |
|---|---|---|
| M1 | Establish fixture isolation, instrumentation, baseline budgets, and repeatable run identity. Pin the source revision, operator and location, seed, profile, and scope. | Two independent runs over unchanged inputs yield the same identity, selected mutants and dispositions. A changed fixture or run definition cannot resume an older identity. Temporary mutations stay isolated from the working source and verification state. A run interrupted between mutants can resume without changing completed results. |
| M2 | Add domain-relevant specification mutations and independent oracles. | Frozen user-approved permit and numerical scenarios detect a mutation that retains a permit after revocation and an off-by-one policy change. The acceptance oracle is fixed before mutating the spec. The report identifies the independent decision, scenario, or higher-level obligation that detected the change. |
| M3 | Run implementation mutants against unchanged `.uv`-derived PBT, MBT, and relevant static checks. | A known calculation mutant and a missing modeled transition are detected by the appropriate checks. A survived control retains a reproduction command and scoped evidence. A deterministic static check detects a style-control edit in an unchanged specification. The target uses the ordinary verification entry point and separate state. Reusing an unchanged verification record never skips a selected mutant. |
| M4 | Report and triage outcomes with comparable costs. | Store killed, survived, equivalent, and unresolved as distinct outcomes. A kill requires an eligible scope-matched baseline and an attributable, independently observed or replay-confirmed violation. An unresolved build failure, flaky repeat, unsupported check, or missing evidence earns neither a kill nor a survivor classification. Require a reviewed, nonempty equivalence justification pinned to the mutant identity, and reject contradictory equivalence claims. Produce a baseline/post-change report holding selected cases, seeds, and budgets fixed. Assign every surviving critical mutant an investigation with a concrete next check. |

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
