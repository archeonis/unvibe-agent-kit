# Unvibe 8 — Complete language specification

**Candidate revision 0.2 | 2026-12-20**

One type algebra for the description of arbitrary agent-produced artifacts. Every named definition is a `type`. A literal or exact structural construction denotes a singleton descriptor; a general type describes alternatives; a truth-domain describes Unit or Never. Refinement, relations, operations, behavioral models, protocols, source and architecture are ordinary libraries, not language-specific declaration categories.

This package supersedes the v7 language/stdlib specification. It contains the complete revised candidate grammar and semantics, all twelve migrated standard libraries plus a generic Refinement library, six migrated examples, an exported-symbol reference, migration guidance, and repeatable review tools. It is not a compiler or verification implementation.

**Repository integration:** The bundled `.uv` examples and libraries explicitly qualify references where module-local definitions collide with imported names. This applies the ambiguity rule in `semantics.md` without changing the referenced definitions. The grammar and semantic text are unchanged.

## Reading order

1. [language.md](language.md) — practical notation and one-algebra reference.
2. [semantics.md](semantics.md) — normative candidate semantic judgments, construct definitions, host obligations, acceptance cases.
3. [grammar/Unvibe_v8.g4](../grammar/Unvibe_v8.g4) — complete combined ANTLR4 grammar.
4. [stdlib-reference.md](stdlib-reference.md) and [stdlib/](../stdlib/) — complete ordinary-source library inventory and responsibility boundaries.
5. [examples/](../examples/) — six complete examples of use.
6. [migration.md](migration.md), [verification-selections.json](verification-selections.json) — migration and preservation of explicitly selected claims, not an executable host API.
7. [design notes](design-notes.md) — supporting library design rationale (non-normative where it discusses migration history).
8. Review scripts and recorded results are available in the original specification bundle.

All language source files and literal source imports use `.uv`. The grammar retains keyword-delimited blocks, no braces, mandatory modules, symbol-only requires/provides, and import of source files or a module wildcard. The host must explicitly select v8 semantics; the extension alone is not a provenance guarantee.

## Standard library inventory

| Module | Responsibility |
|---|---|
| Collection | Finite collections, indices, counting, exact field-set domains |
| Strings | UTF-16 code units, nonempty strings, prefix |
| Relation | Typed binary relations, projections, composition, converse, image, totality and functionality |
| Refinement | Scoped inclusion, typed gluing pairs and coverage, independent scoped admission |
| Operation | Argument/outcome contracts, exact four-slot adapter, operation refinement |
| Graph | Typed graph values, integrity, exact closure, reachability, acyclicity |
| Behavior | Typed LTS, operation adapter, progress, terminal semantics, weak simulation and preservation |
| Session | Recursive global protocol, control compilation, wire LTS |
| Role | Explicit/local roles, projected knowledge sets, choice validation, conjugation and realization |
| Composition | Bound participant product, atomic synchronization, blocked-payload obligations, progress |
| Source | Independent inventory, resolved source graph, declarations and export provenance |
| Architecture | Exact ownership, component/connector structures, dependency/export rules and behavioral contracts |
| Quality | Requirements/profiles/observations, applicable samples and timing requirements |

No library is privileged. Import and requires explicitly express all dependencies. Refinement is a new library, not a reinstated keyword. DES simulation, regex and design tactics remain extensions; no previously unimplemented library is represented as finished.

## Verification and release status

Recorded source checks accepted all 19 source files, all twelve complete Markdown code examples (nine semantic and three language-reference examples) and 20 additional positive syntax fixtures, and rejected all 22 negative syntax fixtures. The qualified-link inventory verifies 19 unique modules, literal file imports, export ownership and acyclic requires dependencies. The direct-call inventory checks 346 definitions, 1598 call sites and 1130 explicit universe-parameter arguments.

Independent finite equation reviews inherited from v7 also cover relational/operation, graph/behavior, protocol/composition, source/architecture, quality/collection and structural product cases. These Python reviews are separate models, not the execution of the migrated UV8 definitions.

Run from the extracted package root, Python 3 standard library only:

    python3 review/check_bundle.py
    python3 review/check_syntax_regressions.py
    python3 review/check_linking.py
    python3 review/check_calls.py
    python3 review/check_product_shapes.py
    python3 review/check_models.py
    python3 review/check_protocols.py
    python3 review/check_source_architecture.py
    python3 review/check_additions.py

The grammar recognizer derives a CFG from the actual g4 and uses its own lexer, rather than generated ANTLR code. No generated parser, complete lexical linker, static formation or type/rank checker, reference evaluator, trusted verifier, or executable semantic parity result is included. This is a complete *specification candidate*, not a released implementation or evidence that all model claims hold. The previous v7 parser implementation plan requires updating before implementation.
