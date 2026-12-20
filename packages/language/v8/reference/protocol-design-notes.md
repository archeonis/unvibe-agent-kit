> Supporting domain design rationale migrated from v7. The v8 grammar, semantics and ordinary source definitions elsewhere in this package govern concrete syntax and normative interpretation. Historical parity gaps remain open.

# Session, Role and Composition — semantic bootstrap

**Status:** proposed ordinary library equations, NOT an approved replacement for v6.25 behavioral semantics. The earlier v7 semantic baseline is retained as design rationale, with v8 syntax and descriptor terminology.

## 1. What is new

Session represents protocol syntax as finite inductive values. Role derives local protocol shapes and finite observation-residual graphs. Composition combines those graphs with explicitly mapped participant machines. Their graph values and validity predicates use the existing Relation, Operation, Graph and Behavior modules.

There is no new declaration category, source-specific AST primitive, session interpreter callback, privileged solver or domain-specific evaluator operation. The names Send, Receive, Loop, Continue, Done, Select, Offer are sum tags. A session, role, realization or composition is an ordinary descriptor or exact point. Authoring a definition does not by itself prove a claim; annotate a type with a restricted point contract or select the truth family in the host verification API.

### Source notation

Concrete syntax is governed by ../semantics.md and ../grammar/Unvibe_v8.g4. In addition:

- recursive P . sum ... end sum denotes a guarded inductive recursive type, not a new domain constructor. Recursion of TreeOK, Expand, Erase, Conjugate, Peers and Lift is exclusively over proper source-tree children. The checker must recognize list-indexed and map-entry children under fold/comprehension as strict structural subvalues; otherwise elaborate them into a traversal with explicit child binders. Never admit recursion by an unchecked decreasing-measure assertion.
- map key -> value, ... end map builds an immutable finite map; duplicate keys are invalid. keys/entries and map construction are Core forms. Put removes the old entry before constructing the replacement. No unspecified overwrite or collision semantics.
- ++ denotes ordinary list/string concatenation (with static sort). List generators preserve order. Set folds use canonical order; union is order-independent. Boolean iff abbreviates the conjunction of two implications. Truth-domain match/let use the ordinary Core computation rules. An omitted match branch is partial, not implicitly successful.
- A wire table contains U₀ type values and is level 1; compiled controls, beliefs and payload-carrying graph states remain level 0. No universe quantification or dynamic escalation is needed.
- Generic source symbols must be linked and typed before invocation. Source names in wire and binding records denote canonical IDs, not reflection on arbitrary text. The examples use short local IDs for readability; production linking must bind actual resolved input types and refinement provenance.

## 2. Session

### Closed data algebra and wire types

Global constructors are Send(from,to,operation), Seq, Branch(decider,cases), Loop(controller,body), Continue and Done. Formation checks distinct participants, at least two, known peers/deciders/controllers, no self-send, nonempty distinct case names (map identity), known operations and loop-control placement. Empty sequences are a normal-completion value.

A wire is the **actual input type value of the referenced operation**, plus its independently enumerated complete scoped extension. InputWire checks supplied values against Members(El(T)); WellFormed repeats this check. Do not derive the wire set from successful result tuples, reinterpret an operation name as a structural match, or silently intersect its type with a broader payload carrier. Use ordinary tagged sums to carry heterogeneous typed wire inputs. A caller constructing the table from dependent operation input families must establish the exact intended input projection from the independently declared argument domain and its context; this package does not yet implement the source-to-wire identity/instantiation adapter. A forged wire table with the wrong source identity is not evidence that the actual referenced operation has that input contract.

Empty payload domains remain admissible types: the compiled syntactic edge remains present, but generates no visible LTS edge. Progress/required nonvacuity then expose blocked behavior. Undefined or incomplete enumeration is not an empty payload set.

### Compilation

A control path is a list of typed index/case/slot segments. Node identity is a structural path, never a phase label or operation name. Each occurrence has a unique path, two occurrences of the same operation remain different. Expand computes a finite fragment from the source tree, ordinary continuation path and innermost loop frame. Source tree depth bounds evaluator recursion. Root halt is a distinct reserved slot.

