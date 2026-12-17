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

The relevant language revision and specification must be validated before relying on this example. The main agent asks the verifier to derive a membership check from Domain.Percentage and the agreed public contract; pass the intended input boundary, but not a proposed algorithm. The example in unvibe-verification/references/check-api.md tests a finite integer interval and rejects invalid integers above and below the boundary.

The assessor compares the manual oracle against both inclusive inequalities, checks actual enumeration bounds and identifies any required non-integer cases missing from that scope. A relevant mismatch against a known defective or inert baseline provides discrimination evidence. Then the implementer supplies the production isPercentage operation and runs the same test. A passing test is scoped evidence, not proof of general correctness.

If the original contract changes to fractional percentages, return to the main agent and update the canonical spec and affected tests before changing behavior. Do not silently adapt the test to the implementation.
