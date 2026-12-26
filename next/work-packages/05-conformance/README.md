# 05 · Implementation conformance

[Project context](../../README.md#project-context) · [SUT and observation boundary](../../architecture/README.md#packages-and-dependency-direction)

## Why this package exists

A valid model can still have an incorrect implementation. Link the same .uv refinement to an actual subject and make its setup, inputs, outputs, effects and observations checkable. Keep finite, sampled and universal guarantees tied to the evidence that supports them.

## Inputs and ownership

Use shared obligation and value records, model refinement semantics, and the existing profile and observer fixtures. This package owns SUT session adapters, model-derived setup, PBT/MBT and runtime replay, source projections and qualitative observations, independent implementation representations, and mutation execution via Stryker. A profile owns transport, stubs and real component wiring.

## Handoff and completion

Provide installed fixtures showing the same refinement across two profiles, seeded counterexample replay, typed source observations and explicit missing evidence. Demonstrate a justified universal path separately from sample or prefix checks. Stryker must distinguish an observed contract violation from a broken baseline or run. Surface and release checks reuse these conformance fixtures.

## Tasks

- [C01 · Bind SUT profiles and observable setup](c01.md)
- [C02 · Generate, target and replay PBT and MBT](c02.md)
- [C03 · Restore static and qualitative observation routes](c03.md)
- [C04 · Check a universal implementation correspondence](c04.md)
- [C05 · Measure discrimination with mutation testing](c05.md)