- Send: one message edge to its continuation.
- Seq: enter first child (or continuation of empty sequence), each child points to next sibling, final child to continuation.
- Branch: one decision edge per labeled case; cases proceed to the same continuation.
- Loop: enter body; normal completion reaches a distinct leave location then emits controller Exit. Continue targets innermost loop entry. Done targets innermost loop continuation via Exit.
- Continue/Done outside a loop are invalid before compilation. An unreachable fallthrough exit location is not pruned from the syntax graph.

The meaning of Done as leaving the innermost loop rather than halting the entire protocol is a **candidate resolution** of the legacy wording “ends within a loop”; the old nested done/continuation fixtures must verify this decision. No code change to v6.25 is implied. A root protocol ends at its halt marker. Private decisions and plain control edges become intrinsic tau; global message observation retains both endpoint IDs, operation, wire input and Unit output (wire operations model payload, not a remote return). Global ToLTS retains the complete syntax graph state domain and expands every admitted payload. Session-to-session refinement must use this global LTS, never compare just one projected endpoint; the existing Behavior.ValidRefinement supplies the general contract, with explicit gluing and applicable observation/initial/capability rules.

## 3. Role

### Two views, one source relationship

A local recursive shape uses Send/Receive, Seq, Select/Offer, Loop/Continue/Done. Erase removes irrelevant messages (empty sequence), retains endpoint messages and normalizes singleton/empty sequence wrappers. Deciders select, other participants offer unless their projected case bodies are exactly structurally equal. In that case the common local shape is merged, but original control-position IDs are retained in the observation view.

Projected roles have canonical identity (session ID, participant ID); a textual alias does not create another projected role. Role.Project constructs the view from the same global source and yields Ok or Ambiguous. A forged Model value is not a source-linked projection: require the actual Project result for source identity. Role.SessionProjectable checks every declared participant; Session.ValidSpec itself only checks global formation/wire admission. This separation avoids a cyclic dependency Session -> Role -> Session.

Conjugate is structural recursion swapping Send/Receive and Select/Offer, preserving peer IDs, operation identity and loop markers. For an explicit role, Explicit compiles a local shape via a synthetic private choice owner for offers (fresh ID, never a wire peer). Local loops carry a controlled flag: explicit local controllers are self when controlled, hidden owner otherwise. This metadata represents the source/controller interpretation in normal data, not a new authored protocol construct. A conjugated role can be built through Explicit with its own identity and the conjugated shape. The exact legacy role alias/conjugation linkage and local-loop default must still be checked in the source adapter.

### Knowledge, rather than global choice leakage

For p, classify each global edge as:
- own send/receive = local action with peer and operation;
- own choice/repeat/exit = private control decision, external observation tau;
- all other steps = hidden for p.

Let H be the graph of hidden edges. Close(B) is H* image of B. Belief B is a finite set of original global control paths, closed under H. Initial is Close({entry}); Advance(B,e)=Close(all targets of e from any position in B). No hidden choice label is sent to p. Own private choices update p; local messages update their endpoints; other participants' beliefs remain unchanged. Even if a global branch is decided, an uninvolved participant retains all compatible positions. Upon its own observation the update removes only incompatible positions. Do not intersect its belief with the actual current global position to manufacture knowledge.

Each observer state is a nonempty finite set of graph paths. There are at most 2^|V| possible sets. The library produces all reachable observer states with a bounded strict-addition fixed point; scalar bound is computed without first materializing the powerset. This can be exponential, but is exact for a completed run. No arbitrary path/trace depth limit applies. A smaller host budget yields incomplete evaluation.

ToLTS uses these original-location sets, own private choices as tau, and visible actions with wire payloads. Normal local stop is possible when halt is in the belief. A hidden-only cycle is represented by a tau self-loop; a finite hidden path alone is not infinite divergence. This is a conservative proposed local-control representation, **not an established replacement** for the v6.25 (phase, unique local control location) encoding. Hidden cycles may include erased messages from other participants, so the role interpretation of divergence and stop, and exact gluing migration, need independent legacy parity. The actual *global/composed* graph keeps unrelated visible messages visible, so their repetition is not silently treated as global divergence.

### Conservative projection

