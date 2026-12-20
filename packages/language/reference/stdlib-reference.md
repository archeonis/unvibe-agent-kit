# Standard library reference — Unvibe 8

All definitions below are ordinary type families. A colon on a signature is a constructive point contract; absence of a colon is not an implicit truth assertion. The source definitions are the normative candidate equations. This generated symbol index is a navigation aid, not a second grammar.

## Architecture

Ordinary models describe ownership, component and connector roles, bindings, capabilities, source mapping, dependency/export policies and independently verified behavioral contracts. U₀ capability contract fields hold quotes; the corresponding actual contract point must belong to El(contract). Plugins are components; external libraries are external participants, not first-party components. No new DSL syntax for adapters or external modules.

Source: [stdlib/architecture.uv](../stdlib/architecture.uv)
Requires: `Collection.FieldSet Source.* Graph.* Operation.* Behavior.* Session.* Role.* Composition.*`

| Export | Parameters / result point contract |
|---|---|
| `Package` | — |
| `ElementKind` | — |
| `Parent` | — |
| `Element` | — |
| `Layer` | — |
| `ImplementationUnit` | — |
| `Capability` | — |
| `RoleDecl` | — |
| `Instance` | — |
| `Binding` | — |
| `Delegation` | — |
| `EdgeGrant` | — |
| `ExportGrant` | — |
| `Design` | — |
| `ValidDesign` | — |
| `References` | `(d:Design)` |
| `Hierarchy` | `(d:LinkedDesign) : Graph.Valid(Quote(String))` |
| `RoleCoverage` | `(d:LinkedDesign)` |
| `RequiredCoverage` | `(d:LinkedDesign)` |
| `DelegationsOK` | `(d:LinkedDesign)` |
| `Model` | — |
| `Mapped` | — |
| `Ownership` | `(m:Model)` |
| `EntryPoints` | `(m:Mapped)` |
| `LayerIsolation` | `(m:Mapped)` |
| `DependencyPolicy` | `(m:Mapped)` |
| `PublicExports` | `(m:Mapped)` |
| `NoForbiddenDeclarations` | `(m:Mapped)` |
| `ExternalSDKIsolation` | `(m:Mapped)` |
| `AcyclicImports` | `(m:Mapped)` |
| `DistributionDirection` | `(m:Mapped)` |
| `ComponentArchitecture` | — |
| `CompleteArchitecture` | — |
| `CapabilityMapping` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,BA:U₀,BR:U₀)` |
| `BehaviorContracts` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,BA:U₀,BR:U₀)` |
| `BehaviorCompatible` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,BA:U₀,BR:U₀, w:BehaviorContracts(S,E,L,V,O,BA,BR))` |
| `ValidBehaviorContracts` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,BA:U₀,BR:U₀)` |

## Behavior

Full LTS retains all nodes, initials, terminals, visible and input vocabulary. Machine projection retains authored operations and distinguishes Keep from Replace. Progress, deadlock, silent divergence and termination are distinct checks. GreatestSimulation is weak observation correspondence over finite pairs; Refines additionally checks explicit translation maps, external initial preservation, input and terminal correspondence and selected progress.

Source: [stdlib/behavior.uv](../stdlib/behavior.uv)
Requires: `Collection.FieldSet Relation.* Operation.* Graph.*`

