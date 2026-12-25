# P1 · Z3 backend and Alloy equivalence assessment

Add a bounded-upon-request SMT backend through the existing plugin boundary. Preserve the semantics of linked `.uv` declarations and distinguish an explicit carrier, a transition depth, and a genuinely unbounded scalar domain. Keep Alloy and TLC available during the comparison.

## Tasks and acceptance criteria

| ID | Task | Acceptance criteria |
|---|---|---|
| Z1 | Specify the supported fragment and version the planner, plugin query, and evidence contracts for inclusion and mathematical integers without a finite carrier. Start with quantifier-free linear integer arithmetic, Booleans, and statically supported membership and inclusion. Model semantic definedness separately from truth and from the solver's own uncertainty. | A test table maps SAT, UNSAT, unknown, timeout, and unsupported to verdicts for existence and counterexample queries. Strong Kleene fixtures cover unknown conjunction, disjunction, and negation. An expression with overflow risk is either represented by mathematical integers or explicitly excluded by a documented encoding rule. |
| Z2 | Implement the registered backend and translate supported linked forms. Begin with inhabitation, inclusion, and operation contracts. Lower finite quantifiers over explicit finite carriers. | Real-engine CI verifies an unbounded linear arithmetic claim and refutes a seeded off-by-one variant. A finite carrier and the same expression over an unbounded integer domain are recorded and interpreted distinctly. Replay checks SAT witnesses against the native evaluator and rejects an invalid witness. Revalidate the witness for a refuted unbounded claim in the native evaluator. An UNSAT record identifies the trusted solver and translation revision and does not claim independent proof replay. Planner fixtures route supported unbounded inclusion to Z3 and preserve existing finite and depth routes. Nonlinear or unsupported quantified formulas stay open. |
| Z3 | Assess whether direct evaluation can replace solver dispatch for fully evaluated finite work. | Record whether replacement is justified. On tiny exhaustive fixtures and existing regression graphs, any proposed direct finite construction agrees with the current Alloy path. Any proposed greatest-fixed-point simulation algorithm agrees with Alloy on witness existence and checks paths, initial coverage, observables and gluing under the existing simulation contract. Keep Alloy for cases outside the measured equivalence, including capabilities for which direct evaluation is deferred. |
| Z4 | Run semantic differential tests and benchmark both backends. Write the keep-or-replace decision. | Record coverage per judgment, supported domain, and scope, and revalidate counterexamples. Include large exact integers, vacuity, undefinedness, sets and relations, and simulation. Report latency, memory, unknown results, and reproducible commands on a held-out corpus. Remove Alloy only when all required supported judgments are covered, no unresolved semantic discrepancy remains, and a documented performance budget passes. |

## Task DAG

```mermaid
flowchart LR
  O1["O1 · Obligation contract"] --> Z1
  Z1 --> Z2
  Z1 --> Z3
  Z2 --> Z4
  Z3 --> Z4
  O4["O4 · Obligation regressions"] --> Z4
```

The O-series tasks are defined in the [derived obligations plan](03-derived-obligations.md).

## Exit gate

Demonstrate additional correct results on previously open cases and disclose processing costs. Decide on Alloy separately by capability. TLC continues to check temporal behavior through the model-check plugin contract.
