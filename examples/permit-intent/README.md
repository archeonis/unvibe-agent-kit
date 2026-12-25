# Permit intent and evidence

This example starts with an active temporary permit. The illustrative decision
owner requires a negative review to revoke it. The canonical specification,
SUT, and decision register are in this project root. The [frozen alternative](fixtures/underspecified/spec/permit.uv)
admits two traces with the same commands and the same recorded denial. The
subsequent use is accepted on one path and rejected on the other. The
[decision history](decision-history.json) fixes the approved rejected outcome
independently of either implementation or ordinary point-contract validity.

From a built workspace using the repository's pinned Node version:

```sh
node packages/cli/bin/unvibe.mjs verify --root examples/permit-intent --obligation Permit.RevocationRule --json
node packages/cli/bin/unvibe.mjs verify --root examples/permit-intent --obligation Permit.Conforms --json
node packages/cli/bin/unvibe.mjs intent --root examples/permit-intent --json
node --test --test-name-pattern='the frozen permit example' packages/cli/tests/verify.test.ts
```

The concrete check is empirical. Its passing observations leave the
conformance obligation open. The integration test also removes the linked rule
and its refinement from a disposable copy. The independent initial-state
check still passes and the approved decision becomes dangling.

## Baseline evaluation

[cases.json](cases.json) pins eight versioned cases and their per-case process
budgets. The corpus includes under-specification, numeric boundaries,
delegated rights, a timeout threshold, and the ordering of timeout and a late
acknowledgement. The independent approvals stay with the evaluator, outside
the fixture project. Run the evaluator in a separate context from the
implementing agent. Each worker receives its case record without the evaluator's
approval data.

```sh
node examples/permit-intent/evaluate.mjs --approvals /absolute/path/to/evaluator-approvals.json
node examples/permit-intent/evaluate.mjs --approvals /absolute/path/to/held-out-approvals.json --cases /absolute/path/to/held-out-cases.json
```

The version 1 approval file has an `id` and a `cases` object keyed by the
manifest IDs. Each record contains an independently assigned `approved`
classification and the expected Boolean observation. The baseline uses
ordinary point-contract validity to classify acceptance. The reviewed
comparison compares verified observations with the independent expected value
and preserves a point-contract refutation. The
[recorded run](baseline-report.json) pins both versions by digest and reports
false-acceptance and false-rejection denominators, open results by reason,
and measured time. The published report omits per-case acceptance labels
and expected values. For a held-out run the evaluator also controls the versioned
case inputs through `--cases`. Its report contains aggregate counts and digests
without publishing individual case records. The eight public cases are the
calibration corpus. The separate [held-out run](holdout-report.json) records
only aggregate counts and digests for the evaluator-controlled positive cases.
It measures false rejection. False acceptance has a zero denominator in that run.

This small corpus establishes a repeatable comparison for later plans.
The comparison measures the named observations under the listed budgets.

## Find alternative interpretations

The [pending decision and query](fixtures/underspecified/challenge.json) select
the controlled word `DenyReview → Use` and compare the result of `Use`.
The query counts silent edges and checks the same visible history before the
discriminator. A completed search with no pair is specific to its finite
scope. Budget exhaustion or timeout leaves the search open.

```sh
node packages/cli/bin/unvibe.mjs challenge --root examples/permit-intent/fixtures/underspecified --request challenge.json --save /tmp/permit-pair.json
node packages/cli/bin/unvibe.mjs challenge --root examples/permit-intent/fixtures/underspecified --request challenge.json --replay /tmp/permit-pair.json --compare-root examples/permit-intent --compare-entry spec/permit.uv --compare-target Permit.Model
```

The first command leaves user approval untouched. The second command first
rechecks the pinned original pair, then separately checks each portable trace
under the corrected model. The checked rejection is a property of the changed
model rather than a verdict on either earlier evidence artifact or the SUT.

Run `node examples/permit-intent/calibrate-challenge.mjs OUTPUT_DIRECTORY`
to remeasure the four scenarios in the
[challenge report](fixtures/challenge-evidence/challenge-report.json).
They cover the pending interpretation, an approved decision to keep both
alternatives, an approved single outcome contradicted by the graph, and the
clarified corrected model. The classification uses the observed pair and the
recorded approvals. The `work` and `elapsedMs` fields describe bounded graph
search or trace comparison, and `wallMs` includes loading and projection. The
output preserves both
the [pinned witness pair](fixtures/challenge-evidence/witnesses-before.json)
and the [corrected-model recheck](fixtures/challenge-evidence/witnesses-after.json).

## Derived obligation calibration

~~~sh
node examples/permit-intent/calibrate-obligations.mjs
~~~

On Node 26.15.0, the eight pinned public cases produced 16 derived checks
with zero new findings and zero open checks. Constructivity repeated the
return-contract evaluation of the eight admitted argument tuples exercised by
the baseline. The other eight checks tested admission separately. An
unchanged second run reused all 16 results. With a 100-step search work
limit per check, the recorded run spent 5.592 seconds preparing the original
and disposable models, 20.953 seconds verifying, and 11.591 seconds resolving
and reusing results. The separate independent baseline rerun used the existing
per-case subprocess time budgets, took 13.306 seconds, and
retained one false acceptance in the ordinary contract results, with zero
false acceptances after review and zero false rejections in either group.
The weaker permit interpretation has a constructive Boolean return, so
these derived contract checks leave the independent interpretation finding
to the existing decision and challenge checks.

Separately seeded obligations cover conflicting premises, empty initializer
and argument domains, undefined and inadmissible returns, incompatible
composition, unreachable states, broken gluing, and liveness and progress
failures. The regression fixtures verify that each refutation appears under
the governing decision. They also show that editing a linked dependency
reruns only the checks whose evidence became stale.
