# Standalone check API (workspace reference 0.10.0)

Use the target project's compatible `@archeonis/unvibe-check` dev dependency (0.10.0 requires Node.js 26.15.0 or later). The agent kit does not install it. Check the project's lockfile and dependency policy before adding it; the published package is on GitHub Packages and pins its language dependency. If the project directly imports language APIs or invokes the validator, declare `@archeonis/unvibe-language` as a direct dev dependency at a compatible version. Prefer the project's test command, or run `node --test` for ordinary Node tests. If the API or compatible runtime is unavailable, retain explicit declaration traceability and report the missing binding or execution.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "@archeonis/unvibe-check";
import { isPercentage } from "../src/percentage.ts";

test("Percentage membership in the observed integer range", async () => {
  await check({
    specification: "spec/domain.uv",
    target: ["Domain", "Percentage"],
    method: "exhaustive",
    oracle: "specification",
    scope: { integers: [-10, 110] },
  }, () => {
    for (let x = -10; x <= 110; x++) {
      assert.equal(isPercentage(x), x >= 0 && x <= 100);
    }
  });
});
```

Illustrative contract: Domain.Percentage contains integers from 0 to 100. Adapt paths, actual public operation and test runner to the project. This tests the finite interval only and assumes reviewed correspondence. Use broader cases for non-integers if relevant to the public input boundary. A separately implemented oracle must not call isPercentage.

The assertion callback receives `{ spec, target }`; binding and callback completion do not interpret the selected claim. For permitted nondeterministic results, assert relation membership in the callback. Throw on unsupported observations or explicitly record the nonpassing status with the runner; do not silently return. The structured form awaits `expected`, optional `specification`, then `actual`, stopping at the first error or mismatch against the independent expectation. Observations must survive a strict JSON round trip: return booleans, strings, null, finite numbers other than negative zero, dense arrays, or plain objects of such values. Do not return `bigint` or `undefined`. Project exact integers as decimal strings and sets or maps through a documented, lossless deterministic encoding, or use native assertions. Never silently convert an exact integer to an imprecise number. For example, `evaluateIntegerMembership` from the language API takes a `bigint`; project its boolean `member` only after checking `kind === "evaluated"`. That helper handles direct `Restricted(Int, x => x < N)` and inclusive integer bounds, not compound predicates such as the percentage example. Manual projections are not proof of equivalence. For the documented executable v7 subset, `createSpecificationOracle(spec, target.id)` returns a callable membership/predicate oracle and loaded-source provenance. Check for `kind === "ready"` before calling `evaluate([input])` and for `kind === "evaluated"` before using its truth value. Keep manual oracles for unsupported constructs.

A check accepts one specification path or an array of paths. For multiple roots, supply the canonical project-relative `entry` for selection. `projectRoot` defaults to the process working directory, not the test file. Set it explicitly when the runner starts from a different directory. Pass `moduleSources` as a map from wildcard module names to project-relative paths.

Use member segment arrays for exact bindings; they do not bypass visibility. The selected entry exposes its local members and explicitly required public members. `target: { module: ["Domain"] }` instead selects a wrapper from the entry and its import closure. Bind the owning declaration and record the scoped obligation separately. The API does not validate `obligationId` against the specification; it is optional metadata. The regression method requires `regressionId`.

An optional third argument `{ onReport }` observes the selected identity, caller metadata and execution outcome. The optional `oracleOrigin` describes how the oracle was derived, independent of rule kind. `claimId` and `obligationId` are caller labels, not resolved clauses. Put runner-supplied actual seed, case count or bounds in `observationScope`; they are not inferred from declared `scope`. Setup failures do not call the hook. A hook failure gives `CheckError` with stage `report` or an `AggregateError` if the check also failed. Inspect `CheckError.failure` and `cause` to distinguish setup, execution and mismatch. Reports do not include observation values or establish coverage. Errors can include `scope`, observations and cause messages; avoid sensitive values in test data or redact diagnostics before sharing them.

## Optional freshness check for manual oracles

After reviewing a manually derived test against the current canonical claim, call `readSpecificationFingerprint(binding)` with the test's `specification`, `target`, and any `entry`, `projectRoot`, or `moduleSources`. Store the resulting literal as `reviewedSpecificationFingerprint` in the `check()` definition or committed test metadata. The API only reads; do not substitute a value computed during the test or refresh it automatically in CI. Run the normal test command in CI.

For relation obligations, prefer the target project's configured scripts or the commands shipped by `@archeonis/unvibe-cli`: `npm exec -- unvibe obligations list`, `npm exec -- unvibe obligations status`, and `npm exec -- unvibe obligations evaluate`. List states the obligation, status reads current drift without writing, and evaluate updates the version-controlled `proof-obligations.lock`. Review affected bindings explicitly; evaluation must not update their reviewed baselines. When adopting a compatible library version exposing `createObligationWorkflow`, default-export the workflow from `obligations.config.mjs` and wire tests or analyzers to explicit obligations. No project-owned entry scripts are required. Track the subject, reference and verifier inputs independently, including relevant imports and configuration. No `.unvibe/runs` directory is needed. When available, use `formatObligationList` and `formatObligationStatus` for concise terminal and agent output; keep `--json` for programmatic consumers and generated inventory files. Request details or JSON only when the compact summary does not answer the question. With older versions, do not assume these APIs exist.

Use glob patterns for tracked sources instead of enumerating directories in project code, and seed the term obligations with `deriveResultMembershipObligations` rather than copying derived IDs. A glob that matches nothing is an error.

Keep the obligation's artifact correspondence (what to observe on the subject and how it compares to the reference) distinct from verifier selection (which mechanism collects evidence). Where supported, record the former as `correspondence` and use `bindNodeTest` for exact named Node tests or `bindOxlint` for verified source lint and explicit rule fixtures. Prefer these bindings over parsing terminal output. A negative rule fixture passes only when the expected diagnostics are observed; this is not a violation of the rule contract.

To seed a legacy inventory from `.uv` term result annotations, use `deriveResultMembershipPlan({ specification, bindings })`. Each selected entry's terms contribute their own result-membership obligations, including unbound terms. Use the canonical type as the constraint rather than repeating its invariant in the plan. Bind only to known obligation IDs.

For verification plans with adapters, prefer `runLockedVerificationPlan(plan, adapters)`. Keep reviewed fingerprints in the version-controlled `proof-obligations.lock`, not in plan or binding source files. After reviewing a binding, record it explicitly with `writeVerificationLock(plan, { review: [{ obligationId, bindingId }] })`. A normal lock write does not refresh reviews. This workflow is separate from the optional freshness parameter on individual `check()` calls.

On `CheckError.failure.stage === "freshness"` (kind `setup`), inspect the named binding and review the test's scope, oracle and boundary cases before updating its marker. No observations or reports ran. The fingerprint covers source text and resolved imports transitively from the selected entry, including comments and unrelated declarations in those files. A matching fingerprint is not proof of review or coverage. Prefer an interpreted oracle for the relevant supported subset when it can replace a duplicated predicate without losing the scope or observation checks.

## Optional alternate challenge

For an optional projection sensitivity check (not equivalence or conformance), call `challenge(definition, { alternate: { replaces, file }, project, expected })` from the root export. Use a test-only alternate inside `projectRoot` but outside `spec/`, the same deterministic projection for both linked models, and an independent `expected` value. Relative imports in the alternate resolve from the replaced file's directory, not the fixture's directory. Inspect the result: only `kind: "compared"` with `distinguishes: true` shows that the baseline matched and the alternate did not, for that projection and scope. Setup or observation errors are not evidence of sensitivity. This does not run the implementation.
