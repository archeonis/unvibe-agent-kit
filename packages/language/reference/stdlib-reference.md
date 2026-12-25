# Unvibe standard library reference

The shipped modules cover general algebra, behavioral and protocol refinement, and observation models for source and qualitative evidence. Every definition is an ordinary type family. A result annotation `: T` is an inclusion obligation; `: point T` is an inclusion plus constructive point contract. No unannotated family is implicitly asserted. Sources are normative; this inventory is explanatory.

## Class 1 — General modeling

Collection, Strings, Relation, Graph and Refinement. No technology-dependent semantics.

### Collection

NonEmptyList/Set and UniqueList are domains, not constructors which pick witnesses. FieldSet restricts the actual field-name set; intersect it with an open product to constrain exact shape. Collection operations inspect actual finite data without scope truncation.

Source: [stdlib/collection.uv](../stdlib/collection.uv)
Requires: `None`

| Export | Parameters / result point contract |
|---|---|
| `NonEmptyList` | `(A:U₀)` |
| `NonEmptySet` | `(A:U₀)` |
| `UniqueList` | `(A:U₀)` |
| `Indices` | `(A:U₀,xs:List(El(A))) : point Set(Int)` |
| `ToSet` | `(A:U₀,xs:List(El(A))) : point Set(El(A))` |
| `Count` | `(A:U₀,xs:List(El(A)),x:El(A)) : point Int` |
| `ContainsAll` | `(A:U₀,xs:List(El(A)),ys:Set(El(A)))` |
| `Disjoint` | `(A:U₀,xs:Set(El(A)),ys:Set(El(A)))` |
| `Subset` | `(A:U₀,xs:Set(El(A)),ys:Set(El(A)))` |
| `FieldSet` | `(names:Set(String))` |

### Strings

Uses UTF-16 code units, not Unicode scalar counting or locale collation. Prefix tests indices only after checking length. CodeUnit admits integers from 0 to 65535.

Source: [stdlib/strings.uv](../stdlib/strings.uv)
Requires: `Collection.*`

| Export | Parameters / result point contract |
|---|---|
| `CodeUnit` | — |
| `Units` | `(s:String) : point List(CodeUnit)` |
| `FromUnits` | `(xs:List(CodeUnit)) : point String` |
| `Prefix` | `(prefix:String,s:String)` |
| `NonEmpty` | — |

### Relation

Pair uses exact field names first/second; Value describes actual finite sets of pairs. FunctionOn requires exact input domain and single-valuedness. Domain, Range and Compose preserve admitted actual relation points. No implicit function execution.

Source: [stdlib/relation.uv](../stdlib/relation.uv)
Requires: `Collection.FieldSet`

| Export | Parameters / result point contract |
|---|---|
| `Pair` | `(A:U₀, B:U₀)` |
| `Value` | `(A:U₀, B:U₀)` |
| `MakePair` | `(A:U₀, B:U₀, a:El(A), b:El(B)) : point Pair(A,B)` |
| `Domain` | `(A:U₀, B:U₀, r:Value(A,B)) : point Set(El(A))` |
| `Range` | `(A:U₀, B:U₀, r:Value(A,B)) : point Set(El(B))` |
| `Converse` | `(A:U₀, B:U₀, r:Value(A,B)) : point Value(B,A)` |
| `Compose` | `(A:U₀, B:U₀, C:U₀, r:Value(A,B), s:Value(B,C)) : point Value(A,C)` |
| `Image` | `(A:U₀, B:U₀, r:Value(A,B), xs:Set(El(A))) : point Set(El(B))` |
| `Functional` | `(A:U₀, B:U₀, r:Value(A,B))` |
| `Total` | `(A:U₀, B:U₀, d:Set(El(A)), r:Value(A,B))` |
| `FunctionOn` | `(A:U₀, B:U₀, d:Set(El(A)))` |

### Graph

Valid checks all edge endpoints. PositiveClosure uses monotone finite relation growth bounded by the square of node count; Closure adds all node identities. Reachable includes length-zero paths; Acyclic checks positive cycles. Induced deliberately selects a subgraph.

