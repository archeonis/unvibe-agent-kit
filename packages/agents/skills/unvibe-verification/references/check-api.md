# Standalone check API (workspace reference 0.1.0)

Use the target project's compatible `@archeonis/unvibe-check` dev dependency (0.1.0 requires Node.js 26.15.0 or later). The agent kit does not install it. Check the project's lockfile and dependency policy before adding it; the published package is on GitHub Packages and pins its language dependency. If the project directly imports language APIs or invokes the validator, declare `@archeonis/unvibe-language` as a direct dev dependency at a compatible version. Prefer the project's test command, or run `node --test` for ordinary Node tests. If the API or compatible runtime is unavailable, retain explicit declaration traceability and report the missing binding or execution.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "@archeonis/unvibe-check";
import { isPercentage } from "../src/percentage.ts";

test("Percentage membership in the observed integer range", async () => {
  await check({
    specification: "spec/domain.unvibe",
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

The assertion callback receives `{ spec, target }`. The structured form awaits `expected`, optional `specification`, then `actual`, stopping at the first error or mismatch against the independent expectation. Observations must survive a strict JSON round trip: return booleans, strings, null, finite numbers other than negative zero, dense arrays, or plain objects of such values. Do not return `bigint` or `undefined`. For example, `evaluateIntegerMembership` from the language API takes a `bigint`; project its boolean `member` only after checking `kind === "evaluated"`. That helper handles direct `self < N` and `self <= N` integer bounds, not compound predicates such as the percentage example. Manual projections are not proof of equivalence.

A check accepts one specification path or an array of paths. For multiple roots, supply the canonical project-relative `entry` for selection. `projectRoot` defaults to the process working directory, not the test file. If running from a monorepo root, for example, use `projectRoot: "packages/orders"`, `specification: ["spec/main.unvibe", "spec/shared.unvibe"]`, and `entry: "spec/main.unvibe"`. Pass `moduleSources` as a map from wildcard module names to project-relative paths.

Use member segment arrays for exact bindings; they do not bypass visibility. The selected entry exposes its local members and explicitly required public members. `target: { module: ["Domain"] }` instead selects a wrapper from the entry and its import closure. Bind the owning declaration and record a nested clause or `satisfies` subject/constraint pair separately. The API does not validate `obligationId` against the specification; it is optional metadata. The regression method requires `regressionId`.

An optional third argument `{ onReport }` observes the selected identity, declared metadata and execution outcome. Setup failures do not call the hook. A hook failure gives `CheckError` with stage `report` or an `AggregateError` if the check also failed. Inspect `CheckError.failure` and `cause` to distinguish setup, execution and mismatch. Reports do not include observation values or establish coverage. Errors can include `scope`, observations and cause messages; avoid sensitive values in test data or redact diagnostics before sharing them.

For an explicit sensitivity check, call `challenge(definition, { alternate: { replaces, file }, project, expected })` from the root export. Use a test-only alternate inside `projectRoot` but outside `spec/`, the same deterministic projection for both linked models, and an independent `expected` value. Relative imports in the alternate resolve from the replaced file's directory, not the fixture's directory. Inspect the result: only `kind: "compared"` with `distinguishes: true` shows that the baseline matched and the alternate did not, for that projection and scope. Setup or observation errors are not evidence of sensitivity. This does not run the implementation.

Import from `@archeonis/unvibe-check/legacy` only when maintaining an existing managed v4 workflow. Never use workflow tokens or challenge environment variables in ordinary test configuration.
