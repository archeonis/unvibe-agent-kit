# Unvibe verification obligation catalog

This catalog defines the verification coverage required for a fully implemented
Unvibe. It applies to every model that is well formed under the released
[semantic reference](../../packages/language/reference/semantics.md), including
combinations of language constructs and models built with user-defined
libraries. The standard library provides reusable examples and acceptance
fixtures. User-defined types and predicates use the same rules.
[Standard library verification inventory](../../packages/language/reference/stdlib-verification-inventory.json)

## Definition of done

**For every semantically well-formed .uv model, Unvibe can derive every
applicable obligation from the model's declarations and promises. For every
such obligation, it provides a verification path that preserves the claim,
the scope and the assumptions.** Unvibe derives the default verification
scope from the linked .uv types and the claim. A separate scope or carrier is
required only to request an independently bounded check. An external tool
checks evidence for the original claim. An automated search may produce
that evidence, or the user may supply a witness or name a verified lemma in
.uv. The original model retains a verification path when automated search
cannot resolve the claim. [Refinement verification contract](../../REFINEMENT-VERIFIER-CONTRACT.md)

A **verification path** starts at a linked .uv declaration. It identifies
what must be established, prepares the exact judgment for an appropriate
external tool, and produces a result with its evidence and assumptions.
Every path must meet these requirements.

1. **Derive the applicable obligations.** Link each obligation to the type
   invariant, operation contract, composition, refinement or explicit claim
   that gives rise to it. Resolve its inputs, dependencies and generated
   subgoals. A well-formed descriptor may intentionally describe an empty
   type. Derive a non-emptiness obligation when a declaration promises a
   witness or a use requires one. Apply the same rule to totality, progress,
   fairness and deadlines. Their conditions come from the model or the claim.
2. **Preserve the judgment.** Preserve descriptor identity, membership,
   structural equality, dependency between fields, universes, recursion,
   definedness and Strong Kleene truth where they affect the result. Preserve
   the derived scope, any explicit carrier or trace bound, fairness
   assumptions and environment. An unrestricted integer claim retains its
   mathematical domain. Evidence from a finite subset applies only to the
   labelled subset. A transition
   that produces an out-of-type state remains visible as a candidate violation.
3. **Provide a general checking route and automatic routes.** The general
   external proof-checking route must accept judgments for the entire released
   semantics, including models that combine constructs. Specialized solvers
   may automate a subset. Their scope and eligibility must be explicit, and
   the original obligation must remain available to the general route if a
   specialized solver declines it. Track and check the correspondence between
   the versioned reference semantics and the input supplied to each tool.
4. **Keep the model and its supporting claims in Unvibe.** The user writes
   types, invariants, lemmas, witnesses and their dependencies in .uv.
   Shipped algebraic lemmas apply automatically. A project lemma can
   discharge a subgoal only after it has been checked under a sufficient
   scope and adequate assumptions. The integration prepares solver-specific
   representations and proof artifacts. Every applicable obligation must be
   approachable through .uv without a separately authored specification.
5. **Return a result with the correct strength.** Distinguish checked
   formal proof, complete finite evidence, solver conclusions under a
   documented trust policy, witnessed refutation, empirical observations
   and qualitative assessments. A pending lemma, solver uncertainty,
   insufficient observations or exhausted budget may leave an obligation
   open. Invalid model, unavailable tooling, execution failure and invalid
   evidence each have their own diagnosis. An unsupported translation for a
   well-formed model in the general route is an implementation gap.
6. **Recheck the outcome.** Bind evidence to the linked model, claim,
   assumptions, scope, tool and semantic versions, and the subject and
   observations where relevant. Check an assignment, path or proof
   against that identity. For a solver conclusion without a portable
   certificate, rerun with pinned inputs and report the trust policy.
   Stale, forged or scope-incompatible evidence cannot discharge an obligation.

Completion concerns *coverage of verification paths*. A complete system can
still have open obligations. Some claims require additional arguments, and
the ability to state a true proposition does not guarantee its provability in
the selected theory. Purely empirical or qualitative evidence also has its own
limits. Those limits must be visible in the outcome.

