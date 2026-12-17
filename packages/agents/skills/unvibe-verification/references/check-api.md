# Standalone check API (workspace reference 0.1.0)

The project-side package is `@archeonis/unvibe`, with Node.js >=26.15.0. Verify the installed revision before relying on features documented here. Use the existing test command or run `node --test` for ordinary Node tests.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "@archeonis/unvibe";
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

The callback receives { spec, target } for inspection. A structured call may instead accept { expected, specification?, actual } callbacks returning losslessly JSON-serializable observations. The independent expected value is compared to the optional specification projection and actual projection. Manual projections are not proof of equivalence.

A check accepts one specification path or an array of paths. For multiple roots, supply the canonical project-relative `entry` for the selection. Use member segment arrays for exact bindings and `target: { module: ["Domain"] }` for a module wrapper. Pass `moduleSources` as a map from wildcard module names to project-relative paths. `projectRoot` and `obligationId` are optional; the regression method requires `regressionId`.

An optional third argument `{ onReport }` observes the selected identity, the declared metadata and the outcome of an executed check. It does not report observation values or establish coverage. Never use workflow tokens or challenge environment variables as ordinary test configuration. Preserve actual diagnostic causes.
