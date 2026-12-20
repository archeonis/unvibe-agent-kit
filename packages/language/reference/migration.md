# Migration to Unvibe 8 candidate 0.3

## From candidate 0.2

1. Preserve all old constructive result annotations explicitly: `type F(x:Int):Int = x+1 end type` becomes `type F(x:Int): point Int = x+1 end type`. Do not simply keep the old annotation and silently weaken its guarantee. New plain `: T` is a general inclusion contract. The result descriptor is unchanged; neither form casts or intersects it.
2. Point binders in parameter, quantifier and dependent product positions are unchanged. point is now reserved in the grammar; quote a field label or rename an identifier if needed. No new declaration category is introduced.
3. All files remain .uv; select semantic revision 8-candidate-0.3 explicitly in the resolver. Invalidate previous proof/verification cache entries.
4. Retain the libraries Collection, Strings, Relation, Graph, Refinement, Operation, Behavior, Session, Role, Composition. Except for the terminology changes in the following table, their previous exports are retained. Refinement adds ActualIncluded, Witnesses, CoversActual; its existing FieldSet delegates to Collection.FieldSet. Operation and Behavior reuse generic coverage without omitting specialized obligations.
5. Remove imports of Source, Architecture and Quality; they and their dependent component/quality examples are excluded. If the project needs those vocabularies, define project-specific modules and migrate them using point/inclusion annotation semantics. No equivalent builtin or verification shortcut is introduced.
6. Register code refinement and independent evidence in the host API. Replace any design-level binding/realization/conformance semantics with ordinary inclusion or gluing/operation/behavioral refinement. Preserve independent acquisition, explicit mapping, full scope/coverage and selected obligations; an adapter remains technology integration only.

## From v7

Apply the v8 language changes documented in semantics.md §11: a unified type declaration, explicit Quote/El for type-valued points, direct exact point literals, product/record separation, ordinary truth domains, host-selected truth/refinement/evidence claims. Former typed terms require `: point T`, not bare inclusion. Preserve membership, definedness, dependencies, selected truths, actual finite relations and all domain-specific behavioral obligations. Do not retain obsolete syntax compatibility aliases.

The previous parser plan targets an older grammar and must be updated before use. The API in this bundle is a proposed contract, not executable migration tooling.


## Role and composition terminology

| Previous | Candidate 0.3 |
|---|---|
| Role.Realization | Role.RefinementRecord |
| Role.Realized | Role.ValidRefinement |
| Composition.Binding | Composition.ParticipantAssignment |
| Composition.BindingsOK | Composition.AssignmentsOK |
| Composition.BoundPlan | Composition.AssignedPlan |
| Composition plan field bindings | assignments |
| participant assignment field realization | roleRefinement |

The participant assignment is exactly a mapping from a session participant to its concrete machine and valid role refinement, not a second refinement relation. The role witness is the existing stronger behavioral refinement; no changed behavior is intended. These are breaking source and exact-record field renames.
