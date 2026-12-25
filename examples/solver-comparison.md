# Unvibe solver comparison

Unvibe sends a linked claim and its scope through the model-check plugin API.
The scalar plugin can check selected unbounded claims about mathematical
integers and Booleans. The finite relational and simulation plugin still
covers judgments that the scalar plugin does not accept. The temporal
plugin remains responsible for transition and liveness judgments.

## Protocol

An independent reviewer authored and formed 20 held-out cases before
running the comparison. The reviewer kept the expected verdicts in a
separate file. Each cold worker receives only one case and one backend.
Each selected route runs three times with the backend order alternating.
The runner records which backend dispositions matched the locked labels
and reports aggregates. A conclusive assignment is rechecked through the
native evaluator. Positive simulation relations are reprojected and
checked for matching and initial coverage. The corpus contains no temporal
counterexample paths. The test gate covers those existing routes separately.

Latency is nearest-rank p95 of cold wall-clock time, including process
startup, specification formation, engine execution, and witness checks.
Linux peak process RSS is the largest reported child-process resident set
in KiB. This measure does not add memory used by concurrently running
processes. A benchmark worker timeout or fault has no reliable RSS value. Aggregate
latency across unmatched routes describes the measured workload. Use paired
conclusive routes for any backend performance comparison.

~~~sh
npm run build
UNVIBE_ALLOY_JAR=/path/to/pinned/alloy.jar node scripts/compare-scalar-backends.mjs \
  --cases /path/to/held-out/cases.json \
  --approvals /path/to/held-out/approvals.json --repeat 3
~~~

The evaluator supplies the sealed inputs. The runner reports their digests,
the package lock digest, and the pinned artifacts. The approved labels stay
outside the repository and outside each worker input. The command exits
with an error for a label mismatch, worker fault, or benchmark timeout and
still writes its aggregate. Run the existing clean consumer test gate to
check package discovery and the CLI separately from the benchmark.

## Recorded results

The first sealed run produced 114 trials across 20 cases. Seventy-five
matched the initial expected dispositions. Each of the 39 differences was
a finite claim returning an unsupported result. The independent evaluator
classified 15 Z3 trials as missing the explicit finite evaluator carrier,
9 Z3 trials as using an unsupported scalar domain constructor, and 15 Alloy
trials as exceeding the arithmetic fragment of its finite encoder. The run
recorded no worker faults or incorrect definitive verdicts. The initial
labels and all coverage gaps remain part of the result.

The expanded corpus added two independent inclusion cases. In the
[recorded aggregate](solver-comparison-report.json), 87 of 126 trials across
22 cases agreed with the sealed dispositions. All 12 inclusion trials
matched. Z3 resolved six inclusion trials and natively rechecked each of the
three assignments. The remaining six matched Alloy's unsupported
disposition. Across the complete corpus there were no worker faults or
benchmark timeouts. Alloy rechecked 12 witnesses and Z3 rechecked nine.

| Backend | Verified | Refuted | Unsupported | Inconclusive | Cold p95 | Peak process RSS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Alloy | 15 | 15 | 30 | 3 | 5754 ms | 211412 KiB |
| Z3 | 15 | 6 | 42 | 0 | 3035 ms | 201628 KiB |

Only one case resolved to the same conclusive verdict in both backends.
Its three cold trials gave Alloy a p95 of 3549 ms and a peak of 83884 KiB.
Z3 gave a p95 of 1924 ms and a peak of 197920 KiB on that case.
This overlap is too narrow for an overall performance comparison. The
aggregate reports each backend, judgment and scope separately.

The unbounded route established results outside the legacy finite arithmetic
fragment. On an empty finite argument population, the legacy constructive
path includes a feasibility check and reports empty input as a failure. The
new scalar path checks the universal result condition, which can pass on an
empty domain. Use the separate derived non-vacuity judgment to require an
admitted input. This difference keeps the routes from being interchangeable.

## Keep-or-replace gate

For a future production replacement, require coverage of its supported
judgments, no unresolved semantic discrepancies, and native checks on emitted
witnesses. On matched conclusive routes, require cold p95 latency within a
10 percent margin over the existing route and peak RSS at most 256 MiB in
the same environment. Timing and independent evidence remain part of the
decision even when direct evaluation appears substantially cheaper.


Keep Alloy for its existing finite claims, structured collections and mapped
simulation. Keep Z3 optional for the explicit scalar fragment. The observed
coverage differences block a replacement decision. The direct algorithms
remain a tested experiment over the checked finite projections. The
temporal backend remains configured for behavior and liveness as before.