| Export | Parameters / result point contract |
|---|---|
| `Visible` | `(L:U₀,I:U₀,O:U₀)` |
| `Observation` | `(L:U₀,I:U₀,O:U₀)` |
| `Edge` | `(S:U₀,L:U₀,I:U₀,O:U₀)` |
| `LTS` | `(S:U₀,L:U₀,I:U₀,O:U₀)` |
| `ValidLTS` | `(S:U₀,L:U₀,I:U₀,O:U₀)` |
| `Integrity` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:LTS(S,L,I,O))` |
| `Underlying` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O)) : Graph.Valid(S)` |
| `SilentGraph` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O)) : Graph.Valid(S)` |
| `ReachableStates` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O)) : Set(El(S))` |
| `PreterminalGraph` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O)) : Graph.Valid(S)` |
| `PreterminalReachable` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O)) : Set(El(S))` |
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
| `EffectiveNext` | `(S:U₀,s:El(S),n:Next(S)) : El(S)` |
| `Project` | `(S:U₀,E:U₀,L:U₀,I:U₀,O:U₀,m:ValidMachine(S,E,L,I,O)) : ValidLTS(S,L,I,O)` |
| `Offer` | `(L:U₀,I:U₀)` |
| `ActionTarget` | `(AL:U₀)` |
| `RefinementRecord` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀)` |
| `MappedRefinement` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀)` |
| `ValidMaps` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:RefinementRecord(CS,CL,CI,CO,AS,AL,AI,AO))` |
| `WeakVisible` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O)) : Set(Edge(S,L,I,O))` |
| `Match` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO), e:Edge(CS,CL,CI,CO),a:El(AS),b:El(AS))` |
| `GreatestSimulation` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO)) : Relation.Value(CS,AS)` |
| `OfferedInputs` | `(S:U₀,L:U₀,I:U₀,O:U₀,m:ValidLTS(S,L,I,O),s:El(S)) : Set(Offer(L,I))` |
| `InputsPreserved` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO), sim:Relation.Value(CS,AS))` |
| `InitialCorrespondence` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO), sim:Relation.Value(CS,AS))` |
| `ExternalInitialPreserved` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO), sim:Relation.Value(CS,AS))` |
| `TerminalCorrespondence` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO), sim:Relation.Value(CS,AS))` |
| `Refines` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, r:MappedRefinement(CS,CL,CI,CO,AS,AL,AI,AO), requireProgress:Bool)` |
| `ValidRefinement` | `(CS:U₀,CL:U₀,CI:U₀,CO:U₀,AS:U₀,AL:U₀,AI:U₀,AO:U₀, requireProgress:Bool)` |

## Collection

NonEmptyList/Set and UniqueList are domains, not constructors which pick witnesses. FieldSet restricts the actual field-name set; intersect it with an open product to constrain exact shape. Collection operations inspect actual finite data without scope truncation.

Source: [stdlib/collection.uv](../stdlib/collection.uv)
Requires: `None`

| Export | Parameters / result point contract |
|---|---|
| `NonEmptyList` | `(A:U₀)` |
| `NonEmptySet` | `(A:U₀)` |
| `UniqueList` | `(A:U₀)` |
| `Indices` | `(A:U₀,xs:List(El(A))) : Set(Int)` |
| `ToSet` | `(A:U₀,xs:List(El(A))) : Set(El(A))` |
| `Count` | `(A:U₀,xs:List(El(A)),x:El(A)) : Int` |
| `ContainsAll` | `(A:U₀,xs:List(El(A)),ys:Set(El(A)))` |
| `Disjoint` | `(A:U₀,xs:Set(El(A)),ys:Set(El(A)))` |
| `Subset` | `(A:U₀,xs:Set(El(A)),ys:Set(El(A)))` |
| `FieldSet` | `(names:Set(String))` |

## Composition

BoundPlan verifies exact participant bindings and independent realization witnesses. Product state preserves global control, machine and belief states. Sends/receives synchronize atomically on authorized equal raw payloads. Reachable explores all admitted state combinations; WireSafe and Receptive independently detect out-of-contract offers and blocked sends; Compatible adds progress.

Source: [stdlib/composition.uv](../stdlib/composition.uv)
Requires: `Collection.FieldSet Relation.* Graph.* Behavior.* Session.* Role.*`

| Export | Parameters / result point contract |
|---|---|
| `Binding` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀)` |
| `Plan` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀)` |
| `BindingsOK` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:Plan(S,E,L,V,O))` |
| `BoundPlan` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀)` |
| `Endpoint` | `(S:U₀)` |
| `State` | `(S:U₀)` |
| `AdmittedState` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:BoundPlan(S,E,L,V,O))` |
| `Initial` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:BoundPlan(S,E,L,V,O)) : Set(AdmittedState(S,E,L,V,O,c))` |
| `Outgoing` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:BoundPlan(S,E,L,V,O), x:AdmittedState(S,E,L,V,O,c)) : Set(Behavior.Edge(Quote(State(S)),Quote(Session.Message),V,Quote(Unit)))` |
| `Reachable` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:BoundPlan(S,E,L,V,O)) : Set(AdmittedState(S,E,L,V,O,c))` |
| `ToLTS` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:BoundPlan(S,E,L,V,O)) : Behavior.ValidLTS(Quote(State(S)),Quote(Session.Message),V,Quote(Unit))` |
| `WireSafe` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:BoundPlan(S,E,L,V,O))` |
| `Receptive` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:BoundPlan(S,E,L,V,O))` |
| `Aligned` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:BoundPlan(S,E,L,V,O))` |
| `Compatible` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀,c:BoundPlan(S,E,L,V,O))` |
| `ValidComposition` | `(S:U₀,E:U₀,L:U₀,V:U₀,O:U₀)` |

