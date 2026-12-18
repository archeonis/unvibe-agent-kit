# Deriving a minimal oracle

A **claim** is the specific canonical rule being checked. An **observation** comes from the actual governed artifact: a returned value, emitted event, trace, resolved import or measurement. An **abstraction mapping** turns that observation into the vocabulary of the claim. An **oracle** is a derived predicate, relation or direct rule applied to the mapped observation. Record its **provenance** (manual, source-interpreted or generated) and the **scope** actually exercised. A direct assertion can be all the oracle you need.

Read the canonical clause and applicable dependencies before writing the check. Preserve exact values, units, preconditions, allowed outcomes and assumptions. Audit both directions: can the oracle accept a forbidden observation, or reject an allowed one? Check independently selected examples on both sides. A witness accepted by a manual oracle is not automatically a witness of the canonical specification. Validate it against the governing clauses when making that claim. If a necessary observation or semantic operation is unavailable, state the gap; do not turn it into `true` or `false`.

## Examples

These are illustrative checks, not toolkit APIs:

- **Native predicate:** for an exact-integer type bounded by 0 and 100 inclusive, compare the actual `isPercentage(n)` result against `0n <= n && n <= 100n` in a native test. Exercise `-1n`, `0n`, `100n` and `101n` at minimum for the boundary examples; do not describe those examples as exhaustive.
- **Permitted outcomes:** if allocation may choose either available resource, assert that the returned identifier belongs to the available set and that the observed allocation refers to that identifier. Accept both legal alternatives and reject an unavailable resource; do not compare against an arbitrary preferred result.
- **Stateful rule:** dispatch an order through the real public API, then attempt cancellation. Map the public result and subsequent observable status into the model, and check that the outcome and terminal state are permitted for a dispatched order. Exercise cancellation before dispatch as a separate legal trace. Introduce a reusable trace model only if the interactions warrant it.
- **Architecture fitness function:** obtain resolved edges from the project's existing compiler or analyzer on its actual source files. For the claim “consumers may enter Orders only through its public entry,” classify the importer and resolved target using confirmed ownership and assert that crossing edges land on that entry. A fixture may check the observer's classification; it cannot substitute for application edges. Explain omitted dynamic edges and whether an empty graph can legitimately satisfy the claim.

Keep empirical acceptance separate: a latency criterion needs its specified workload, environment, measurement and uncertainty. A passing model sample, a passing observation and a reviewed translation answer different questions even when they share a predicate.
