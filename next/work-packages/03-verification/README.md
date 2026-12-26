# 03 · Verification paths and evidence

[Project context](../../README.md#project-context) · [Kernel model](../../architecture/kernel-model.md) · [Obligation catalog](../../../docs/plans/08-verification-obligation-catalog.md)

## Why this package exists

Well-formed declarations and promises must produce the applicable proof obligations. The original judgment, assumptions and semantic scope need to survive routing, solver output and replay. A bounded result, solver conclusion, formal proof and observed counterexample carry different evidence.

## Inputs and ownership

Start from the kernel run contract and canonical language route. Derive scopes from linked types and claims, including explicitly narrowed variants. Provide the general Lean route and eligible specialized Z3, TLC and migration-period Alloy checks. This package owns model-side gluing, simulation and replay semantics; concrete artifact observations belong to the conformance package.

## Handoff and completion

Deliver route eligibility and correspondence, portable evidence recheck, and checked lemma dependencies. Show that unsupported specialized search preserves the original general path, and that narrower, stale or tampered evidence cannot close the wrong claim. Workflow, conformance and quality consume these guarantees.

## Tasks

- [V01 · Derive obligations and preserve scope](v01.md)
- [V02 · Check proofs, lemmas and portable evidence](v02.md)
- [V03 · Restore behavior and temporal checks](v03.md)
- [V04 · Migrate scalar and relational search](v04.md)
- [V05 · Close model refinement and evidence contracts](v05.md)
