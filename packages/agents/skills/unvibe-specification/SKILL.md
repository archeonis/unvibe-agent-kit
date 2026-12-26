---
name: unvibe-specification
description: "Author, validate and refine canonical .uv specifications from confirmed intent; assess consistency and decide when refinement is sufficient."
---

# Specification and refinement

Load the [language guide](references/language.md) and use the bundled grammar and reference for syntax and semantics. Check the project's actual language revision; if different, use the project's authoritative grammar/reference and report the mismatch. Never invent DSL syntax. For syntax-only questions or parser diagnostics, use [unvibe-syntax](../unvibe-syntax/SKILL.md).

- When creating, naming, moving or organizing canonical spec files, follow [project layout and naming](references/project-layout.md). Select the owning project root and keep semantically related declarations together; create only needed directories.
- Use the [stdlib modeling guide](references/stdlib-modeling.md) to choose reusable types and predicates for the claim. Follow its examples from single-call contracts through source policies and composed protocols.
- Model the selected verified slice, its dependencies and any shared invariant it can affect. Use the [abstraction and ownership table](../unvibe/references/vertical-slices.md) to place domain rules, protocol, environment, architecture, observation mapping and delegated details. Preserve externally observable intent, assumptions and exclusions. Carry forward open choices for later slices.
- Use the installed language loader to check syntax and supported linking/static rules across affected entries. Use [tooling](references/tooling.md). A successful load is not proof of type correctness, satisfiability or refinement semantics.
- Use [specification analysis](references/specification-analysis.md) for consistency, non-vacuity, feasibility, reachability and compatibility. Validate relevant witnesses against the canonical clauses; retain executable model checks only when they earn their maintenance cost.
- Apply [adaptive refinement](references/refinement.md). Intent, abstract system, architecture, concrete design and code are lenses, not required levels. Distinguish preservation under a mapping from decomposition, views and elaboration. Justify intermediate models and assess both missing and redundant detail.
- Stop when a meaningful oracle and observation mapping are feasible and remaining choices are safely delegated. Code is the final cross-language refinement.
- Identify the subject and canonical reference before deriving relational obligations. State the required relation (such as implementation conformance or specification refinement), and identify each obligation's declaration, clause, and scope. Do not duplicate constraints already expressed by types. Keep formation, executable specification judgments, and qualitative reasoning distinct. Use `abstract truth` to select a parameterless truth claim and a [concrete refinement](../unvibe-verification/references/concrete-refinements.md) when a claim governs an observed artifact. Keep provider configuration in the verification host or its explicit binding. Executable refinements link the artifact in .uv and use typed SUT hooks when needed. A selected judgment covers its stated claim and scope. When editing an existing contract, update the affected obligations and ask the verifier to re-review linked checks, not just rerun them or refresh their review markers. See [verification planning](../unvibe-verification/references/verification-planning.md).
- Ask the main agent/user about material unresolved semantics; make no unauthorized specification weakening to accommodate a test or implementation.

Deliver canonical files, changed declaration identities, affected claims, reviewed assumptions, and limits of current static/semantic assessment. When delegation is authorized and available, use `unvibe-assessor` for independent artifact review. Otherwise, apply the relevant assessment rubric yourself and label the result as self-review.
