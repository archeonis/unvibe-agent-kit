# Test design

## Discover tools before deriving checks

Inspect the owning project's dependency manifests and lockfiles, existing tests and helpers, runner and analyzer configuration, and test commands in scripts or CI. Identify the tools and commands already used for property-based testing, model-based testing, architecture checks, and static analysis. A package in a lockfile alone does not establish that the project uses or supports it. A runner or generator already in use may support model traces without a separate MBT library.

Reuse tools that already provide the observations needed for the claim. If a native assertion or existing command supplies sufficient evidence, use it. If there is a material gap, state what cannot be observed, propose the simplest adequate approach, and follow the project's dependency approval policy before adding tools or replacing the runner. Do not silently substitute weaker evidence for required evidence.

## Choose a method for each claim

Start with the exact claim and an observation of the governed artifact, then choose the smallest sufficient method. Focused examples may cover a local boundary; bounded enumeration can cover a declared finite scope; generated values or traces help where relevant interactions outgrow fixed examples. No declaration requires PBT or MBT merely by category. Derive expected outcomes separately from the implementation, and check that generation does not filter out relevant violations.

| Claim | Useful method | Key qualification |
|---|---|---|
| Finite universal domain | Exhaustive | Actual full coverage and sound oracle required for proof |
| Large value domains | Property-based | Explicit bounds, seeds/replay and negative classes |
| Stateful behavior | Model-based | Independent model, legal/illegal traces, observable outputs |
| Abstract/concrete relation | Refinement check | Correct mapping, assumptions, relation direction |
| Structure/dependencies | Static analysis | Check actual artifacts against explicit structural rule |
| Empirical metric | Measurements | Workload, environment, statistical uncertainty |
| Named defect | Regression | Same scoped defect reproduced against known bad baseline |

For a universal claim, one independently validated in-domain counterexample can falsify it. Sample success corroborates at best. For existential claims, sound witness validation may prove existence; incomplete search cannot disprove existence. Relevant non-vacuity deserves a separate check.

Cover positive and negative witnesses, boundary values, meaningful invalid inputs, transitions and failure behavior. A nondeterministic contract requires membership in the allowed result relation, not comparison to an arbitrary chosen output. Mutation evidence is useful when it targets a claimed violation; it is not proof of correspondence.

For architecture, inspect actual source or build artifacts with the project's existing resolver or analyzer. Justify how observations are classified; fixtures can validate a nontrivial observer but cannot establish application conformance. For measured constraints, define threshold, workload, environment, measurement method, uncertainty and repeatability; a proxy is separate evidence. Respect approved dependencies and platform choices.