## Scope derived from the model

The default scope covers the whole claim as written. Types and quantifiers
supply the admitted values, including dependent restrictions. For behavior
claims, the model's initial states, transitions and the stated property
determine the relevant executions. A finite domain stated in a type already
bounds the claim. The user can omit a separate scope or carrier declaration.

For example, a claim over Int ranges over all mathematical integers. A claim
over a restricted integer type from 0 through 10 ranges over the eleven
admitted values. An eligible solver can use those constraints directly. A
backend may also enumerate the values when it can justify full coverage of
the same domain.

An explicit scope or carrier requests a separately bounded check, such as a
carrier containing only 0, 5 and 10 or a search through traces of at most
five steps. The restriction applies within the model's admitted domain.
Record it in the resulting evidence and retain the original claim. An
execution sample budget or solver timeout controls the attempt. It leaves
the semantic scope as stated. If a tool needs bounds that the claim does
not supply, use a route that supports the derived scope or leave the
original obligation open with its reason.

## Catalog

The IDs identify families of obligations and acceptance fixtures. A type is a
constraint on admitted values. Whenever a contract promises to produce such a
value, Unvibe derives the membership obligation at the producing boundary.
The same promise may lead to several obligations. For instance, an operation
can promise a result, a result type and a relationship to its input, each of
which needs a check.

### Language judgments and type algebra

| ID | Obligation and trigger | Required check |
| --- | --- | --- |
| SEM-01 | **Formation and admission of a declaration.** A model declares, instantiates or refers to a type, expression, family or refinement. | Check binding and substitution, kinds, shape, dependent field order, universe levels and the admissibility of recursive definitions. Keep formation errors separate from failed or undefined judgments over formed models. |
| SEM-02 | **Point construction and descriptor evaluation.** A declaration or dependent position requires a point or computed descriptor. | Establish defined evaluation and the exact result. Preserve arithmetic, collection contents, representation of recursive descriptors and quote/elimination semantics. A uniquely inhabited domain still needs an applicable point construction when a point is promised. |
| SEM-03 | **Membership and result validity.** A value is supplied by a caller, witness, initial state, transition, observation or operation result. | Check exact membership, including dependent restrictions, universe classification and recursive domains. Preserve admitted, rejected and undefined outcomes separately. |
| SEM-04 | **Equality and equivalence.** A claim compares points, descriptors or extensions. | Use the equality judgment the model actually requests. For extensional equivalence, check both inclusions under the same applicable interpretation. Structural identity retains its own meaning, including for quoted or recursive descriptors. |
| SEM-05 | **Truth, quantification and definedness.** A declaration expresses a predicate, quantified claim, lemma or logical relation. | Apply Strong Kleene semantics and the quantified domain actually selected. Check relevant definedness and distinguish proven truth, a definite refutation and an open judgment. |
| SEM-06 | **Inclusion and disjointness.** The model claims containment, compatibility or separation between types or relations. | Check the applicable implication of membership or absence of overlap. Retain the derived scope or the explicit restriction, and check a failing point against both original membership judgments. |
| SEM-07 | **Inhabitation, satisfiability and consistency.** The model promises a witness, an admissible initial state, a feasible scenario or coexisting assumptions. | Check an actual admitted witness or justify absence over the claimed domain. Separate an impossible premise from a conditional result that holds vacuously. |
| SEM-08 | **Constructivity, totality and allowed partiality.** A point contract or operation promises an outcome on declared inputs. | For each required input, establish a defined outcome in the result domain and the required postcondition. When partial behavior is allowed, enforce its specified domain or explicit result alternatives. |
| SEM-09 | **Coverage, completeness and scope adequacy.** A check claims exhaustive evidence or depends on a finite enumeration. | Establish that the carrier covers the quantified cases for the stated scope and that relevant values were considered with defined judgments. Keep depth, collection bounds, explicit carriers, semantic domains and sample budgets distinct. |

### State, behavior and composition

