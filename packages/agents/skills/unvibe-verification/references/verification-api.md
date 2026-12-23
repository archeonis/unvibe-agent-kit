# Standalone check API (workspace reference 0.19.0)

Use the target project's compatible `@archeonis/unvibe-verification` dev dependency (0.19.0 requires Node.js 26.15.0 or later). The agent kit does not install it. Check the project's lockfile and dependency policy before adding it; the published package is on GitHub Packages and pins its language dependency. If the project directly imports language APIs or invokes the validator, declare `@archeonis/unvibe-language` as a direct dev dependency at a compatible version. Prefer the project's test command, or run `node --test` for ordinary Node tests. If the API or compatible runtime is unavailable, retain explicit declaration traceability and report the missing binding or execution.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "@archeonis/unvibe-verification";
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

The assertion callback receives `{ spec, target }`; binding and callback completion do not interpret the selected claim. For permitted nondeterministic results, assert relation membership in the callback. Throw on unsupported observations or explicitly record the nonpassing status with the runner; do not silently return. The structured form awaits `expected`, optional `specification`, then `actual`, stopping at the first error or mismatch against the independent expectation. Observations must survive a strict JSON round trip: return booleans, strings, null, finite numbers other than negative zero, dense arrays, or plain objects of such values. Do not return `bigint` or `undefined`. Project exact integers as decimal strings and sets or maps through a documented, lossless deterministic encoding, or use native assertions. Never silently convert an exact integer to an imprecise number. In the executable fragment, use `compileDeclaration(spec, target.id)` and check `kind === "formed"` before observing membership, point values, or truth. A diagnostic is not evidence; use a separately derived observation for unsupported constructs.

A check accepts one specification path or an array of paths. For multiple roots, supply the canonical project-relative `entry` for selection. `projectRoot` defaults to the process working directory, not the test file. Set it explicitly when the runner starts from a different directory. Pass `moduleSources` as a map from wildcard module names to project-relative paths.

Use member segment arrays for exact bindings; they do not bypass visibility. The selected entry exposes its local members and explicitly required public members. `target: { module: ["Domain"] }` instead selects a wrapper from the entry and its import closure. Bind the owning declaration and record the scoped obligation separately. The API does not validate `obligationId` against the specification; it is optional metadata. The regression method requires `regressionId`.

An optional third argument `{ onReport }` observes the selected identity, caller metadata and execution outcome. The optional `oracleOrigin` describes how the oracle was derived, independent of rule kind. `claimId` and `obligationId` are caller labels, not resolved clauses. Put runner-supplied actual seed, case count or bounds in `observationScope`; they are not inferred from declared `scope`. Setup failures do not call the hook. A hook failure gives `CheckError` with stage `report` or an `AggregateError` if the check also failed. Inspect `CheckError.failure` and `cause` to distinguish setup, execution and mismatch. Reports do not include observation values or establish coverage. Errors can include `scope`, observations and cause messages; avoid sensitive values in test data or redact diagnostics before sharing them.

## Optional freshness check for manual oracles

After reviewing a manually derived test against the current canonical claim, call `readSpecificationFingerprint(binding)` with the test's `specification`, `target`, and any `entry`, `projectRoot`, or `moduleSources`. Store the resulting literal as `reviewedSpecificationFingerprint` in the `check()` definition or committed test metadata. The API only reads; do not substitute a value computed during the test or refresh it automatically in CI. Run the normal test command in CI.

## Obligations and the lock

Use [`.uv` refinement declarations and concrete manifests](concrete-refinements.md) for supported automatically selected checks. For explicit host integration, export named `refinement(...)` bindings from trusted TypeScript modules and attach the verifier instances. A TypeScript `specificationObligation(...)` selects a model judgment without an implementation subject. Keep the claim and correspondence distinct from the chosen mechanism. `npm exec -- unvibe verify --list --json` reads the inventory and freshness without running verifiers or writing state. `npm exec -- unvibe verify` runs selected checks and records them in `proof-obligations.lock`. Use `--obligation KEY_OR_ID` to narrow execution. No separate review command is required, and older JSDoc annotations or review records are not evidence in this workflow.

Prefer a canonical point oracle for the supported fragment. Use the `property` or `model` adapter for generated cases, the `examples` adapter for explicit points or named Node tests, and `@archeonis/unvibe-verification/cli-session` (data-only fixture, steps and selectors) or `cli-observer` to observe a real CLI, `@archeonis/unvibe-verification/typescript` (`typescriptFacts`, `callSession`) to observe compiler facts and call the tracked module on a fixture project built in `.uv`, and the TypeScript observation plugin for static `.uv` policies over syntax and resolved dependency edges. Unsupported claims, incomplete coverage and absent observations cannot supply a passing check. A qualitative judgment is not executable or exhaustive evidence.

On `CheckError.failure.stage === "freshness"` (kind `setup`), inspect the named binding and review the test's scope, oracle and boundary cases before updating its marker. No observations or reports ran. The fingerprint covers source text and resolved imports transitively from the selected entry, including comments and unrelated declarations in those files. A matching fingerprint is not proof of review or coverage. Prefer an interpreted oracle for the relevant supported subset when it can replace a duplicated predicate without losing the scope or observation checks.

## Optional alternate challenge

For an optional projection sensitivity check (not equivalence or conformance), call `challenge(definition, { alternate: { replaces, file }, project, expected })` from the root export. Use a test-only alternate inside `projectRoot` but outside `spec/`, the same deterministic projection for both linked models, and an independent `expected` value. Relative imports in the alternate resolve from the replaced file's directory, not the fixture's directory. Inspect the result: only `kind: "compared"` with `distinguishes: true` shows that the baseline matched and the alternate did not, for that projection and scope. Setup or observation errors are not evidence of sensitivity. This does not run the implementation.
