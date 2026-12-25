# P1 · Z3 backend and Alloy equivalence assessment

Add a bounded-upon-request SMT backend through the existing plugin boundary. Preserve the semantics of linked `.uv` declarations and distinguish an explicit carrier, a transition depth, and a genuinely unbounded scalar domain. Keep Alloy and TLC available during the comparison.

## Baseline and integration

The merged derived-obligation planner separates the valuation population from
the evaluator carrier and records when each is incomplete. Keep its explicit
finite searches and evidence unchanged. Add an opt-in model scope with
**kind = unbounded** to the existing linked refinement settings. Preserve the
current finite and depth routes. Allow an authored **abstract inclusion**
refinement to select an inclusion-annotated declaration. The first
unbounded inclusion subset has a parameterless source and target domain.
Existing **truth**, **inhabitation**, and **constructive** refinements may
request the new scope explicitly. A finite Z3 route may be selected by
registering the package for a supported judgment. With existing Alloy and TLC
registrations, the existing finite or depth capabilities keep their routing
unless the project changes its configured capability order.

Version the model query capability for the added scope and inclusion claim.
Continue accepting existing manifests and reject attempts by an older
manifest version to advertise the new capability. Run Z3 through a dedicated
Node workspace using the checksum-locked Z3 JavaScript/WASM dependency. The
trusted CI package inventory must first accept the new workspace. That narrow
gate change is separately reviewed under the repository's merge policy.
The feature itself uses the standard merge pipeline and the existing
clean-install engine suite.

Encode mathematical integers, Boolean points, Unit truth, and a statically
supported domain subset. Outer universal counters can introduce free scalar
variables into a quantifier-free solver query. Expand inner quantifiers only
when their finite values can be enumerated exactly within the selected
budget. The finite carrier must not silently become an unbounded query, or
an unbounded scope a bounded scan. Report unsupported translations or
semantic uncertainty as open. For a universal truth or inclusion claim, a
verified counterexample takes precedence over an indeterminate candidate.
Universal success requires ruling out both refutation and relevant semantic
undefinedness. For constructivity, a definitely undefined result on an
admitted input refutes the claim. An empty admitted domain does not establish
non-vacuity.

Re-evaluate SAT witnesses and counterexamples in the native linked evaluator.
Inclusion replays the reported value against exact single-point membership in
the two selected domains. Bind replay to the source, claim, and scope. UNSAT
requires a trusted backend and translation revision with auditable
provenance. Its report does not advertise portable proof replay or reveal an
engine name in generic verification output. Include separate unknown,
timeout, unsupported, and semantic-undefined diagnostics in comparison
reports.

## Tasks and acceptance criteria

| ID | Task | Acceptance criteria |
|---|---|---|
| Z1 | Specify the supported fragment and version the planner, plugin query, and evidence contracts for inclusion and mathematical integers without a finite carrier. Start with quantifier-free linear integer arithmetic, Booleans, and statically supported membership and inclusion. Model semantic definedness separately from truth and from the solver's own uncertainty. | A test table maps SAT, UNSAT, unknown, timeout, and unsupported to verdicts for existence and counterexample queries. Strong Kleene fixtures cover unknown conjunction, disjunction, and negation. Exact large integers use decimal transport and avoid IEEE-754 coercion. An unsupported arithmetic operation has a documented diagnostic. Existing model-query clients and finite/depth routing pass regression fixtures. |
| Z2 | Implement the registered backend and translate supported linked forms. Begin with inhabitation, inclusion, and operation contracts. Lower finite quantifiers over explicit finite carriers. | Real-engine CI verifies an unbounded linear arithmetic claim and refutes a seeded off-by-one variant. A finite carrier and the same expression over an unbounded integer domain are recorded and interpreted distinctly. Replay checks SAT witnesses against the native evaluator and rejects an invalid witness, including mismatched arguments or inclusion members. Revalidate the witness for a refuted unbounded claim in the native evaluator. An UNSAT record identifies the trusted solver and translation revision and does not claim independent proof replay. Planner fixtures route supported unbounded inclusion to Z3 and preserve existing finite and depth routes. Nonlinear or unsupported quantified formulas stay open. |
| Z3 | Assess whether direct evaluation can replace solver dispatch for fully evaluated finite work. | Record whether replacement is justified. Compare direct finite construction with the current Alloy path on tiny exhaustive fixtures and existing regressions. Use the existing exact projected simulation interface for the comparison and keep any alternate simulation algorithm out of production routing unless the exit gate justifies it. Any proposed greatest-fixed-point simulation algorithm agrees with Alloy on witness existence and checks paths, initial coverage, observables and gluing under the existing simulation contract. Keep Alloy for cases outside the measured equivalence, including capabilities for which direct evaluation is deferred. |
| Z4 | Run semantic differential tests and benchmark both backends. Write the keep-or-replace decision. | Record coverage per judgment, supported domain, and scope, and revalidate counterexamples. Include large exact integers, vacuity, undefinedness, sets and relations, and simulation. Report latency, peak process memory, unknown results, and reproducible commands on a separately authored held-out corpus. Compare finite overlap and distinguish Z3-only supported and still-open cases. Remove Alloy only when all required supported judgments are covered, no unresolved semantic discrepancy remains, and a documented performance budget passes. |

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

## Direct finite evaluation assessment

A checked finite construction projection already contains each admitted tuple
and its defined, accepted or rejected result. An experimental direct check
uses that evidence to identify a counterexample and retains the existing
finite empty-population disposition. The comparison replays emitted argument
witnesses with the native evaluator. The four named fixture outcomes agreed
with Alloy. Direct processing took 0.9–5.4 ms per fixture and the Alloy
path took 1.96–2.51 seconds, including its projection and solver invocation.

For mapped simulation, the experimental check drops pairs without an admitted
match for each required transition until the relation stabilizes. It then
checks initial coverage. The experiment matched an independent exhaustive
relation enumeration on 256 tiny projections and matched Alloy on five
linked graphs covering valid preservation, failed gluing, initial coverage,
observable mismatch, and terminal correspondence. Relations from both
paths were checked against the projected obligations. Direct processing
including projection and relation checking took 127–234 ms for those
fixtures. Alloy took 2.08–2.49 seconds. The production progress and temporal
checks remain separate.

These bounded measurements justify considering a direct route for exact
finite construction tables and mapped-simulation projections. Keep Alloy
production routing until the comparison covers the required judgments and
meets the exit gate on independent cases. Other observations and solver
capabilities remain outside this experiment.

## Exit gate

Demonstrate additional correct results on previously open cases and disclose processing costs. Decide on Alloy separately by capability. TLC continues to check temporal behavior through the model-check plugin contract.
