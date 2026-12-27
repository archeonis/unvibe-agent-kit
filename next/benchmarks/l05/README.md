# L05 counter benchmark

Use the frozen `EarlyCounter.Advance` definition in [the linked L05 model](../../spec/language/early-integration.uv). Both routes run the same scalar transition with inputs cycling through 0, 1, and 2. Assert the exact results before recording the timings. Each request evaluates one transition, so the two throughput rates are equal for this workload.

Run from a Linux checkout with Node 26.15.0, the verified H01 package consumer, and the pinned Lean 4.19.0 installation. Use a quiet machine for the timing run.

```sh
npm --prefix next ci --ignore-scripts --no-audit --no-fund
npm --prefix next run build:contracts
npm --prefix next run build:language
UNVIBE_BASELINE_CONSUMER=/path/to/h01-consumer \
  UNVIBE_LEAN_TOOLCHAIN=/path/to/lean-4.19.0-linux \
  python3 next/benchmarks/l05/run.py next/benchmarks/l05/cloud-samples.json
```

The driver runs the release and candidate in separate fresh Node processes. Each of seven cold samples starts with source linking and ends after the first exact step. Candidate cold timings include a fresh toolchain verification and Lean process startup. Warm timing excludes the first nine operations and uses 36 timed steps on a single snapshot and worker. P95 uses nearest rank. Memory is the maximum sampled sum of process-tree RSS on Linux, at approximately 20 ms intervals plus collection overhead. Shared pages can be counted in more than one process.

The candidate can use a native worker built before the timing run. The build command verifies the pinned Lean archive before extraction, builds and smoke-tests the worker, and prints the digest of its manifest. Supply that digest from the trusted build alongside the manifest path:

```sh
native=/absolute/path/to/new/native-worker-directory
native_sha=$(node next/scripts/build-native-lean-worker.mjs /path/to/lean-4.19.0-linux.tar.zst "$native")
UNVIBE_BASELINE_CONSUMER=/path/to/h01-consumer \
UNVIBE_LEAN_TOOLCHAIN=/path/to/lean-4.19.0-linux \
UNVIBE_LEAN_NATIVE_MANIFEST="$native/manifest.json" \
UNVIBE_LEAN_NATIVE_MANIFEST_SHA256="$native_sha" \
  python3 next/benchmarks/l05/run.py next/benchmarks/l05/native-cloud-samples.json
```

The candidate measurement records the manifest and executable digests. Cold timing includes checking the pinned toolchain, verifying the artifact against the configured manifest digest, and starting its process. Building the native worker is a separate step. With no native manifest configured, the candidate uses the Lean interpreter route.

The candidate proof workload has two attempts with a fixed 25 s Lean invocation budget. The guarded transition must prove and the unguarded transition must remain open. The released induction translator cannot lower the conditional transition, so its proof yield is recorded as incomparable. A separate candidate request is canceled once it has been dispatched, then the next request must recover with its own result. The released in-process scalar route has no corresponding live worker cancellation. The recorded manual-invocation count is for running one ready workload after setup.

[Raw Cloud samples](cloud-samples.json)

## Observed comparison

| Measurement | Pinned release 0.13.0 | Candidate |
| --- | ---: | ---: |
| Cold request p95 | 126 ms | 14.92 s |
| Warm request p95 | 0.018 ms | 2.94 ms |
| Model load p95 | 118 ms | 158 ms |
| Peak sampled process-tree RSS | 109 MiB | 1,047 MiB |
| Warm evaluations and transitions per second | 113,069 | 1,364 |
| Proof outcomes on guarded and unguarded inputs | Incomparable | 1 checked, 1 open |
| Cancellation acknowledgement and recovery | Incomparable | 29 ms and 1.49 s |
| Ready workload invocations | 1 | 1 |

Toolchain verification and Lean startup are included in the cold candidate measurement. They are outside the warm request timings. Compare interactive edit and request work against the model-load and warm budgets after the worker is ready.

## Targets proposed for independent review

Use these targets on the recorded workload and comparable Linux hardware. They are rounded from the measured candidate values with headroom of approximately 1.2–1.7× for the repeatable latency and memory measurements. The throughput floor retains approximately two-thirds of the measured rate. Keep a distinct measurement for newly composed models, full LSP requests, and larger conformance traces.

| Downstream scope | Target and tolerance |
| --- | --- |
| L03 same scalar fixture | Cold p95 ≤ 20 s, warm p95 ≤ 5 ms, peak sampled RSS ≤ 1.25 GiB, and at least 900 warmed evaluations per second. Exact values and classifications have zero tolerance for deviations. |
| C02 same three-step fixture | Bounded trace `0,1,2,2` remains observed, `0,1,2,3` remains a rechecked violation, and missing observations stay open. Allow zero verdict or trace differences. Track the observation transport separately from the scalar-throughput floor. |
| U02 linked model and warmed worker | Link p95 ≤ 250 ms, warmed scalar p95 ≤ 5 ms, cancellation acknowledgement ≤ 100 ms, and the next cold-worker request completes within 3 s. Report full editor round trips separately. |
| V02 fixed counter proof | One checked guarded proof and zero checked mutant proofs under a 25 s budget per Lean invocation. Preserve exact proof input identity and the distinction between checked evidence and an open attempt. |