| ID | Obligation and trigger | Required check |
| --- | --- | --- |
| BEH-01 | **Initialization.** A state type, initial declaration or state machine defines possible starting states. | Check that required initial states exist, satisfy the state invariant and are represented by the model or projection. |
| BEH-02 | **Transition validity and invariant preservation.** An operation or transition acts on admitted states and events. | Check source and input admission, promised outcome definedness, target and output membership, and preservation of the state invariant. Preserve the difference between all admitted and all reachable states. |
| BEH-03 | **Reachability and safety.** A claim requires a state or event to be reachable, excluded or safe on every admitted path. | Recheck a path with exact step identities and values. Justify absence or universal safety with complete scoped exploration, a checked inductive argument or another sound method for the scope. |
| BEH-04 | **Progress and termination.** The contract promises an enabled step, deadlock freedom, finite completion or freedom from silent divergence. | Check the precise form of progress on reachable states, with the declared terminal states, environment choices and treatment of internal steps. A reachable nonterminal state with no allowed continuation is a deadlock witness. |
| BEH-05 | **Temporal, ordering and timing properties.** The model requires precedence, a response, at-most-once behavior, recurrence or a deadline. | Preserve event order, correlation, clock semantics, stuttering and fairness. Justify the required bounded or unbounded claim. A finite observed prefix supports a timed refutation only when the required event absence and elapsed time are justified. |
| BEH-06 | **Composition and protocol compatibility.** Components, roles or sessions interact through declared inputs, outputs or messages. | Check that promises discharge peer assumptions, that exchanged values and event order are admissible, and that required compatibility and progress properties hold in the composed model. |
| BEH-07 | **Assumption consistency and discharge.** A proof uses environment restrictions, rely/guarantee conditions or fairness assumptions. | Track assumptions explicitly, check their feasibility where required, and discharge them wherever the full claim asserts that they hold. Check any use of an earlier result under the actual premises. |

### Refinement and implementation conformance

| ID | Obligation and trigger | Required check |
| --- | --- | --- |
| REF-01 | **Representation and gluing.** A refinement introduces an abstraction function, correspondence relation or gluing invariant. | Check its definedness and admissibility on the states it is required to cover. Check initial correspondence, witness requirements and preservation of source and target identities. |
| REF-02 | **Behavioral correspondence.** A refinement promises step simulation, observable trace conformance or stronger equivalence. | For each relevant concrete step, justify the required abstract match and the post-state relation. Check output and event correspondence, silent steps, terminal behavior and the required direction or directions of matching. |
| REF-03 | **Preservation of promised behavior.** A refinement also promises availability, progress, liveness or timing. | Establish the specifically claimed property in the concrete behavior under the stated assumptions. If the property is transferred from the abstract model, check the conditions that make that transfer sound. |
| REF-04 | **Executable conformance.** A refinement is linked to a running implementation or SUT profile. | Validate the binding, model-generated initial data, setup restoration, command and result correspondence, and observation fidelity. Report PBT, MBT and runtime-monitor results as evidence for the observed executions. Universal implementation conformance requires evidence that covers the claimed implementation semantics. |
| REF-05 | **Static or external observations.** A claim is about source structure, calls, dependencies, metrics, files or another artifact. | Bind observations to the actual subject and source revision, check the projection and coverage required by the claim, and evaluate the .uv predicate on the observations. Missing facts leave dependent conclusions open. A qualitative assessment carries its own basis. |

### Verification infrastructure and evidence

These obligations ensure that a result applies to the linked .uv claim. The
verification layer derives them from the use of a translation, dependency,
evidence artifact or test runner.

