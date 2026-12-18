# Minimal walkthrough

This illustrative example demonstrates the expected artifact flow, not a pre-executed test result.

User request: "Add a percentage type." Ask only if the existing contract does not establish whether values are integers or fractional and whether endpoints are included. Suppose the user explicitly confirms integers from 0 through 100 inclusive.

Canonical spec (spec/domain.uv):

```unvibe
module Domain
type Percentage = Restricted(Int, x => x >= 0 and x <= 100) end type
provides Percentage end provides
end module
```

Validate the source with the relevant v7 tools. For a TypeScript consumer whose public operation accepts `bigint`, a native test needs no toolkit integration. The predicate follows both inclusive inequalities; the production operation is the observed target.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { isPercentage } from "../src/domain.ts";

test("Domain.Percentage: exact integer membership at the boundaries", () => {
  for (const n of [-1n, 0n, 1n, 99n, 100n, 101n, 2n ** 80n]) {
    assert.equal(isPercentage(n), 0n <= n && n <= 100n, `input ${n}`);
  }
});
```

This scope contains only the listed integer inputs. If the public boundary also accepts other kinds of values, exercise those according to its contract. Do not convert an exact integer to a JavaScript `number` for the comparison.

The assessor compares the manual oracle against both inclusive inequalities, checks actual sample scope and identifies any required non-integer cases missing from that scope. A relevant mismatch against a known defective or inert baseline provides discrimination evidence. Then the implementer supplies the production isPercentage operation and runs the same test. A passing test is scoped evidence, not proof of general correctness.

If the original contract changes to fractional percentages, return to the main agent and update the canonical spec and affected tests before changing behavior. Do not silently adapt the test to the implementation.
