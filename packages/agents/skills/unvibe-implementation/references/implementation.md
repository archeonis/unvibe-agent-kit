# Implementation patterns

Keep project boundaries, dependency directions and public contracts from the validated spec. Use the target language's native type and contract mechanisms where they express the required constraints. Use validated constructors for domain invariants when applicable; adapters may parse boundary data without replacing domain rules. Respect existing build, dependency and deployment policies.

Where the contract is nondeterministic, choose an allowed behavior. If choosing affects an explicit quality requirement, demonstrate the required observation. Reconsider the specification only when a genuine semantic issue or approved requirement change arises. For a refactor preserve observable contracts and rerun comparable checks. Do not manufacture passing or failing evidence.