| ID | Obligation and trigger | Required check |
| --- | --- | --- |
| EVD-01 | **Semantic correspondence of a translation.** A backend receives a lowered claim or projected model. | Establish that the translation preserves the claimed judgment, domain and assumptions in the supported fragment. Track checked semantic correspondence separately from example-level agreement. Reject a result if its translation changes the judgment. |
| EVD-02 | **Lemma and proof dependency validity.** A check reuses a lemma or earlier result. | Require checked evidence for the exact referenced assertion or a checked implication. Verify the compatibility of model, scope and premises. Handle dependency cycles only through a sound, explicit proof principle. |
| EVD-03 | **Evidence replay and freshness.** A result is imported, reused or rechecked. | Validate proof and witness identity, assumed facts, linked sources, coverage scope and observed artifact inputs. Test stale, tampered and scope-incompatible evidence and the equivalent valid replay. |
| EVD-04 | **Test-suite discrimination.** The project claims that its dynamic verification detects seeded defects. | Use Stryker to orchestrate TypeScript mutation runs against checks derived from .uv. Record whether an observable violation was detected and replayed, the mutant survived, the edit was judged equivalent, or the run was unresolved. Use a spec-level mutation source and an independent acceptance oracle for claims about detecting defects in the spec itself. |

## Verification paths and tool routing

The refinement and its derived obligation determine which paths can
activate. Routing uses the scope derived from the .uv types and claim,
including any independently requested restriction. Project configuration
makes external tools available. A single declaration can activate several
paths when it makes distinct promises. For example, an operation can require
a proof of the model's totality and PBT evidence about the linked implementation.

Choose tools by their verified capabilities for the exact judgment and scope.
Lean supplies the general semantic and proof-checking path. The other tools
provide specialized search, model checking or execution. Tool names in this
table identify the intended integrations. Each route is defined by the
evidence it can establish, so an interchangeable tool must meet the same
contract.

| Path and activation | Tool and responsibility | Accepted evidence |
| --- | --- | --- |
| **Exact semantic query.** A check needs evaluation, definedness, point membership, equality, descriptor computation or replay of an actual value (SEM-02–SEM-05). | Lean evaluates the linked judgment through the full reference semantics. The same path serves oracle queries and witness replay. | The exact result or a definedness outcome. Preserve truth, falsehood and undefinedness where meaningful. |
| **Scalar model search.** The claim asks for truth, inhabitation, inclusion or construction within a supported scalar domain (SEM-05–SEM-08). | Z3 searches within the linked claim's derived or explicitly restricted scope. Lean checks the returned assignment against the original judgment. General proof checking is available for the same claim if search is inapplicable or inconclusive. | A checked assignment or an UNSAT conclusion with solver and translation provenance under the declared trust policy. |
| **Finite relational search or simulation.** The claim has a finite domain derived from its types or requests an explicit finite carrier or bounded projection, and asks about structured collections, relations, construction or simulation (SEM-06–SEM-09, REF-01–REF-02). | Z3 searches a checked encoding of the finite problem. Lean checks the exact relation or witness, including required initial coverage, gluing and transition matching for simulation. | A rechecked relation or witness, or scoped absence supported by a complete encoding and acceptable solver evidence. |
| **Behavior and temporal model checking.** A safety, reachability, deadlock, ordering, response or other temporal claim selects an eligible transition model and scope (BEH-01–BEH-07, REF-03). | TLC checks translated behavior with its terminal behavior, fairness and any bounds stated by the claim or the requested restriction. Lean checks general proofs of claims that go beyond the model-checking route. | A rechecked path or scoped model-checking result. Preserve the depth of a bounded path. A universal or absence result requires coverage appropriate to its claim. |
| **General proof checking.** A well-formed obligation has a supplied proof, references checked .uv lemmas or requires reasoning beyond the available search fragments (SEM, BEH, REF and EVD-01–EVD-03). | Lean checks the generated statement under the full reference semantics, using checked .uv dependencies and generated proof artifacts. | A checked proof with its premises and identity, or an open result identifying the remaining obligation. The user can pursue the same .uv statement through this route. |
| **Concrete examples and sampling.** A linked executable operation, step or behavior has authored cases or an execution sampling scope (REF-04). | A test runner executes authored cases. fast-check drives property and model-based sampling, shrinking and replay. Lean supplies the oracle for the original .uv model. | Observations or replayed counterexamples with the original inputs, scope and SUT setup. Exhaustive evidence requires independent justification of execution coverage. |
| **Observed runtime behavior.** An ordered observation stream and applicable behavior or timing claim are supplied (BEH-05, REF-04). | Lean checks the recorded prefix against the referenced behavior and claim. The observation adapter supplies provenance, ordering, coverage and clock facts. | A violating prefix when it establishes the failure, or a scoped observation result that reflects any incomplete capture or pending deadline. |
| **Static and qualitative observations.** A linked observation claim selects source facts, artifact data or an assessment (REF-05). | An external observation provider supplies facts, such as a TypeScript analyzer supplying structural facts. Lean checks formal .uv predicates over those facts. A configured assessor supplies qualitative evaluations. | A predicate result relative to the observation source and coverage, or an assessment with its qualitative basis and supporting evidence. |
| **Mutation testing.** A campaign selects implementation code and derives tests from linked .uv claims (EVD-04). | Stryker orchestrates TypeScript mutants and invokes the .uv-derived test route with a consistent case selection and budget. | Discrimination evidence comparing baseline and mutants, with replayed violations and distinct outcomes for surviving, equivalent and unresolved mutants. |

