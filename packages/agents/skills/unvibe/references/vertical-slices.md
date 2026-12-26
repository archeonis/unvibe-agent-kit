# Iterative specification and delivery

Start with the system purpose, shared vocabulary, externally visible boundaries, and invariants that constrain the first change. Existing artifacts supply context. Keep an ordered set of remaining outcomes and material open decisions wherever the project tracks its work. A system-wide map can orient the work while the precise model grows with each slice.

## Choose a thin slice

Choose one observable user or operator outcome with a meaningful success path and the relevant failure or boundary behavior. A slice can cross domain, application, persistence and delivery boundaries. A protocol or architecture constraint can be a slice when it has an actual subject and acceptance evidence. Split by behavior and risk. Raise a cross-cutting invariant as soon as the current slice could violate it.

1. Elicit decisions for the selected outcome and its dependencies. Use the [discovery lenses](../../unvibe-elicitation/references/discovery.md). Record the decision, owner, observable effect, and affected declaration or open question. Preserve committed contracts from earlier slices.
2. Model the settled behavior in canonical .uv. Determine which lens owns each detail using the table below. Check representative permitted and rejected cases, initial states, operation feasibility, and adjacent contracts as applicable. Explicitly defer decisions that do not constrain this slice.
3. Derive acceptance evidence from the affected declarations before changing behavior. Name the real artifact, observation mapping, and independent oracle. Use existing tools and handle automation gaps using [tooling gaps](tooling-gaps.md). The oracle can be ready before a concrete execution hook exists.
4. Implement and integrate this slice. Run the linked checks and affected regressions. Reconcile surprising observations with the model and confirmed intent. A material requirement change returns to elicitation. A representational change stays in the owning refinement.
5. Review the integrated evidence. Record what works, what remains open, and which dependency or user-visible outcome comes next. Then repeat using the revised model and evidence.

## Place detail where it governs behavior

| Detail | Appropriate representation |
| --- | --- |
| User goal, rationale, approval, and unresolved choice | Describe blocks and existing intent records. Formalize settled obligations in the owning .uv declaration. |
| Domain vocabulary, identity, units, validity, allowed outcomes and stable invariants | Model types, predicates and operations. Include distinction between errors and permitted alternatives. |
| State, retries, deadlines, cancellation, permissions, concurrency, failures and protocol order | Model only the aspects visible or constraining at this boundary. Use states, transitions, roles and session contracts as appropriate. |
| External guarantees, dependency directions, component responsibility and quality budgets | State the assumption or constraint at the applicable system, architecture or environment boundary, with a measurable observation when relevant. |
| How a snapshot, wire payload or stored record corresponds to the model | An explicit refinement or observation mapping. Keep observation transport and runner setup in their owning integration. |
| Algorithm, data structure or local layout left to the implementer | The implementation, unless a confirmed quality, interoperability or architecture requirement constrains the choice. |

For a material omission, determine whether the intent is unknown, the canonical model lacks the rule, the representation has a gap, or the verification has a blind spot. Record the disposition with a claim or decision reference. Reconsider dependencies when a later slice introduces new actors, failure paths or shared resources.

## Example sequence

For a reservation service, start with creating one reservation for an available item. Model identity, stock and the invariant that accepted reservations never overcommit. Verify the allowed transition and the sold-out rejection against the real operation. A later cancellation slice adds a transition and tests that stock is released exactly once. A concurrency slice adds or refines the ordering and conflict semantics, then reruns the earlier invariants on affected traces. The storage choice remains delegated until an observable requirement such as recovery after restart constrains it.
