# Decision ownership and question examples

**Explicit:** "Only owners can cancel an order." Preserve it.
**Derived:** a terminal state has no outgoing operation, if the existing contract explicitly defines terminal this way. Explain the derivation.
**User-owned:** "If cancellation arrives after dispatch, should it be rejected or trigger a return process?" Ask.
**Delegated:** choose a local data structure when the observable contract, constraints and authorization permit either choice.
**Proposed default:** "Would you prefer a 30-day retention limit, or is another requirement applicable?" Do not encode until confirmed.
**Unresolved:** a system's target load is unknown; report that the performance constraint cannot yet be fixed.

Do not turn every design choice into a question. A missing tool is not a missing requirement: propose the smallest suitable check first and seek approval for a new dependency only as the project policy requires. An explicit delegation can authorize a consequential design decision within its stated limits; record its rationale and assumptions. Revisit user-owned decisions when new contradictory evidence appears.