## Graph

Valid checks all edge endpoints. PositiveClosure uses monotone finite relation growth bounded by the square of node count; Closure adds all node identities. Reachable includes length-zero paths; Acyclic checks positive cycles. Induced deliberately selects a subgraph.

Source: [stdlib/graph.uv](../stdlib/graph.uv)
Requires: `Collection.FieldSet Relation.*`

| Export | Parameters / result point contract |
|---|---|
| `Value` | `(S:U₀)` |
| `Valid` | `(S:U₀)` |
| `Integrity` | `(S:U₀,g:Value(S))` |
| `PositiveClosure` | `(S:U₀,g:Valid(S)) : Relation.Value(S,S)` |
| `Closure` | `(S:U₀,g:Valid(S)) : Relation.Value(S,S)` |
| `Reach` | `(S:U₀,g:Valid(S),seeds:Set(El(S))) : Set(El(S))` |
| `PositiveReachable` | `(S:U₀,g:Valid(S),a:El(S),b:El(S))` |
| `Reachable` | `(S:U₀,g:Valid(S),a:El(S),b:El(S))` |
| `Acyclic` | `(S:U₀,g:Valid(S))` |
| `Induced` | `(S:U₀,g:Valid(S),nodes:Set(El(S))) : Valid(S)` |

## Operation

Admissible checks integrity and totality on an independently supplied argument set, not a projection of successful outcomes. Arguments/Results/Step use exact named tuple fields. Refines checks H from abstract arguments to concrete arguments, G from concrete outcomes to abstract outcomes, with coverage for every related concrete outcome. Deterministic and NonVacuous remain separate.

Source: [stdlib/operation.uv](../stdlib/operation.uv)
Requires: `Collection.FieldSet Relation.*`

| Export | Parameters / result point contract |
|---|---|
| `Arguments` | `(C:U₀,I:U₀)` |
| `Results` | `(N:U₀,O:U₀)` |
| `Step` | `(C:U₀,I:U₀,N:U₀,O:U₀)` |
| `Contract` | `(A:U₀,B:U₀)` |
| `Admissible` | `(A:U₀,B:U₀)` |
| `NonVacuous` | `(A:U₀,B:U₀,m:Contract(A,B))` |
| `Deterministic` | `(A:U₀,B:U₀,m:Contract(A,B))` |
| `FromSteps` | `(C:U₀,I:U₀,N:U₀,O:U₀, d:Set(Arguments(C,I)),r:Set(Step(C,I,N,O))) : Contract(Quote(Arguments(C,I)),Quote(Results(N,O)))` |
| `ToSteps` | `(C:U₀,I:U₀,N:U₀,O:U₀, m:Contract(Quote(Arguments(C,I)),Quote(Results(N,O)))) : Set(Step(C,I,N,O))` |
| `Applies` | `(A:U₀,B:U₀,m:Contract(A,B),a:El(A))` |
| `Outcomes` | `(A:U₀,B:U₀,m:Contract(A,B),a:El(A)) : Set(El(B))` |
| `Integrity` | `(A:U₀,B:U₀,m:Contract(A,B))` |
| `Total` | `(A:U₀,B:U₀,m:Contract(A,B))` |
| `RefinementRecord` | `(AA:U₀,AR:U₀,CA:U₀,CR:U₀)` |
| `Refines` | `(AA:U₀,AR:U₀,CA:U₀,CR:U₀, r:RefinementRecord(AA,AR,CA,CR))` |
| `ValidRefinement` | `(AA:U₀,AR:U₀,CA:U₀,CR:U₀)` |

## Quality

Typed requirement and sample points identify subject/revision/profile/acquisition. accepted:U₀ holds quoted admissible measurements. Applicability precedes acceptance; acceptance tests actual observed point membership in El(accepted). Empty samples can vacuously satisfy MeetsAll; NonEmptySample and HasViolation are independent. Not-falsified is not proof of universal runtime behavior.

Source: [stdlib/quality.uv](../stdlib/quality.uv)
Requires: `Collection.FieldSet`

