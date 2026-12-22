# Spec-driven property and model coverage acceptance

Baseline `1296778`. Shared canonical domain preparation is in `f11f49d`. The PBT and MBT implementations and focused regression tests are in `b1e0842`. The installed consumer uses the same sampling scenario as the workspace CLI tests.

| Task | Executable acceptance evidence |
| --- | --- |
| T1 | The linked domain reaches a real CLI implementation in exact structural order, and malformed, empty, unadmitted, wrong-arity, or oversized domains produce zero observations. The workspace CLI scenario changes only the spec and refutes the original implementations. |
| T2 | The length-nine mutant is outside the configured size-eight run and is found and replayed at size nine. Controls cover inner collection lengths, finite set cardinality, narrow admitted domains, and the difference between reporting and requiring coverage. |
| T3 | The chosen random command stays shallow while targeted paths expose the deep mutant. Separate checks cover reachable scope, passive events, ambiguous edges, withheld commands, disposal, named model parameters, and insufficient step budgets. |
| T4 | A custom property generator finds and replays a shrunk witness through its reported path. A malformed tuple fails safely. The model driver receives admitted sampled parameters on fresh resets and reproduces the shrunk argument and observed trace. |
| T5 | The CLI scenario compares JSON evidence with the lock, checks read-only listing, and changes tracked inputs, generator identity, coverage settings, and spec independently to expose staleness. The same scenario runs against installed tarballs after the optional tools are installed explicitly. |
| T6 | The installed scenario checks a correct implementation, a repeatable defect, incomplete required coverage, and a spec-only change for both adapters. The workspace gates below cover the integration and regressions. |

An independent reviewer inspected the fixture-to-contract correspondence, inspected the fixes for the identified findings, and recommended accepting the six tasks conditional on the final workspace and tarball gates. Independent runs covered 17 targeted and legacy adapter tests, six selected generated-verifier tests, and the CLI sampling and lock scenario. The main run separately exercised the final source revision.

The results describe empirical coverage of the selected spec domains and configured bounds. General predicate solving, arbitrary recursive generation, and concurrent scheduling are outside this increment. An unavailable boundary remains open. MBT evidence limits displayed model and transition entries in large reports and records the omitted counts. Required coverage still evaluates all planned entries.

## Verification gates

The gate used Node 26.15.0 and Oxlint 1.98.0 through `UNVIBE_TEST_OXLINT`.

| Command | Result |
| --- | --- |
| `npm run build` | Passed |
| `npm test` | 411 passed, zero skipped across Language (187), CLI (7), Verification (211), and scenarios (6) |
| `node scripts/audit-test-run.mjs <workspace test log>` | Passed the no-skip gate and verified the semantic acceptance inventory |
| `node scripts/check-verifier-boundary.mjs` | Passed the neutral dependency and adapter tool checks |
| `npm run pack:check` | Passed the publication file inventory |
| `npm run prepare:pack-cache` | Passed |
| `npm run test:pack` | Passed on the final sources, including a neutral examples run before fast-check installation and the installed PBT and MBT scenario afterward |

T1–T6 accepted on these results.