Source: [stdlib/graph.uv](../stdlib/graph.uv)
Requires: `Collection.FieldSet Relation.*`

| Export | Parameters / result point contract |
|---|---|
| `Value` | `(S:U₀)` |
| `Valid` | `(S:U₀)` |
| `Integrity` | `(S:U₀,g:Value(S))` |
| `PositiveClosure` | `(S:U₀,g:Valid(S)) : point Relation.Value(S,S)` |
| `Closure` | `(S:U₀,g:Valid(S)) : point Relation.Value(S,S)` |
| `Reach` | `(S:U₀,g:Valid(S),seeds:Set(El(S))) : point Set(El(S))` |
| `PositiveReachable` | `(S:U₀,g:Valid(S),a:El(S),b:El(S))` |
| `Reachable` | `(S:U₀,g:Valid(S),a:El(S),b:El(S))` |
| `Acyclic` | `(S:U₀,g:Valid(S))` |
| `Induced` | `(S:U₀,g:Valid(S),nodes:Set(El(S))) : point Valid(S)` |

### Refinement

Included checks scoped concrete-to-abstract inclusion in a common carrier. Covers checks pair admission, defined truth of gluing on relevant scoped pairs, and existence of an abstract witness for each scoped concrete member. ActualIncluded checks actual points directly, Witnesses checks coverage of the selected concrete points by a potentially larger relation, and CoversActual checks endpoint membership plus actual witness coverage. No actual collection is truncated to a scope. FieldSet delegates to Collection. Nonvacuity, completeness of artifact observations and stronger substitutability are separate.

Source: [stdlib/refinement.uv](../stdlib/refinement.uv)
Requires: `Collection.FieldSet Relation.*`

| Export | Parameters / result point contract |
|---|---|
| `Pair` | `(A:U₀,C:U₀)` |
| `FieldSet` | `(names:Set(String))` |
| `Included` | `(A:U₀,C:U₀)` |
| `Covers` | `(A:U₀,C:U₀,G:U₀)` |
| `ActualIncluded` | `(A:U₀,C:U₀,cs:Set(El(C)))` |
| `Witnesses` | `(A:U₀,C:U₀,aa:Set(El(A)),cc:Set(El(C)),g:Relation.Value(C,A))` |
| `CoversActual` | `(A:U₀,C:U₀,aa:Set(El(A)),cc:Set(El(C)),g:Relation.Value(C,A))` |

## Class 2 — Behavioral modeling

Operation, Behavior, Session, Role and Composition. These libraries specialize ordinary refinement with extra behavioral obligations.

### Operation

Admissible checks integrity and totality on an independently supplied argument set, not a projection of successful outcomes. Arguments/Results/Step use exact named tuple fields. Refines checks H from abstract arguments to concrete arguments, G from concrete outcomes to abstract outcomes, with generic CoversActual as well as coverage for every H-related concrete outcome. Generic inclusion alone does not ensure input totality. Deterministic and NonVacuous remain separate.

Source: [stdlib/operation.uv](../stdlib/operation.uv)
Requires: `Collection.FieldSet Relation.* Refinement.*`

