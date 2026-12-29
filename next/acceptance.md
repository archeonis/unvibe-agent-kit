# Candidate acceptance evidence

[Project context](README.md) · [Definition of done](../docs/plans/08-verification-obligation-catalog.md#definition-of-done) · [Acceptance model](spec/delivery.uv)

## From a task to verified evidence

Before changing behavior, record the task's .uv declarations and a derived independent check in a Git revision. Commit the declarations and oracle before the corresponding behavior change. Where a large task has several increments, keep that order for every increment and record their provenance with the criterion evidence. An audit or modeling task with no behavior change records its reason and receives independent confirmation. A task may exercise a legitimate open or refuted judgment; the **check** succeeds only if that outcome and scope were expected.

A criterion that names observable behavior links to an exported .uv declaration. The binding checker verifies its existence and the gate checks evidence receipts. The reviewer still checks whether the declaration expresses the actual rule, whether the oracle distinguishes a real violation, and what the observed evidence establishes. A linked declaration, a process exit code and file integrity alone do not establish conformance.

## Gates and reviewed inventory

- Q01 audits the construction–obligation–judgment matrix for its predecessors. The independently reviewed list of required rows comes from the released semantic reference and obligation catalog, including relevant interactions. It is not constructed from the rows that happened to run.
- Q03 binds all core tasks to acceptance evidence from one exact packed candidate. CoreReady requires faithful scope and premises, native stdlib coverage, combined proof/solver/SUT paths, all installed public surfaces, current capability parity, all core criterion bindings, absence of the legacy production fallback and a rollback exercise.
- Receipts for Q03 and D05 record their readiness observations, including negative guard tests and installed candidate checks. The final gate verdict is produced by evaluating the receipts. No input receipt asserts that this same gate invocation has already passed.
- D05 rechecks Q03's conditions on the final candidate and includes the final DES evidence and bindings on that same candidate. Actual replacement and publication remain separately authorized actions.

For every matrix key, retain the applicable derivation, general route, specialized route entry conditions, translation correspondence, input/scope, evidence strength, valid result, refutation or rejected witness, justified open result and replay. When a particular case or route does not apply, cite the contract and why. For example, a Lean proof of an original model does not replace Stryker's empirical discrimination route. Preserve versioned replay inputs and independent review of any trust-policy rerun without a certificate.

## Execute the candidate gate

Run from the clean candidate checkout with the baseline harness available. H03 wires the actual runner outputs and review system to the evidence bundle. Store the bundle outside the candidate tree so it can name the candidate commit. The local checker reads receipts and their hashes; the trusted CI path must produce the receipts from real runs and validate the assessor's review provenance. The candidate job obtains receipts from approved runners under trusted workflow identity. The independent review binds the candidate, package digest, inventory and task digests to an authenticated review source. Verify this provenance outside the local schema/hash checker before treating a gate as accepted. Hand-authored receipts are suitable for testing the checker only.

Reuse prior checked evidence automatically when semantic dependencies, scope, subject, engine and translator identities and trust policy still match. Record the original receipt and the checked reuse basis. Issue a new candidate-bound receipt after verifying that basis. Changes to any dependency invalidate affected receipts. Keep independent review for material judgment, assumptions, inventory and trust-policy changes and for final exact-candidate gates. Run final clean package, public entry point and integration checks on the gated artifact.

Use Agent OS Inbox for acceptance and maintainer decisions on the exact candidate revision. The **Verify Unvibe candidate evidence** workflow still checks hosted candidate provenance. It retrieves the original main-branch run attempt and its artifact through GitHub, checks the server-provided archive digest, and validates the packed candidate digest.

The current provenance verifier requires its existing GitHub comment record. For `smoke` it validates the decision, reviewer, gate, candidate, package digest and receipt digest. For Q03 and D05 it validates the inventory, task and review digests in place of the receipt digest. It checks the comment author's GitHub login and reviewer independence from the run initiators and recorded task owners. This provenance check remains required pending the Agent OS trust binding. Report missing provenance as open in Agent OS and preserve the gate.

The H03 workflow emits `candidate-smoke-<attempt>` and `baseline-acceptance-<attempt>`. A final gate requires its own approved `candidate-Q03` or `candidate-D05` job and exact `candidate-<gate>-<attempt>` artifact containing `evidence.json` and the referenced files. Until those runners exist, the trusted final gate refuses an incomplete run. The local `check-plan` gate remains available for model and integrity diagnostics.

A reused criterion receipt identifies the original trusted `gate` and `runId` inside its `reuse` record. The verifier obtains the original result from that run, checks the semantic dependency fingerprint, and rejects a different outcome or a chained reuse record. Multiple criteria referring to the same original run share one verified download during gate execution. Q02 and D05 receipts always require execution against the final candidate.

```sh
node next/check-plan.mjs --accept H02
node next/check-plan.mjs --gate Q03 /path/to/evidence.json
node next/check-plan.mjs --gate D05 /path/to/evidence.json
```

| Manifest field | Producer and contents |
| --- | --- |
| `gate`, `candidate`, `packageArchive` | Gate producer supplies gate ID, full candidate commit and the archive or packed-install bundle. A file reference is `{path, sha256}`, relative to the evidence directory. Every receipt identifies the same commit and archive SHA-256. |
| `tasks` | One entry per task in the gate ancestry, including the gate task itself. Each entry has `owner` and `criteria`, a map from stable criterion ID to receipt reference. A task with .uv bindings supplies `increments[]`. Each increment records `bindings` (triples of criterion ID, spec path and qualified declaration), `specRevision`, `oracleRevision`, `oraclePath` and the first behavior-changing `behaviorRevision`. For an audit, record `noBehaviorChangeReason` instead of a behavior revision. The increments collectively cover the task’s bindings, including declarations updated in later increments. |
| Criterion receipt | The runner records `criterion`, `candidate`, `packageSha256`, `checkStatus`, `command`, `subject`, `scope` and `outcome`. The output must show what the linked check established, including any expected open status and the evidence basis. |
| `inventory` | Reference to JSON with independently reviewed requirements and checked rows. The object contains `requirements` and `rows`. Each requirement is `{key, generalRouteRequired, replayRequired}`. A key consists of `construction`, `family` and `judgment`. Rows use the .uv `CoverageRow` fields and a `record` receipt reference. Each key occurs exactly once in each array. The checker rejects duplicates, including identical records, before conversion to .uv maps and sets. Each corresponding row field is `{kind: "Checked", ref: "..." }` or `{kind: "Inapplicable", ref: "..." }`. The ref identifies checked evidence or an independently accepted applicability reason. A required route cannot be marked inapplicable. The receipt repeats both dispositions, the key and candidate/archive identity, and points to reviewed `correspondence` evidence. |
| `review` | Reference to the trusted independent review record, with `gate`, `candidate`, `packageSha256`, `inventorySha256`, `tasksSha256` (SHA-256 of UTF-8 `JSON.stringify(manifest.tasks)`), `reviewer`, `decision` and the list of reviewed `tasks`. It includes `evidenceOnly` for explicitly justified tasks without a behavior revision, `core` containing the checked acceptance observations, and `final` for D05. |

Negative gate cases include duplicate or conflicting coverage keys, a forged trusted-runner receipt, an invalidated reused receipt, a missing task/criterion, missing artifact or altered digest, unreviewed task set, self-review, late specification/check, stale candidate, missing semantic interaction and a different DES candidate. The same acceptance record format can point to an approved scoped result, a replayed violation or a justified open judgment, depending on the criterion.