Use the following routing rules for the target implementation.

1. **Determine the judgment before routing.** Derive the claim, operands, required
   evidence, admissible inputs and model dependencies. Derive the default
   scope from the linked types and claim. Apply a separate finite carrier or
   transition-depth limit only when an independently bounded check is
   requested. Track the sampling or solver budget separately.
2. **Check eligibility against the encoded fragment.** Match a backend by
   supported judgment, semantic fragment, scope and evidence capability. When
   several can handle the same claim, use documented project preferences. An
   arithmetic solver's applicability does not establish that it can translate a
   nested quantified domain or a temporal behavior.
3. **Preserve the claim when continuing along another path.** A decline,
   timeout or unknown result may activate a different eligible tool or the
   general proof-checking path. The original scope and assumptions follow
   the claim. A finite check or sampled execution may be derived as a
   separate check with its own evidence basis. Its success cannot close an
   unrestricted proof obligation.
4. **Recheck returned evidence and keep parallel results separate.** A model
   proof, a simulation witness and a concrete SUT replay answer distinct
   questions. A counterexample on a positive integer outside an authored
   finite carrier is relevant to the unrestricted claim and fails admission
   for that finite query. Report each result against the claim it actually
   establishes.

### Implementation-to-model conformance

A refinement with a linked implementation subject activates an
implementation-to-model path in addition to the applicable model judgments.
Derive the expected behavior and admissible inputs from the same linked .uv
refinement for every configured SUT profile. Each profile supplies an
implementation entry point, lifecycle, environment and observation adapter.
The profile can choose a domain API, an application API, or a remote interface.
The linked model provides the default scope, initial state and setup data.
Any explicit restriction identifies a separately bounded check. The adapter
implements the setup and observes the resulting concrete state before the run
continues.

| Refinement and activation | How the execution is compared with the .uv model | Route and evidence |
| --- | --- | --- |
| **Operation refinement.** The subject implements a linked operation contract. | Admit each input under the model. Compare the returned value or modelled failure with the permitted result and postcondition. Where the contract observes state or effects, check the corresponding before/after observations. | Authored examples and fast-check PBT drive the implementation. Lean evaluates the .uv membership and outcome judgments. Empirical evidence records the input, outcome and relevant observations. |
| **Initial-state and step refinement.** The subject implements a linked state machine step. | Restore model-derived setup and check that the observed initial state is related to an admitted abstract state. After each admitted command, compare the emitted output, resulting state and gluing invariant with a matching abstract step. Keep candidates for nondeterministic abstract behavior when the observation permits more than one. | fast-check PBT can target an individual transition. MBT drives sequences through the same step contract. An observed mismatch yields a replayable candidate counterexample with setup, commands, observations and the matching obligation. |
| **Behavior refinement.** The subject exposes a stream of commands, outputs or passive events. | Check that the observed prefix matches a permitted abstract path with the required order, labels, payloads, gluing and terminal observations. Use declared observation coverage and trusted time for deadline or absence judgments. | MBT exercises model-derived paths and a runtime observation route checks captured prefixes. The external semantic path checks correspondence. A partial capture retains an open status when it lacks evidence needed to establish an absence or deadline violation. |
| **Static or artifact refinement.** A linked predicate selects an observation of code, files or another artifact. | Extract the specified facts from the exact subject revision and evaluate the .uv predicate over them. The projection must supply the required information, such as resolved dependencies or actual call sites. | A TypeScript or other artifact observer provides the facts. Lean evaluates formal predicates. The result records the subject, projection and scope, and which required observations were available. |
| **Universal implementation conformance.** A claim requires correspondence for all admitted runs. | Prove the relation between the model and an independently justified representation of the implementation semantics. A finite exhaustive claim additionally requires justification that the selected executions cover the scope and that the observations expose the promised behavior. | An external proof checker validates the correspondence, or an eligible external checker validates the justified exhaustive model. Sampling and monitoring remain evidence about the executions they observed. |

