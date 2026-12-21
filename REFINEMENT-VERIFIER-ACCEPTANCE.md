# Refinement verifier acceptance record

## Task 01 — Canonical contracts and migration inventory

Reviewed commit `b14b140`. Task acceptance self-review (no independent interim review required for Task 01).

| Criterion | Check and actual result | Covers | Does not cover |
|---|---|---|---|
| Binding, named specification-only obligation, claim, status, evidence and state contracts | Read `REFINEMENT-VERIFIER-CONTRACT.md` against the plan and goal; all are defined, including empty binding behavior and selected semantic versus qualitative evidence. | Public semantics and persisted-state requirements. | Runtime behavior, adapter isolation and drift; Tasks 02–04 and 09. |
| Exact static claim forms and allowed/forbidden fixtures | `npm run build:libraries` then `node scripts/check-verifier-contract.mjs` passed: all three document claims formed and their point contracts verified. Reviewed the positive/negative fixture recipes. | Canonical parsing, formation and evaluation of the claim values, and specified fixture outcomes. | Actual dependency analysis, lint execution and coverage of the subject files; Tasks 07–08. |
| Complete migration disposition | Compared the CLI help, Verification root exports and package subpaths, auto-configuration paths and lock to the migration table. Every current workflow entry point has a disposition. | Planned CLI, library, config and state cutover and retained utilities. | Removal and offline installed-consumer behavior; Tasks 11–12. |
| Positive and negative cases for all required verifiers | Compared the fixture matrix and static recipes to the required verifier list. Semantic, examples, Node tests, properties, model-based checks, ArchUnitTS, lint, judge/Pi and pinned artifact each have both paths. | Acceptance case inventory, not executed tests. | Adapter execution or independent review of their implementations. |

No open Task 01 criteria. This gate establishes the contract and inventory only.

## Task 02 — Explicit bindings and in-memory plan (open)

Independent interim review `db6881c300532c953a14978a06bc9b040` rejected `f46c2f6`. The initial three tests showed explicit symbol resolution, deterministic IDs, unbound and specification-only obligations, and no subject execution, but missed malformed planner inputs and realistic TS exports. Reproduction command: `node --test packages/verification/tests/check/binding-plan.test.ts` (after `npm run build:libraries`).

| Criterion | Reproducible counterexample and correction |
|---|---|
| Resolve real exported subjects without execution | A namespace containing only an interface was accepted as an executable export; a destructured runtime export and an explicitly named type re-export were missed. The regression checks rejection of `Types`, successful resolution of `increment`, and tracked provenance of `InputAlias` across `subject.ts` and `types.ts`. |
| Reject malformed binding data without verifier execution | A getter-backed binding entry ran when the planner read it. Regression adds getters both on the map entry and on binding options; both must be rejected and the call counter remain zero. |
| Require each required key to name a verifier | `require: new Array(1)` passed old iteration checks and silently made the only verifier optional. The regression requires rejection of that sparse array. |

The expanded fixture failed before the correction and all five tests pass after it. This covers direct and explicitly named local re-exports, not general TypeScript type checking, implicit package resolution or `export *` inference. Independent re-review `df9b61a2496fb85331de6303b8bc40e57` rejected `0ee84d2`. The same two criterion/root-cause families recurred: `defineRefinements` and `refinement` materialized accessor-backed data before planner validation, and literal-path export lookup did not resolve TypeScript source for a NodeNext `./impl.js` re-export. Sparse required-key validation passed source review.

Second-finding approach change: validate and copy descriptor-backed data through a shared decoder used at both the public helper boundary and the planner boundary, rather than adding checks after helper reads. Resolve the module leg of each named export independently of declaration classification, with bounded NodeNext source substitutions and canonical provenance, rather than applying a declaration lookup to the emitted path. A real binding-module fixture will call the public helpers; a source-only NodeNext fixture will name the emitted extension and require both files in the result. These probes distinguish the new approaches from the prior ones. Review `d400873eacba52f3a06eb46fd8552e1c1` confirmed both prior reproducers fixed, but predicted that `import { run } from "./leaf.mjs"; export { run };` would fail in a three-file named export chain. A fresh build of `a4e8fe8` resolved all three files without a code change: Oxc emits the imported module and name directly in its static-export metadata for this syntax. Commit `5d1e7e7` records this as a test; all five binding-plan tests passed. This checks named local import/export provenance, not general TypeScript type checking or star-export inference. The predicted failure was not reproduced; independent reconciliation is pending and Task 02 remains open.
