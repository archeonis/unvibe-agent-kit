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
