---
name: unvibe-specification
description: "Author, validate and refine canonical .unvibe specifications from confirmed intent; assess consistency and decide when refinement is sufficient."
---

# Specification and refinement

Load the [language guide](references/language.md) and use the bundled v6.25 grammar and reference for syntax and semantics. Check the project's actual language revision; if different, use the project's authoritative grammar/reference and report the mismatch. Never invent DSL syntax.

- When creating, naming, moving or organizing canonical spec files, follow [project layout and naming](references/project-layout.md). Select the owning project root and keep semantically related declarations together; create only needed directories.
- Express required domain types, constraints, operations, states, protocols and component contracts at the abstraction level needed. Preserve externally observable intent, assumptions, and exclusions. Mark unresolved intent rather than resolving it by invention.
- Use the installed language loader to check syntax and supported linking/static rules across affected entries. Use [tooling](references/tooling.md). A successful load is not proof of type correctness, satisfiability or refinement semantics.
- Assess consistency, relevant non-vacuity, feasibility, reachability, and compatibility. Use witnesses and selective executable checks where valuable; review-only results remain review evidence.
- Refine when it reduces consequential nondeterminism, decomposes responsibilities, changes representation, or models a material architectural/quality tactic. Preserve abstraction mappings and applicable obligations. Do not reproduce an implementation in the DSL.
- Code is the final cross-language refinement. Stop formal refinement when remaining choices can be delegated and conformance can be evaluated. Read [refinement](references/refinement.md).
- Ask the main agent/user about material unresolved semantics; make no unauthorized specification weakening to accommodate a test or implementation.

Deliver canonical files, changed declaration identities, affected claims, reviewed assumptions, and limits of current static/semantic assessment. Use unvibe-assessor for independent artifact review.
