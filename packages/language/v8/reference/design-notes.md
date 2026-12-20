> Supporting domain design rationale migrated from v7. The v8 grammar, semantics and ordinary source definitions elsewhere in this package govern concrete syntax and normative interpretation. Historical parity gaps remain open.

# Design decisions and bootstrap obligations

## 1. Relations: two abstraction levels

An authored relation type is a type of tuples. For example, Restricted(Relation.Pair(Quote(Int),Quote(Int)), p => p.second=p.first+1) denotes the successor relation. Its quoted descriptor can be stored in a higher-level model. Members(T) gives its complete finite scoped extension. Relation.Value(A,B) instead describes finite *relation values*. These are distinct types of object, but require no domain-specific semantic category.

Relation.Total uses an explicit actual finite domain. FunctionOn additionally requires exact domain equality and single-valuedness. Neither assumes its supplied domain is inhabited. Function values here are sets of pairs, not first-class executable callbacks. Annotated point families can calculate deterministic results without materializing these sets.

## 2. Operation

A contract is a value {domain, outcomes}; its type admits any structurally appropriate pair of collections. Admissible additionally demands integrity and totality. Deterministic and NonVacuous remain separately selected predicates. In a required realization, require non-vacuity where the original contract demands it. A genuinely empty declared operation domain is different from an incomplete enumeration.

The two independent input/output structures can themselves have dependent fields. For historical exact four-slot tuples, FromSteps and ToSteps are inverse on the outcome relation (domain remains independently supplied). The projection preserves context, input, next and output; it does not invent an execution sequence or a missing output. An admitted tuple with no state update uses Unit at the operation boundary; the machine adapter normalizes that interpretation into Keep, rather than conflating it with Replace(unit).

Required-call relations are ordinary type membership or existential witnesses over actual admitted outcome sets. Two independent existential bindings need not select the same result. If sharing is required, bind once and reuse the witness. A pure named constructive family has one defined result per input valuation; an underspecified or nondeterministic operation is represented as a relation type and/or relation value. No arbitrary witness selection or implicit evaluation of a real implementation is introduced.

### Refinement

