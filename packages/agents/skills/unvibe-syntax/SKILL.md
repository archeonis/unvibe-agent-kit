---
name: unvibe-syntax
description: "Explain, write, and repair Unvibe .uv syntax. Use for grammar, spelling, declaration and expression forms, operator precedence, syntax examples, and lexer or parser errors; not for model design or semantic validation."
---

# Unvibe syntax

Use this skill on its own for source notation. Do not start the Unvibe development workflow, change the intended model, or assess its validity for a syntax-only request.

1. Identify the project’s language revision from its tooling or authoritative reference. For v7, use the [syntax reference](references/syntax.md) and the package’s [ANTLR grammar](../unvibe-specification/references/Unvibe.g4). For another revision, use that revision’s grammar; if the revision is unknown, label v7 examples as such. Do not infer the revision from `.uv` or mix revisions.
2. Identify the relevant grammar rule and the context where the source appears. For a parser error, inspect the reported token and the preceding construct for missing closers or punctuation. Show the smallest corrected fragment and explain the rule. Preserve names, annotations, and intent; if several grammatical fixes imply different behavior, ask which is intended instead of guessing.
3. When a compatible local parser is available, parse the complete source with `parseSpecification(source, file)` from `@archeonis/unvibe-language`. For an isolated expression, put it in the appropriate grammatical position in a minimal module; a declaration body and a type annotation are not interchangeable parser contexts. Report `SpecificationSyntaxError` with its location, or say when the example was checked against the grammar but not run. Do not install tooling just to answer a syntax question.

Parsing checks tokens and structure. It does not resolve imports or names, check types, or establish any property. `unvibe-validate` also performs linking and supported static checks, so its failures are not necessarily syntax errors. Keep those findings separate. For a request to design or assess a canonical model, use [unvibe-specification](../unvibe-specification/SKILL.md) instead.