| Export | Parameters / result point contract |
|---|---|
| `Profile` | `(P:U₀)` |
| `Requirement` | `(O:U₀,P:U₀)` |
| `Observation` | `(O:U₀,P:U₀)` |
| `Applicable` | `(O:U₀,P:U₀,r:Requirement(O,P),o:Observation(O,P))` |
| `ApplicableObservation` | `(O:U₀,P:U₀,r:Requirement(O,P))` |
| `Accepts` | `(O:U₀,P:U₀,r:Requirement(O,P),o:ApplicableObservation(O,P,r))` |
| `Violates` | `(O:U₀,P:U₀,r:Requirement(O,P),o:ApplicableObservation(O,P,r))` |
| `Sample` | `(O:U₀,P:U₀,r:Requirement(O,P))` |
| `MeetsAll` | `(O:U₀,P:U₀,r:Requirement(O,P),xs:Sample(O,P,r))` |
| `HasViolation` | `(O:U₀,P:U₀,r:Requirement(O,P),xs:Sample(O,P,r))` |
| `NonEmptySample` | `(O:U₀,P:U₀,r:Requirement(O,P))` |
| `TimingObservation` | — |
| `AcceptedTiming` | `(maxMs:Restricted(Int,n=>n>=0))` |

## Refinement

Included checks scoped concrete-to-abstract inclusion in a common carrier. Covers checks pair admission, defined truth of gluing on relevant scoped pairs, and existence of an abstract witness for each scoped concrete member. Actual gluing relation entries must be admitted independently; nonvacuity, constructive mappings and domain-specific substitutability are separate.

Source: [stdlib/refinement.uv](../stdlib/refinement.uv)
Requires: `None`

| Export | Parameters / result point contract |
|---|---|
| `Pair` | `(A:U₀,C:U₀)` |
| `FieldSet` | `(names:Set(String))` |
| `Included` | `(A:U₀,C:U₀)` |
| `Covers` | `(A:U₀,C:U₀,G:U₀)` |

## Relation

Pair uses exact field names first/second; Value describes actual finite sets of pairs. FunctionOn requires exact input domain and single-valuedness. Domain, Range and Compose preserve admitted actual relation points. No implicit function execution.

Source: [stdlib/relation.uv](../stdlib/relation.uv)
Requires: `Collection.FieldSet`

| Export | Parameters / result point contract |
|---|---|
| `Pair` | `(A:U₀, B:U₀)` |
| `Value` | `(A:U₀, B:U₀)` |
| `MakePair` | `(A:U₀, B:U₀, a:El(A), b:El(B)) : Pair(A,B)` |
| `Domain` | `(A:U₀, B:U₀, r:Value(A,B)) : Set(El(A))` |
| `Range` | `(A:U₀, B:U₀, r:Value(A,B)) : Set(El(B))` |
| `Converse` | `(A:U₀, B:U₀, r:Value(A,B)) : Value(B,A)` |
| `Compose` | `(A:U₀, B:U₀, C:U₀, r:Value(A,B), s:Value(B,C)) : Value(A,C)` |
| `Image` | `(A:U₀, B:U₀, r:Value(A,B), xs:Set(El(A))) : Set(El(B))` |
| `Functional` | `(A:U₀, B:U₀, r:Value(A,B))` |
| `Total` | `(A:U₀, B:U₀, d:Set(El(A)), r:Value(A,B))` |
| `FunctionOn` | `(A:U₀, B:U₀, d:Set(El(A)))` |

## Role

Local shape and projected observation residuals are distinct; projectability verifies choices and knowledge, including loops. Explicit roles and projected roles are ordinary tagged values. Realized links concrete machines to belief-LTS behavior with explicit refinement. No hidden name-based inference.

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
| `Erase` | `(p:Session.Protocol,self:String) : Local` |
| `Conjugate` | `(p:Local) : Local` |
| `Classify` | `(e:Session.Event,self:String) : ViewEvent` |
| `BuildView` | `(g:Session.ControlGraph,self:String) : View` |
| `ValidView` | — |
| `Close` | `(v:ValidView,seeds:Belief) : Belief` |
| `Advance` | `(v:ValidView,b:Belief,e:ViewEvent) : Belief` |
| `Initial` | `(v:ValidView) : Belief` |
| `States` | `(v:ValidView) : Set(Belief)` |
| `Events` | `(v:ValidView,b:Belief) : Set(ViewEvent)` |
| `CanHalt` | `(v:ValidView,b:Belief)` |
| `WireValues` | `(V:U₀,m:Model(V),l:Label) : Set(El(V))` |
| `Projectable` | `(v:ValidView)` |
| `SessionProjectable` | `(V:U₀,s:Session.ValidSpec(V))` |
| `Project` | `(V:U₀,s:Session.ValidSpec(V),self:Restricted(String,p=>p in s.participants)) : ProjectionResult(V)` |
| `Projected` | `(V:U₀)` |
| `Explicit` | `(V:U₀,id:String,self:String,p:Local,wires:Session.WireTable(V)) : ExplicitResult(V)` |
| `ToLTS` | `(V:U₀,m:Model(V)) : Behavior.ValidLTS(Quote(Belief),Quote(Label),V,Quote(Unit))` |
| `Realization` | `(S:U₀,L:U₀,V:U₀,O:U₀)` |
| `Realized` | `(S:U₀,L:U₀,V:U₀,O:U₀)` |
| `Simulation` | `(S:U₀,L:U₀,V:U₀,O:U₀,r:Realized(S,L,V,O)) : Relation.Value(S,Quote(Belief))` |

