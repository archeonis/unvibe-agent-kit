# Unvibe 7

Use the [language reference](v7/language.md), [core semantics](v7/core-semantics.md), and [ANTLR grammar](Unvibe.g4) for `.uv` sources. V7 has four declaration forms: `type`, `term`, `predicate`, and `refinement`. Model operations, state machines, protocols, composition, architecture, and quality with ordinary library declarations, not separate syntax. Import only the library modules the specification uses, and declare their required symbols explicitly.

If the project targets a different revision, use its authoritative reference. The v7 validator checks syntax and supported name and module linking rules; it does not implement full type elaboration or evaluation.
