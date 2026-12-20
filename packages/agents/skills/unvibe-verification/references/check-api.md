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

## Obligations and the lock

Use the commands shipped by `@archeonis/unvibe-cli`: `npm exec -- unvibe obligations list`, `status`, `evaluate`, `review RELATION_ID OBLIGATION_ID [BINDING_ID]` and `scaffold MODULE.TERM --implementation FILE#EXPORT [--numbers]`. They need no project scripts or configuration module, and `list` and `status` take `--json`.

There are two kinds of obligation, because establishing them is different work.

- **Reasoned obligations concern the specification itself.** Every typed term (its body has the declared result type) and every refinement (coverage under its gluing, or a total abstraction whose result is in the abstract type) has one. The agent discharges it by reasoning about the declaration, then runs `review RELATION OBLIGATION` (no binding id) to record that. Do this only after the reasoning, never to clear a status. The review reopens when the declaration or a declaration it references changes, not for comments or unrelated declarations. Spec-to-spec questions such as refinement validity stay reasoning; do not build a tool or a test for them.
- **Verified obligations relate code to a declaration**, and they exist only where a test names the declaration with a JSDoc annotation directly before `test('name', ...)`: `@unvibe-verifies Module.name` (a term, type, predicate or refinement), `@unvibe-subject path-or-glob` (the implementation files exercised; otherwise the test file's project-local imports, so add it for code reached through a subprocess, alias or package) and `@unvibe-observes text` (how the artifact's state is observed). Evaluate runs the bound test; review records that you compared the test with the declaration. An annotation is a claim by its author, not evidence. A model-only declaration with no implementation needs no annotation.

`status` reads the lock without writing it and exits 1 for drift, missing reasoning, or a verified obligation that is not corroborated (`--allow-unbound` tolerates verified obligations that have no verifier yet). `corroborated` means no counterexample appeared in what was checked; `reasoned` means the review matches the declaration as it is now. Neither is a proof. A violation challenges an obligation only while its review is current; after a change to the code under test, evaluate, compare, review again, then read status. Do not edit `proof-obligations.lock` by hand: delete it and evaluate again after a format change.

Prefer an oracle from the specification to expectations copied from code. `createTermOracle({ specification, declaration })` gives `admits`, `accepts`, `expected`, `judge` and `candidates()` in specification values and needs no test library, so a hand-written test can take its cases and verdicts from it; an `OracleError` means it could not judge, which is not a pass. Prefer a test derived from the specification for a term over a hand-written example. `unvibe obligations scaffold` writes one that uses `propertyTest` from `@archeonis/unvibe-check/property` (it needs `fast-check`). Its arguments come from the parameter types, and the oracle is the result type plus the term's own value when its body is executable, so the oracle never comes from the implementation. A failing case is a violation. An unsupported type (type-valued parameters, recursive or dependent types), a result of the wrong shape, or a type with no sampled member is an error, not a pass. Sets, lists, maps, products and sums are supported, in the standard host encoding (`Set`, array, `Map`, plain object, `{ tag, value }`; `numbers: true` for `Int` as a number). Review the implementation mapping, because the tool cannot check it.

An optional `unvibe.json` sets `specificationRoot`, `specification`, `moduleSources` and `verification`. An `obligations.config.{mjs,js,mts,ts}` that default-exports `createObligationWorkflow()` replaces the derivation, for verifiers with no test to annotate such as lint (`bindOxlint` with `project: true` verifies the project's own Oxlint configuration); `deriveAnnotatedRelations()` returns the derived relations to extend. Paths may be globs, and a glob that matches nothing is an error. Keep an obligation's correspondence (what to observe, and how it compares to the declaration) distinct from verifier selection (the mechanism). An obligation with a `declaration` derives its reference and comparison from that declaration, so only the subject observation is authored. The fingerprint of a declaration covers the declaration, its description and the declarations it references.

On `CheckError.failure.stage === "freshness"` (kind `setup`), inspect the named binding and review the test's scope, oracle and boundary cases before updating its marker. No observations or reports ran. The fingerprint covers source text and resolved imports transitively from the selected entry, including comments and unrelated declarations in those files. A matching fingerprint is not proof of review or coverage. Prefer an interpreted oracle for the relevant supported subset when it can replace a duplicated predicate without losing the scope or observation checks.

## Optional alternate challenge

For an optional projection sensitivity check (not equivalence or conformance), call `challenge(definition, { alternate: { replaces, file }, project, expected })` from the root export. Use a test-only alternate inside `projectRoot` but outside `spec/`, the same deterministic projection for both linked models, and an independent `expected` value. Relative imports in the alternate resolve from the replaced file's directory, not the fixture's directory. Inspect the result: only `kind: "compared"` with `distinguishes: true` shows that the baseline matched and the alternate did not, for that projection and scope. Setup or observation errors are not evidence of sensitivity. This does not run the implementation.
