# Consistency and refinement readiness

Review jointly satisfiable constraints, valid initial states, feasibility of operations, non-vacuous preconditions, reachable behavior and compatible composed protocols. A satisfying witness may establish an existential claim only if the witness is soundly validated against the complete applicable predicates; failure to find one is not unsatisfiability. Review-only findings are not proof.

For each material refinement identify the abstract and concrete contracts, gluing invariant or abstraction function, input mapping, allowed behavior preservation, initialization, operation correspondence and applicable progress/availability obligations. Preserve the direction of the relation; for nondeterministic contracts require allowed outcomes, not equality to one arbitrary witness. Static linking of a refinement proves neither invariant preservation nor substitutability.

Use selective model checks or reusable executable reference models if they can materially reduce design risk (complex constraint interactions, state machines, protocol composition, representation changes). Avoid reimplementing the whole DSL in project tests. Where appropriate, test production directly against both abstract and concrete contracts. This does not by itself prove the intermediate refinement.

Stop refining when required properties and environmental assumptions are clear, remaining decisions are delegable, and meaningful conformance evidence is feasible. A new refinement must justify its additional maintenance cost by a material design or verification benefit. Do not introduce mandatory abstraction layers.