| Export | Parameters / result point contract |
|---|---|
| `Arguments` | `(C:U₀,I:U₀)` |
| `Results` | `(N:U₀,O:U₀)` |
| `Step` | `(C:U₀,I:U₀,N:U₀,O:U₀)` |
| `Contract` | `(A:U₀,B:U₀)` |
| `Admissible` | `(A:U₀,B:U₀)` |
| `NonVacuous` | `(A:U₀,B:U₀,m:Contract(A,B))` |
| `Deterministic` | `(A:U₀,B:U₀,m:Contract(A,B))` |
| `FromSteps` | `(C:U₀,I:U₀,N:U₀,O:U₀, d:Set(Arguments(C,I)),r:Set(Step(C,I,N,O))) : point Contract(Quote(Arguments(C,I)),Quote(Results(N,O)))` |
| `ToSteps` | `(C:U₀,I:U₀,N:U₀,O:U₀, m:Contract(Quote(Arguments(C,I)),Quote(Results(N,O)))) : point Set(Step(C,I,N,O))` |
| `Applies` | `(A:U₀,B:U₀,m:Contract(A,B),a:El(A))` |
| `Outcomes` | `(A:U₀,B:U₀,m:Contract(A,B),a:El(A)) : point Set(El(B))` |
| `Integrity` | `(A:U₀,B:U₀,m:Contract(A,B))` |
| `Total` | `(A:U₀,B:U₀,m:Contract(A,B))` |
| `RefinementRecord` | `(AA:U₀,AR:U₀,CA:U₀,CR:U₀)` |
| `Refines` | `(AA:U₀,AR:U₀,CA:U₀,CR:U₀, r:RefinementRecord(AA,AR,CA,CR))` |
| `ValidRefinement` | `(AA:U₀,AR:U₀,CA:U₀,CR:U₀)` |

### Behavior

Full LTS retains all nodes, initials, terminals, visible and input vocabulary. Machine projection retains authored operations and distinguishes Keep from Replace. Progress, deadlock, silent divergence and termination are distinct checks. GreatestSimulation is weak observation correspondence over finite pairs; Refines additionally checks explicit translation maps, external initial preservation, input and terminal correspondence and selected progress. Initial and externally required initial coverage use Refinement.Witnesses with the appropriate orientation.

Source: [stdlib/behavior.uv](../stdlib/behavior.uv)
Requires: `Collection.FieldSet Relation.* Operation.* Graph.* Refinement.*`

| Export | Parameters / result point contract |
|---|---|
| `Visible` | `(L:U₀,I:U₀,O:U₀)` |
| `Observation` | `(L:U₀,I:U₀,O:U₀)` |
| `Edge` | `(S:U₀,L:U₀,I:U₀,O:U₀)` |
| `LTS` | `(S:U₀,L:U₀,I:U₀,O:U₀)` |
| `ValidLTS` | `(S:U₀,L:U₀,I:U₀,O:U₀)` |
| `Integrity` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:LTS(S,L,I,O))` |
| `Underlying` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O)) : point Graph.Valid(S)` |
| `SilentGraph` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O)) : point Graph.Valid(S)` |
| `ReachableStates` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O)) : point Set(El(S))` |
| `PreterminalGraph` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O)) : point Graph.Valid(S)` |
| `PreterminalReachable` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O)) : point Set(El(S))` |
| `DeadlockFree` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O))` |
| `NoSilentDivergence` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O))` |
| `Progress` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O))` |
| `NoPreterminalCycles` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O))` |
| `Terminates` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O))` |
| `Context` | `(S:U₀,E:U₀)` |
| `Next` | `(S:U₀)` |
| `Action` | `(S:U₀,E:U₀,I:U₀,O:U₀)` |
| `Machine` | `(S:U₀,E:U₀,L:U₀,I:U₀,O:U₀)` |
| `ValidMachine` | `(S:U₀,E:U₀,L:U₀,I:U₀,O:U₀)` |
| `MachineIntegrity` | `(S:U₀,E:U₀,L:U₀,I:U₀,O:U₀,m:Machine(S,E,L,I,O))` |
| `EffectiveNext` | `(S:U₀,s:El(S),n:Next(S)) : point El(S)` |
| `Project` | `(S:U₀,E:U₀,L:U₀,I:U₀,O:U₀,m:ValidMachine(S,E,L,I,O)) : point ValidLTS(S,L,I,O)` |
| `Offer` | `(L:U₀,I:U₀)` |
| `ActionTarget` | `(AL:U₀)` |
| `RefinementRecord` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀)` |
| `MappedRefinement` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀)` |
| `ValidMaps` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:RefinementRecord(CS,CL,CI,CO,AS,AL,AI,AO))` |
| `WeakVisible` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O)) : point Set(Edge(S,L,I,O))` |
| `Match` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO), e:Edge(CS,CL,CI,CO),a:El(AS),b:El(AS))` |
| `GreatestSimulation` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO)) : point Relation.Value(CS,AS)` |
| `OfferedInputs` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O),s:El(S)) : point Set(Offer(L,I))` |
| `InputsPreserved` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO), sim:Relation.Value(CS,AS))` |
| `InitialCorrespondence` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO), sim:Relation.Value(CS,AS))` |
| `ExternalInitialPreserved` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO), sim:Relation.Value(CS,AS))` |
| `TerminalCorrespondence` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO), sim:Relation.Value(CS,AS))` |
| `Refines` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO), requireProgress:Bool)` |
| `ValidRefinement` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, requireProgress:Bool)` |

