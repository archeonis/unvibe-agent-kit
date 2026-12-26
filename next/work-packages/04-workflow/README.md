# 04 · Intent, change impact and generation

[Project context](../../README.md#project-context) · [Kernel model](../../architecture/kernel-model.md)

## Why this package exists

Agents must be able to trace the user's intent to canonical claims, revisit the right decisions when those claims change, and regenerate artifacts from the same model. Tooling should expose material omissions and divergent outcomes before a single passing run is mistaken for the intended contract.

## Inputs and ownership

Consume the obligation and dependency identities from verification, the native .uv semantics, and existing usage fixtures. Own intent-to-claim traceability, affected-run selection, challenge workflows and generation boundaries. For a material choice revealed by a challenge, capture the alternatives and obtain the owning decision before changing the contract.

## Handoff and completion

Demonstrate that changing a dependency invalidates affected claims, unrelated current evidence remains reusable, and a challenge links its observed alternatives to the relevant decision. Generation respects selected entries and validates outputs before permitted writes. CLI/LSP/MCP and mutation scenarios reuse the same project and claim identities.

## Tasks

- [W01 · Trace intent and affected decisions](w01.md)
- [W02 · Derive challenges for material gaps](w02.md)
- [W03 · Generate bindings and artifacts](w03.md)
