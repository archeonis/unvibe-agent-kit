# Repository instructions

- Unvibe 8 is the target language. Replace the v7 implementation rather than preserving backward compatibility or adding permanent dual-version APIs. Temporary migration scaffolding must have a removal path; do not reinterpret v7 evidence as v8 evidence.
- Keep changes in small, logically cohesive commits. Verify each increment with the applicable checks, then commit it locally with a message describing the change. Do not mix unrelated refactors, language changes, and generated artifacts except where the artifacts belong to the same change. Do not push or publish without explicit authorization.
- Keep syntax, linking, semantic formation, evaluation and verification evidence distinct. Report unsupported or incomplete judgments explicitly; never treat them as false, passed, or proved.