### Session

Guarded inductive global syntax is ordinary sum data. Wire stores inputType:U₀ as a quote plus its complete scoped extension. InputWire and WellFormed use Members(El(T)); no projection from successful outcomes. Control compiles source trees by structural recursion; ToLTS emits observable messages and tau edges.

Source: [stdlib/session.uv](../stdlib/session.uv)
Requires: `Collection.FieldSet Relation.* Operation.* Graph.* Behavior.*`

| Export | Parameters / result point contract |
|---|---|
| `Message` | — |
| `Protocol` | — |
| `Wire` | `(V:U₀)` |
| `WireTable` | `(V:U₀)` |
| `Spec` | `(V:U₀)` |
| `ValidSpec` | `(V:U₀)` |
| `WellFormed` | `(V:U₀,s:Spec(V))` |
| `InputWire` | `(V:U₀,T:U₀,values:Restricted(Set(El(V)),xs=>xs=Members(El(T)))) : point Restricted(Wire(V), w => w.inputType=T and w.values=Members(El(T)))` |
| `Segment` | — |
| `Path` | — |
| `Choice` | — |
| `Decision` | — |
| `Event` | — |
| `Edge` | — |
| `BranchSite` | — |
| `ControlGraph` | — |
| `Control` | `(V:U₀,s:ValidSpec(V)) : point ControlGraph` |
| `Underlying` | `(g:ControlGraph) : point Graph.Value(Quote(Path))` |
| `Payloads` | `(V:U₀,s:ValidSpec(V),m:Message) : point Set(El(V))` |
| `ToLTS` | `(V:U₀,s:ValidSpec(V)) : point Behavior.ValidLTS(Quote(Path),Quote(Message),V,Quote(Unit))` |

### Role

Local shape and projected observation residuals are distinct; projectability verifies choices and knowledge, including loops. Explicit roles and projected roles are ordinary tagged values. ValidRefinement links concrete machines to belief-LTS behavior with explicit refinement. No hidden name-based inference.

Source: [stdlib/role.uv](../stdlib/role.uv)
Requires: `Collection.FieldSet Relation.* Graph.* Behavior.* Session.*`

| Export | Parameters / result point contract |
|---|---|
| `Local` | — |
| `Label` | — |
| `Belief` | — |
| `ViewEvent` | — |
| `ViewEdge` | — |
| `View` | — |
| `RoleId` | — |
| `Model` | `(V:U₀)` |
| `ProjectionResult` | `(V:U₀)` |
| `ExplicitResult` | `(V:U₀)` |
| `Erase` | `(p:Session.Protocol,self:String) : point Local` |
| `Conjugate` | `(p:Local) : point Local` |
| `Classify` | `(e:Session.Event,self:String) : point ViewEvent` |
| `BuildView` | `(g:Session.ControlGraph,self:String) : point View` |
| `ValidView` | — |
| `Close` | `(v:ValidView,seeds:Belief) : point Belief` |
| `Advance` | `(v:ValidView,b:Belief,e:ViewEvent) : point Belief` |
| `Initial` | `(v:ValidView) : point Belief` |
| `States` | `(v:ValidView) : point Set(Belief)` |
| `Events` | `(v:ValidView,b:Belief) : point Set(ViewEvent)` |
| `CanHalt` | `(v:ValidView,b:Belief)` |
| `WireValues` | `(V:U₀,m:Model(V),l:Label) : point Set(El(V))` |
| `Projectable` | `(v:ValidView)` |
| `SessionProjectable` | `(V:U₀,s:Session.ValidSpec(V))` |
| `Project` | `(V:U₀,s:Session.ValidSpec(V),self:Restricted(String,p=>p in s.participants)) : point ProjectionResult(V)` |
| `Projected` | `(V:U₀)` |
| `Explicit` | `(V:U₀,id:String,self:String,p:Local,wires:Session.WireTable(V)) : point ExplicitResult(V)` |
| `ToLTS` | `(V:U₀,m:Model(V)) : point Behavior.ValidLTS(Quote(Belief),Quote(Label),V,Quote(Unit))` |
| `RefinementRecord` | `(S:U₀,L:U₀,V:U₀,O:U₀)` |
| `ValidRefinement` | `(S:U₀,L:U₀,V:U₀,O:U₀)` |
| `Simulation` | `(S:U₀,L:U₀,V:U₀,O:U₀,r:ValidRefinement(S,L,V,O)) : point Relation.Value(S,Quote(Belief))` |

