# Discovery lenses

Use only relevant lenses. For each uncertain case, identify who owns the decision, what would be observed under each answer, and which alternatives the contract may allow. Do not turn the lenses into a questionnaire.
- Purpose and value: problem, actors, outcomes, exclusions, success criteria.
- Domain: vocabulary, identities, units, valid/invalid values, ownership, cardinalities, invariants.
- Operations: input, output, precondition, failure, side effects, atomicity, exception semantics.
- Lifecycle: initial/terminal states, legal and illegal transitions, cancellation, retries, expiry, races.
- Environment: dependencies, external guarantees, unavailable services, clock/timezones, data persistence.
- Interfaces: role responsibilities, observable protocol, who may do what and under which conditions.
- Constraints: performance, availability, correctness, budget, technology choices, integration, deployment.
- Negative cases: conflicting requests, duplicates, partial failures, invalid input, recoverability.
- Change: existing requirements preserved, new or tightened ones, affected consumers and migration.

For a new capability or changed contract, write questions about the specific semantic alternatives, not merely "is this correct?". For a defect, distinguish observed from expected behavior. For a refactor, confirm preservation scope and any intentional changes.
