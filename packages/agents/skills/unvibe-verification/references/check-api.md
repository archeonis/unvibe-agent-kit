# Current check API (inspected snapshot 0.1.0)

The project-side package is @archeonis/unvibe. Check the installed version, exports, Node engine and existing scripts before use. The inspected package declared Node >=26.15.0. No particular CLI or proposed API extension is assumed.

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

The snapshot accepts a single specification entry and member target, optional projectRoot and obligationId; method regression requires regressionId. For module claims or multi-entry/wildcard loading not supported by the installed check version, use explicit traceability plus loadSpecification separately and report the binding gap. Never use workflow tokens or challenge environment variables as ordinary test configuration. Run the existing test command and preserve actual diagnostic causes.