Do not determine projectability merely by trace equality or a global scheduler choosing branches. For each nondecider branch, each pair of case bodies either has identical normalized local shape or must have disjoint nonempty first observable receive sets (peer, operation) after hidden control. A possible local stop, local send, private choice or hidden divergence before the distinguishing receive is rejected by this bootstrap. Distinct receive payloads under the SAME peer/operation do not distinguish choices at this stage. Nested cases are checked as well. This is a conservative candidate; it may reject otherwise valid nonlocal control when common private control could be factored out.

Loop knowledge is checked at each reachable belief: when repeat and exit decisions of the same loop are both possible for a noncontroller, compare their postdecision closures. Accept distinct first receives or identical deterministic observation residuals (with terminal and hidden-divergence markers and explicit private events). A decision already distinguished through a preceding receive is not reintroduced as a new ambiguity. The residual equality is a separate bounded greatest-relation calculation over complete observer derivatives, seeded by all singleton closures. It is not the simulation used for behavior refinement. Bound by the number of candidate pairs. This rule approximates the historical “identical observable behavior” option without treating mere equal phase names or labels as equivalence. Its exact correspondence with the old one-iteration repeat/exit-marker algorithm is open.

The projected shape remembers source structure; the observer graph carries the executable candidate semantics. No role is allowed to ignore a failed Projectable check. Unknown membership or incomplete exploration cannot be certified as projectable.

### Role realization

A Role.Realization contains a role model, concrete typed machine LTS, and an explicit Behavior.ValidRefinement with abstract role LTS equality, concrete graph equality, explicit gluing, complete action map, payload/observation translations, initial/terminal and offered-input/progress obligations. The canonical action label is a typed Send/Receive(peer,operation), not ambiguous text concatenation. Unit on abstract wire output does not require the machine output to be Unit if an explicit valid translation is supplied. The paired identity can be encoded in ordinary data.

Composition requires the actual projected role for its session participant and an explicit source-linked machine realization. An arbitrary successful Boolean, structural coincidence alone or unverified gluing is not adequate. The previous Behavior module remains unchanged; its known limitations (including full external initial/configuration domains) still apply.

## 4. Composition

### Participant binding and state space

Every participant is bound exactly once; no extra bindings. A binding includes the original admitted machine (not a pruned edge relation), canonical machine/refinement IDs and a Role.Realized record. Require actual Behavior.Project(machine) equality and actual Role.Project(session,participant) equality. The source loader/verification layer must associate IDs to current authored definitions and trusted evidence, not accept text IDs as proof. Role and machine semantics remain ordinary type membership and terms.

The joint state has one global control path and a finite participant map of (machine state, local uncertainty set). The common state/context/label/input/output types can be ordinary tagged sums for heterogeneous participant models. Generic state membership checks each machine state is admitted, each belief is one of its reachable observations and actual global position is in each belief. Initial uses ordinary finite Cartesian construction for every combination of independently declared machine initials. Do NOT discard an initial combination using a gluing/progress predicate to make a product pass.

### Atomic steps

1. Intrinsic or explicitly mapped silent machine actions interleave with no protocol-position changes.
2. Plain global control advances; knowledge stays unchanged. A private global decision updates exactly the owner's belief. No other local belief is filtered by the global decision.
3. For a global message, join every enabled mapped sender edge with every enabled mapped receiver edge whose raw wire payloads are structurally equal and protocol-admitted. Require both explicit observation mappings to authorize that wire payload, then atomically advance both endpoint machine states, both local beliefs and global control. Other machine states/beliefs stay unchanged. Local output values need not agree. Visible steps not permitted by global control are not performed.
4. A normalized representation-changing wire must be established before this interface; this draft requires equal actual wire input values and exact authorized observation mapping. It does not silently translate a raw payload to make an equality pass. If a legacy refinement expects a representation-changing synchronization at this boundary, specify and verify an explicit wire adaptation first; exact legacy parity is open.
5. The graph is reachable closure under all these rules. With |G| global control locations and |M_p| machine nodes, |B_p| observer states per participant, bound N = |G| × product_p(|M_p| × |B_p|). Each strict reachability iteration adds a state in this finite product. N iterations suffice. State, tuple and map construction is exact even when the derived state is not itself enumerated in the source scope. Verify closure of every generated target; never prune invalid targets via a filtered comprehension.