### Composition

AssignedPlan verifies exact participant assignments and independent role-refinement witnesses. Product state preserves global control, machine and belief states. Sends/receives synchronize atomically on authorized equal raw payloads. Reachable explores all admitted state combinations; WireSafe and Receptive independently detect out-of-contract offers and blocked sends; Compatible adds progress.

Source: [stdlib/composition.uv](../stdlib/composition.uv)
Requires: `Collection.FieldSet Relation.* Graph.* Behavior.* Session.* Role.*`

| Export | Parameters / result point contract |
|---|---|
| `ParticipantAssignment` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀)` |
| `Plan` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀)` |
| `AssignmentsOK` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:Plan(S,E,L,V,O))` |
| `AssignedPlan` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀)` |
| `Endpoint` | `(S:U₀)` |
| `State` | `(S:U₀)` |
| `AdmittedState` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:AssignedPlan(S,E,L,V,O))` |
| `Initial` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:AssignedPlan(S,E,L,V,O)) : point Set(AdmittedState(S,E,L,V,O,c))` |
| `Outgoing` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:AssignedPlan(S,E,L,V,O), x:AdmittedState(S,E,L,V,O,c)) : point Set(Behavior.Edge(Quote(State(S)),Quote(Session.Message),V,Quote(Unit)))` |
| `Reachable` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:AssignedPlan(S,E,L,V,O)) : point Set(AdmittedState(S,E,L,V,O,c))` |
| `ToLTS` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:AssignedPlan(S,E,L,V,O)) : point Behavior.ValidLTS(Quote(State(S)),Quote(Session.Message),V,Quote(Unit))` |
| `WireSafe` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:AssignedPlan(S,E,L,V,O))` |
| `Receptive` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:AssignedPlan(S,E,L,V,O))` |
| `Aligned` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:AssignedPlan(S,E,L,V,O))` |
| `Compatible` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:AssignedPlan(S,E,L,V,O))` |
| `ValidComposition` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀)` |

## Sampling observations

`Coverage.Call(A,R)` describes an admitted argument or argument tuple and its
actual return value. `Coverage.Event(L,I,O)` records the kind, label, input and
output of a controllable command or an observed passive event.
`Coverage.Trace(S,L,I,O)` keeps one execution's ordered events and concrete
boundary snapshots. A concrete refinement can bind a unary truth predicate over
a set of calls or traces with `coverage Module.Predicate`.

## Observation models

`Ast` describes source nodes, identifiers, keywords and control bodies.
`Call` describes direct and member calls. `Dependency` describes literal
specifiers and resolved edges, including selections between source layers.
`Metrics` describes function metrics. `Ast.ControlBody.statementCount`
counts direct logical statements irrespective of line breaks.

`Judge` describes rubrics and
criterion-level assessments with citations. `StaticRules.ExpectedFinding`
describes an exact source location and message. These are ordinary types
usable in domain-specific predicates and model declarations.
