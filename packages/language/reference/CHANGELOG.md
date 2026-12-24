# Changelog

## Language package 0.12.0

- Load specifications from versioned packages and link refinements declared in `.uv` source.

## Language package 0.11.0

- The filesystem loader accepts editor buffers for existing canonical project sources and their imports.

## Language package 0.10.0

- Scoped refinements support deadlock freedom, leads-to, finite inhabitation and point construction.

## Language package 0.9.0

- Finite model refinement declarations can select safety for an LTS or Machine and simulation for a mapped refinement. An external scope selects the bounded analysis and evidence inputs.
- The verification workflow checks saved witnesses and counterexample paths against the current model and scope. The bundled handshake is exercised in the clean-install suite.

## 8-candidate-0.3 — 2026-12-20

- General result inclusion via `: T`; constructive point result via `: point T`. Existing point contracts preserved explicitly. No separate term or refinement declaration.
- Unified artifact/model refinement semantics and proposed TypeScript API with independent trusted acquisition and verification between abstract and concrete endpoints.
- Retained only Class 1 and Class 2: Collection, Strings, Relation, Graph, Refinement, Operation, Behavior, Session, Role, Composition. Removed Source, Architecture, Quality from distribution.
- Refinement adds ActualIncluded, Witnesses, CoversActual for actual finite points and relations; delegates FieldSet to Collection. Operation and Behavior reuse these while retaining specialized coverage, input and behavioral constraints.
- Renamed role realization to RefinementRecord/ValidRefinement and composition binding to ParticipantAssignment/AssignedPlan; the association of a participant to a machine is distinct from the actual refinement claim. Exact labels migrated.
- Added code-refinement illustrative DSL example, API declaration contract and verification lifecycle; updated language and semantic reference, migration, symbol tables, checks.

## 8-candidate-0.2 (previous)

Consolidated the single type algebra with explicit Quote/El, record/product distinction, truth domains, unified declarations and ordinary libraries. Previous constructive annotations meant point contracts; their meaning is now preserved by explicit point modifiers.