The terminal condition is global halt and all local views able to halt, independent of endpoint machine terminality. Terminal permits stop; internal machine transitions may still exist, consistent with the earlier first-terminal progress convention. No implicit transport, queues, fairness, nondeterministic pruning or loss of environment alternatives. Raw machine tuple witnesses remain in the binding before projecting to LTS. No raw send is inferred from the synchronized relation.

### Receptiveness, safety and progress

A product graph alone is insufficient: a missing receiver can remove the failed send before any edge is constructed. Raw collects every mapped visible machine offer at a concrete state before the wire filter, receiver join or authorization checks. WeakRaw uses zero or more mapped-silent/intrinsic tau edges, then a raw offer. Consider reachable product states including all configurations arising from silent interleavings. For every current global message and every independently enabled protocol-admitted raw sender payload, require a matching recipient WeakRaw offer of the **same payload**, explicit valid observation map, and compatible local receive knowledge. The local knowledge check is not substituted for checking the actual machine acceptance.

WireSafe separately rejects every out-of-contract or unauthorized reachable weak offer (both sender and receiver); accepting extra receiver payloads is forbidden even if synchronization would exclude them. This is a deliberately explicit stronger wire-side policy; validate exact legacy applicability through migration fixtures. Receptiveness quantifies over each reachable receiver configuration, not one existentially chosen initial machine state. If silent branching reaches another incompatible state, that state's product membership makes its own obligation visible. Sender readiness after silent steps is covered by independently reachable silent interleavings.

Compatible = WireSafe AND Receptive AND Behavior.Progress. Observable cycles allowed; infinite preterminal silent-only execution and nonterminal deadlocks rejected. Termination is a separately selected Behavior.Terminates claim. Aligned (each retained current machine/belief pair in the role's greatest simulation) is a stronger candidate invariant exposed separately. It is deliberately *not* used to restrict graph exploration or imply that weak simulation guarantees alignment at each intermediate product step. Whether an additional correspondence invariant is needed for exact v6.25 composition refinement is open.

Typestate-to-composition refinement is the same Behavior.ValidRefinement over the composition LTS and the abstract machine LTS. It must still supply applicable explicit typed gluing/action mappings and full capability/initial-configuration obligations. Do not infer proof by merely giving the composition the same state field names.

## 5. Review and unresolved gates

The included independent Python review exercises structural control fixtures (including nested loops), observation derivatives and residual equivalence, a simplified atomic product against a full-product enumeration oracle, and directed witnesses for blocking, extra receiver acceptance, multiple initials, silent receiver readiness, three parties and branch knowledge. It does not interpret .uv8 source, test the full typed realizer or translation records, prove a theorem for arbitrary size, or reproduce every old behavioral verdict. It does not cover all concrete legacy projection/loop cases. All old four-library review checks can also be rerun.

This is a proof-of-expressibility **candidate**: the equations use only generic core forms, but the following open items are release blocking for D5/D6 and the language grammar:

- Exact v6.25 Done versus normal loop-exit semantics, explicit local-loop/controller defaults, branch normalization and repeat/exit knowledge rules; validate on the shipped connector/session examples, including projectability where knowledge was established earlier.
- Observer-state vs historical local-control/phase encoding, preservation of projection and conjugation identities, hidden divergence/terminal semantics. The new representation must not weaken or strengthen prior admitted claims without an approved migration.
- Complete wire type/source linking, dependent operation-input instantiation and scoped extension; validate all source references in all declaration categories.
- Exact role realization and composition mappings, changed representation and external initial-configuration domains, capability associations, strong correspondence versus weak simulation and applicability of WireSafe.
- Actual typed interpreter: dependent input checks, structural recursion recognition, candidate syntax including typed pattern binders, scope admission, resource/undefinedness behavior, and executable public parity through reference API.
- Independently check all five previous refinement pairs, with full composition state witnesses and invalid examples. No proof evidence or trusted gate is produced from Python review alone.

No domain-specific Core operator has been introduced. The next design step is Source and Architecture libraries (the remaining original nonbehavioral domain vocabulary), together with a small reference evaluator/harness proving these ordinary expressions can actually be elaborated and executed; do not freeze or replace the normative language grammar based only on pseudocode.
