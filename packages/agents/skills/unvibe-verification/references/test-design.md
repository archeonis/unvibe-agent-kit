# Test design

## Discover tools before deriving checks

Inspect the owning project's dependency manifests and lockfiles, existing tests and helpers, runner and analyzer configuration, and test commands in scripts or CI. Identify the tools and commands already used for property-based testing, model-based testing, architecture checks, and static analysis. A package in a lockfile alone does not establish that the project uses or supports it. A runner or generator already in use may support model traces without a separate MBT library.

For each method the contract calls for, reuse a suitable existing tool. If none fits, the coordinator asks the user which tool or approach to use. The verifier reports gaps to the coordinator. Do not select or install a new dependency, replace the runner, or silently downgrade to example tests. Continue only on checks that do not depend on the open choice. Do not ask for a tool for an irrelevant method.

## Choose a method for each claim

Start with property-based testing (PBT) for general data and operation contracts and model-based testing (MBT) for stateful contracts. PBT generates values against independent properties; MBT exercises traces against an independently derived model. Combine them when useful, for example by generating command sequences for a reference model. Use the project's approved tools; these methods do not require a particular language, runner or library. Choose a different method when it gives stronger or more direct evidence for the claim.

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

For architecture, use existing tooling and the observable dependency graph. For measured constraints, define threshold, workload, measurement method, uncertainty and repeatability; a proxy is separate evidence. Respect approved dependencies and platform choices.
