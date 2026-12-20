# Unvibe language and refinement specification

Candidate revision 0.3. The repository uses `.uv` and the unversioned `Unvibe.g4` grammar. Local references are qualified where wildcard imports would otherwise introduce ambiguity.

- [Language](language.md), [semantics](semantics.md), and [ANTLR grammar](../grammar/Unvibe.g4)
- [Standard library](stdlib-reference.md), [examples](../examples/), and [migration](migration.md)
- [Proposed TypeScript API](typescript-api.md) and [draft declarations](api/index.d.ts)
- [Illustrative host selections](verification-selections.json) and [behavioral refinement rationale](behavioral-refinement.md)

The shipped libraries are Collection, Strings, Relation, Graph, Refinement, Operation, Behavior, Session, Role and Composition. Source, Architecture and Quality are no longer part of the distribution. Historical notes describe earlier candidates, not current exports. The illustrative code-refinement case is a model fixture and not evidence of executing an implementation. The API draft is not executable merely because its declarations are distributed as reference material.
