# 02 · Language and native stdlib semantics

[Project context](../../README.md#project-context) · [Target architecture](../../architecture/README.md) · [Released semantics](../../../packages/language/reference/semantics.md)

## Why this package exists

Every verifier depends on the meaning of the linked .uv model. Build one canonical semantic route for the released language and use the same path for standard-library declarations and user libraries. Preserve identifiers, source positions and the difference between formation, evaluation, undefinedness and incomplete checking.

## Inputs and ownership

Use K01's shared records, K02's loader boundary, the parser/linker and the released semantic reference. The language owns parsing, linking and immutable source identity. The Lean integration owns canonical formation and semantic judgments. Independent known expected results anchor migrations where two implementations might agree for the wrong reason.

## Handoff and completion

Provide verified translation rules, an exact semantic route, and a packaged stdlib inventory with checks for every export. Include construct interactions and a user-defined library. Verification agents consume linked identities and typed judgments; excluded semantic constructs remain explicit implementation gaps.

## Tasks

- [L01 · Preserve parsing and linkage](l01.md)
- [L02 · Connect canonical scalar semantics](l02.md)
- [L05 · Run the early vertical slice](l05.md)
- [L03 · Cover the released algebra](l03.md)
- [L04 · Check every stdlib export](l04.md)