Use the same conformance path to replay a failure and to exercise an
implementation mutant under Stryker. A replay restores the recorded setup
and applies the same admitted input or command sequence, recorded environment
decisions and observation contract. A mismatch in SUT setup, missing evidence
or unstable replay must be visible in the outcome. Results for different
profiles identify those profiles and their assumptions.

For a counter refinement, finite model safety can activate TLC and an
unrestricted invariant can activate Lean. The running counter can activate
PBT and MBT on that same linked specification. A checked proof of the model's
invariant and a replayed concrete violation can both be current because they
apply to different subjects. Stryker can then measure whether the
implementation conformance checks detect a seeded defect.

## Release acceptance

- Maintain a coverage matrix keyed by semantic construction and judgment
  family. Each row links to the treatment in the external semantics, an
  executable checking path and a regression fixture. Include representative
  interactions between constructs, such as a restriction over a dependent
  field inside a quantified refinement. Acceptance tests support the
  coverage argument. The translation rules and their correspondence
  establish why it extends to well-formed models beyond the fixtures.
- Without separate scope or carrier declarations, route an unrestricted Int
  claim with its full mathematical domain and a restricted integer claim
  with its exact type-defined domain. Run a separately bounded variant and
  verify that reported evidence identifies the restriction and cannot
  discharge the full-domain claim. Verify that changing only the run budget
  leaves the semantic scope unchanged.
- On applicable rows, demonstrate a valid result, a genuine counterexample
  or rejected witness, a justified open result and evidence replay. Include
  empty domains, partial predicates, nondeterministic choices, omitted
  observations and changed assumptions where those cases affect the claim.
  Distinguish a missing translation from a supported check which has
  exhausted its budget or requires a lemma.
- Exercise the normal CLI and exposed LSP and MCP verification routes in a
  clean package installation. Verify at least one combined model through
  the general proof route, an automatic solver route, and the applicable
  conformance route while retaining the different evidence strengths. A
  project must be able to supply additional claims and lemmas in .uv.
- Bind one .uv refinement to two implementation profiles at different
  boundaries. Exercise model-derived setup, state and output matching, a
  correct execution, a seeded mismatch and its replay, and a missing
  observation. Verify that each result identifies its profile and evidence
  basis, and that model proof evidence cannot satisfy the implementation
  observation obligation by itself.
- Every production path uses external evaluators, checkers and execution
  tools and passes the coverage matrix. Unvibe owns linking, obligation
  derivation, faithful translation, scheduling and evidence identity.
  Stryker owns TypeScript mutation execution. The choice and number of
  external engines may evolve while the path-coverage contract holds.

### Example of derivation

A counter with a nonnegative state type, a promised initializer and a total
step operation yields well-formedness, initialization, result construction
and preservation obligations. A refinement to code additionally yields
initial correspondence, gluing and behavioral-conformance obligations.
If a seeded step returns a negative count, the preservation or conformance
check must expose it. An implementation that can wait forever requires a
separate progress check if completion is promised. A valid inductive proof
of the abstract invariant and a replayed violation in the implementation
can both be current because they concern different claims.