H maps abstract argument to concrete argument (the historical v7 orientation; reverse v6.25's input-pair fields explicitly when migrating). G maps complete concrete outcome pairs to abstract outcome pairs. This is intentionally different from ordinary tuple inclusion. Exact equality of H's domain/range with both independently supplied domains ensures no abstract requirement is lost and no concrete input lacks interpretation. For each related pair, every concrete outcome must have an abstract witness; it is not necessary to preserve every abstract outcome. G cannot silently ignore context or violate H. The admitted contracts' own Total and Integrity checks precede these obligations.

Functional implementation/constructive translation may require separate annotated point-producing families satisfying dependent result domains. Relational witnesses do not by themselves establish executable conversion. The general Core refinement remains concrete coverage through gluing. A type of operation refinement records strengthens that property with contract-specific obligations and can itself be narrowed with Restricted or used in an explicitly selected Refinement coverage claim. For example, a further restricted ValidRefinement can demand Deterministic on the concrete contract.

## 3. Graph

Graph preserves typed nodes, including isolated and unreachable nodes. Valid checks every edge endpoint. Induced intentionally creates a subgraph; it is not an admission repair mechanism. Reachability from any admitted node includes zero-length paths; positive reachability detects self-loops/cycles separately.

PositiveClosure starts at E and repeatedly adds acc;E (relational composition). Each non-stable iteration adds at least one pair in V×V, and no pair is removed. Therefore |V|² iterations suffice. Closure adds identities of all nodes; no identity is manufactured for a nonnode. These are exact constructions over the supplied finite values, even if a generated pair, set or graph is not separately a member of the scoped carrier.

## 4. Behavior

### Full LTS and machine projection

LTS includes the full node set, initial/terminal subsets, declared visible vocabulary and externally offered input label subset. Edges carry original typed state values and typed label/input/output observations. Tau is distinct from a visible label. Multiple initial states and terminal outgoing edges are supported. Label classification comes from authored metadata, not guessing by spelling.

A machine has explicit admitted states and a map of named operation contracts. The state and environment are independent fields of the context; every admitted argument and next state is checked against the declared states, even where unreachable. All operation contracts must first be admissible. Projection yields the set of all corresponding edges; no reachability pruning precedes validation. Keep uses the original state; Replace uses the supplied next state. For heterogeneous machine operations, tag the input/output/environment domains using ordinary sums and constrain the individual contracts by their tags. Domain-specific invariants are restrictions of S, Action or Machine, not special fields or kernel hooks. The raw machine retains tuples that collapse to the same graph edge, including environment or silent-operation witnesses. The projected silent observation is tau, not a public payload.

The finite state set, all operation argument sets and all operation result sets must be complete for the intended profile. Merely providing a smaller actual graph value can describe a legitimately smaller graph; it cannot establish that it represents a larger authored source artifact. That extraction/admission evidence is a separate host obligation.

### Progress

All reachable states are computed over the unpruned edge set. For deadlock freedom, exempt terminal states, but consider all other reachable states even when reached via a terminal state's outgoing transition. First-terminal cycle checks remove edges *sourced* at terminal states. A silent cycle can be reached through visible edges prior to termination. Observable cycles do not count as silent divergence. No fairness is inferred.

Terminates uses the v6.25 bundled Graph/Behavior library's no-preterminal-cycle predicate. This is not sufficient to guarantee that a terminal is reached (a stuck nonterminal can be acyclic). To demand finite first-terminal completion, require Terminates and DeadlockFree. Exact general protocol residual termination parity is still outstanding.

### Behavioral refinement

1. Validate both graphs and the explicit action map, including the complete declared visible label vocabulary. No unmapped visible action is hidden automatically. Intrinsic tau is always tau. This draft disallows hiding externally offered concrete inputs. Other explicit visible-to-silent mappings are allowed.
2. Identity payload/result mappings require structural equality. A changed representation requires an explicit admitted Operation.ValidRefinement witness whose G contains the complete label/input/output translation. Changed input offers require its H witness. The same-label and different-label cases both require an explicit action map. These operation witnesses demonstrate finite contract compatibility; they do not prove constructive translation.
3. Restrict supplied gluing to reachable original state pairs. Weak matching uses tau* for tau or mapped-silent steps, and tau* visible tau* for mapped visible steps. GreatestSimulation removes a pair if any outgoing concrete transition lacks a matching abstract weak transition whose end pair remains in the current relation. Each strict iteration removes at least one pair and none are added, so |start| suffices. The resulting relation is the greatest simulation contained in the supplied, reachable gluing. It is not necessarily the greatest relation satisfying all other properties.
4. Require concrete initial coverage. The separate requiredInitial set preserves coverage of external initial states without making internally chosen abstract states universally required. This is the state-level version; full externally supplied configuration argument/environment coverage still requires independent admitted input domains.
5. For every retained pair, compare abstract weak offered inputs with corresponding concrete weak offers using the typed input map. Availability is intentionally independent of abstract output choice. Check concrete terminal correspondence by abstract silent closure, and ensure the matched terminal's externally offered inputs remain available. This adopts the stronger per-retained-pair terminal check as a candidate; exact parity with historical protocol termination still needs fixtures. No extra retained pair at the end of the terminal silent closure is assumed.
6. Reject reachable silent divergence before termination; reject reachable nonterminal deadlocks when the caller selects requireProgress. General required-progress claims may be expressed separately using the same definitions.

The refinement record supplies translations as ordinary valid operation-refinement records and required external initial states explicitly. This is not an evidence store. Selecting the correct source contract, complete external input domain, observation maps and mandatory capability associations is part of claim construction. It cannot be delegated to an arbitrary host success Boolean.

Protocol-local offered inputs and **composition receptiveness are different properties**. This bootstrap cannot replace Session, Role or Composition: a synchronized graph may omit a blocked send entirely. Their future library must retain each independently enabled sender/receiver obligation and payload, and check acceptance before synchronized graph projection. No use of Behavior.ValidRefinement alone may certify such a composition.

## 5. Scope and definedness

- Type-valued definitions are not runtime schemas tied to a scope; scoped extension and actual membership are separate. Members evaluates against one compatible complete carrier Uσ. The account example needs context, input, exact argument/step shapes, and both outcome slots available in the carrier. If the upper integer/structural bounds omit a necessary result witness, the scoped totality claim may fail; incomplete enumeration is not a finite empty set.
- Materializing the argument domain by projecting the result relation is prohibited when establishing totality; it would erase exactly those inputs that have no outcome.
- The example's dependent-to-broader structural arguments must be checked using Core structural sort formation and actual typed admission, not unchecked casts or filtered intersections. The candidate assumes a sufficiently precise elaboration of dependent products/literal types; this remains a generic frontend gate.
- All graph/refinement collections operate on actual admitted finite values. Temporary collections are not truncated by source-model bounds. Missing prerequisites and incomplete budgets cannot yield proof. All predicate comparisons, matching and collection filters must honor three-valued evaluation, including the distinction between semantic undefinedness and invalid admission.
- A library's higher-level contract is not a magic refinement proof. If callers need all possible inputs, a realization witness, a specific capability or preservation across composed refinement, state it explicitly in the contract.

## 6. Gate status and next action

| Gate | Bootstrap result / gap |
|---|---|
| D1 type values | All four modules use type-valued parameters; runtime type catalogs and dependent universe elaboration are untested. Initial level-zero source requires statically checked lifting for higher-valued fields. |
| D2 pure terms | Bounded iteration, finite comprehensions, dependent results and typed sums are exhibited. No interpreter or AST-level evaluation of undefinedness yet. |
| D3 relations/operations | Candidate equations and independent finite relation review. Real DSL parsing, dependent admission, scoped totality, required-call witness and constructive parity pending. |
| D4 full behavior | Typed full graph, machine projection and graph verdict equations. Independent finite graph review passed; typed projection/state closure and legacy full LTS fixtures still pending. |
| D5 protocols/composition | Ordinary Session/Role/Composition definitions are supplied; full executable parity remains open. |
| D6 refinement | Operation and weak simulation algorithm review passed. Typed action translation, external initial domain, all existing refinement pairs and capability cases need executable parity fixtures. |
| D7 observations/evidence | Source and Quality model obligations; host evidence and acquisition are separate and unimplemented. |
| D8 pluggability | No implementation; reference evaluator must precede any optimized solver and support equivalent results including failures. |
| D9 architecture/source | Source and Architecture definitions supplied; extractor and behavioral provenance remain unimplemented. |

The independent review is intentionally small: it exercises finite relation and graph equations, weak matching with a small label alphabet, and selected distinguishing cases. It does not evaluate these source bodies, static types, dependent carriers, arbitrary payload translations, terminal correspondence, or source linking. A passing result means no counterexample was found in the enumerated review cases, not a proof of semantics or all legacy functionality.

No new domain-specific Core operator was needed in these drafts. The most important unresolved generic issues are concrete syntax/elaboration of typed match and pattern binders, dependent structural-sort narrowing, static universe specialization, complete scope materialization and evaluation of partial expressions. The next step is a minimal generic reference evaluator and parser or a small hand-built AST harness to execute these definitions before freezing ANTLR grammar. Keep v6.25 behavior until executable parity confirms its replacement.