## Session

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
| `InputWire` | `(V:U₀,T:U₀,values:Restricted(Set(El(V)),xs=>xs=Members(El(T)))) : Restricted(Wire(V), w => w.inputType=T and w.values=Members(El(T)))` |
| `Segment` | — |
| `Path` | — |
| `Choice` | — |
| `Decision` | — |
| `Event` | — |
| `Edge` | — |
| `BranchSite` | — |
| `ControlGraph` | — |
| `Control` | `(V:U₀,s:ValidSpec(V)) : ControlGraph` |
| `Underlying` | `(g:ControlGraph) : Graph.Value(Quote(Path))` |
| `Payloads` | `(V:U₀,s:ValidSpec(V),m:Message) : Set(El(V))` |
| `ToLTS` | `(V:U₀,s:ValidSpec(V)) : Behavior.ValidLTS(Quote(Path),Quote(Message),V,Quote(Unit))` |

## Source

Source snapshot observes resolved artifacts, declarations, dependencies and reexports/signature references. Independent inventory defines expected coverage, with explicit exclusions. ValidObservation validates snapshot against inventory, not vice versa. A model does not read or authenticate real files; host observations must carry trusted provenance.

Source: [stdlib/source.uv](../stdlib/source.uv)
Requires: `Collection.FieldSet Graph.*`

| Export | Parameters / result point contract |
|---|---|
| `Artifact` | — |
| `Location` | — |
| `Span` | — |
| `Declaration` | — |
| `Symbol` | — |
| `Origin` | — |
| `ExportKey` | — |
| `Export` | — |
| `Use` | — |
| `Dependency` | — |
| `Unresolved` | — |
| `FileIdentity` | — |
| `Inventory` | — |
| `ValidInventory` | — |
| `Snapshot` | — |
| `ValidSnapshot` | — |
| `ValidObservation` | `(i:ValidInventory)` |
| `Integrity` | `(s:Snapshot)` |
| `ContainsArtifact` | `(s:Snapshot,id:String)` |
| `Declares` | `(s:Snapshot,symbol:Symbol)` |
| `ExportIntegrity` | `(s:Snapshot,e:Export)` |
| `NoUnresolved` | `(s:Snapshot)` |
| `InventoryIntegrity` | `(i:Inventory)` |
| `RootsCovered` | `(i:Inventory,s:Snapshot)` |
| `Covers` | `(i:ValidInventory,s:ValidSnapshot)` |
| `MatchesRequest` | `(i:Inventory,s:Snapshot)` |
| `DependencyGraph` | `(s:ValidSnapshot) : Graph.Valid(Quote(String))` |
| `Acyclic` | `(s:ValidSnapshot)` |
| `DependenciesFrom` | `(s:ValidSnapshot,id:String) : Set(Dependency)` |
| `PublicSurface` | `(s:ValidSnapshot,id:String) : Set(Export)` |
| `ExportShape` | — |
| `ExportShapes` | `(s:ValidSnapshot) : Set(ExportShape)` |

## Strings

Uses UTF-16 code units, not Unicode scalar counting or locale collation. Prefix tests indices only after checking length. CodeUnit admits integers from 0 to 65535.

Source: [stdlib/strings.uv](../stdlib/strings.uv)
Requires: `Collection.*`

| Export | Parameters / result point contract |
|---|---|
| `CodeUnit` | — |
| `Units` | `(s:String) : List(CodeUnit)` |
| `FromUnits` | `(xs:List(CodeUnit)) : String` |
| `Prefix` | `(prefix:String,s:String)` |
| `NonEmpty` | — |
