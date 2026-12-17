# Test design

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
