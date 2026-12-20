> Supporting domain design rationale migrated from v7. The v8 grammar, semantics and ordinary source definitions elsewhere in this package govern concrete syntax and normative interpretation. Historical parity gaps remain open.

# Source and Architecture — semantic bootstrap

**Status:** proposed standard library equations. The only underlying semantic categories remain Type, Term, Predicate and Refinement; modules and symbol linkage organize them. Neither source inspection nor architecture becomes a language primitive.

## 1. Source: observation, not policy

Source models already observed data. Programs are not executed, scanned or loaded by an Unvibe term. A separately implemented, trusted extractor observes the target artifacts (including source declarations and resolved imports/exports), and a verifier admits the resulting model. The collector may be an external tool accessed through a connector. Its identity and scope are part of the verification request.

- Artifact and Location distinguish locally inspected files (canonical logical path, digest, length) from opaque external module entries (resolved package/version/entry). Lengths and spans use UTF-16 code units in this candidate TypeScript profile, with half-open offsets. No actual digest or offset calculation is provided.
- Declaration records symbol identity, name, kind and local span, including class expressions and anonymous declarations. Symbol, Origin, Use and Export distinguish public spelling from ultimate resolved symbol identity. Reexport chains and transitive signature references matter; checking a barrel file alone is insufficient.
- Dependency includes source and target identity, edge kind, type/value distinction, access kind, actual named uses, and source span. Unresolved records remain visible; the architecture admission rejects them. Unknown dynamic resolution is not an implicit allowed edge.
- Inventory is an independent expected selection: revision, configuration, resolver, extractor, roots, expected file identities and named exclusions. It must not be constructed by filtering the extractor output. Covers checks request identity, exact local file coverage and explicit exclusions against Snapshot; incidental external entries are not local coverage. ValidSnapshot checks internal structural integrity. ValidObservation additionally couples it to an independent inventory.
- DependencyGraph and Acyclic are derived from actual observed edges. PublicSurface and ExportShapes expose resolved exports and signature references for policy use.

The candidate uses one resolved public name per ESM surface (with type-only distinction), not separate overload/declaration-space facets. Namespace exports without sufficiently resolved named provenance fail closed where public policy needs exact origins. The extractor must provide all edges, declarations, signature references and valid identities; review of internally consistent model data alone cannot demonstrate that extraction is complete or authentic. A production verifier must bind the admitted observation to the exact input revision, inventory, trusted extractor version, configuration, resolution and evidence. A digest string is not proof of authenticity.

## 2. Architecture: ordinary refinements

Design is the independently authored architecture model. Model combines a valid Design with the source inventory and observed snapshot; Mapped additionally demands exact correspondence of artifacts, ownership, packages and entry points. Names do not by themselves establish ownership or a layer.

### Component model

Component and composite declare their Boundary (requires/provides capabilities), Internal (including Application and Domain), Driving and Driven adapters, plus controlled entry/assembly units. A driving adapter translates the provided boundary to internal operations. A driven adapter translates internal needs to the required boundary. Boundary does not export private domain or adapter details. The connector is a separate architecture element with roles and per-instance participant bindings, rather than a global dependency sink.

External systems/libraries are external participants, not first-party components. Plugins are identified ordinary components, not another semantic category or vendor library. A connector may attach a real external participant to a component's driven adapter; inventing a first-party component for a vendor package is unnecessary. Explicit SDK grants bind access to the matching external participant and its owner's adapter. Platform dependencies are classified independently of SDK connections.

RoleCoverage requires exactly one binding for every role of each instance and no extra bindings, valid parent scope, participant ownership and directions, and appropriate adapter/external assignment. Mandatory nonroot requires must be bound or legitimately delegated. Delegation explicitly connects a parent's capability to a child of the appropriate direction; it is not automatic import visibility. This model checks declarative wiring separately from behavioral validity.

### Dependency and export constraints

LayerIsolation and DependencyPolicy are a conservative candidate architecture style, not language rules. They cover same-owner dependency directions and cross-owner dependency grants, including type-only dependencies. Cross-owner grants are explicit and identify the observed dependency and resolved symbol uses, rather than allowing all imports from a package. A shared-contract exception is limited to exact named type-only uses of admissible public contract symbols. SDK, platform, wiring and library grants are distinguished. Testing access is restricted; distribution direction forbids core dependencies on stdlib/extension packages. AcyclicImports rejects cycles. NoForbiddenDeclarations rejects interface/class/class-expression declarations in inspected first-party source.

PublicExports requires exact observed surface grants and ultimate origin, including signature references. Local/internal exports are distinct from public entry exports. Any permitted public delegation has an explicit mapping to a child boundary. Merely reexporting an internal or vendor symbol through a barrel cannot authorize leakage. External vendor source is opaque. CompleteArchitecture combines ComponentArchitecture with zero inventory exclusions; a scoped claim with declared exclusions does not establish a whole-project claim. It is complete only relative to the independently selected inventory, not arbitrary undiscovered roots.

The strict sharing, platform grant, public-export and cycle policy are proposed architectural defaults; alternative styles may be defined by users as independent library refinements.

## 3. Behavioral obligations

ValidBehaviorContracts is separate from the source-structure claim. It includes actual Session.ValidSpec values for connector declarations, Operation.Admissible values for capabilities, Composition.ValidComposition values for connector instances, and operation refinement values per role/capability/action and delegation. It requires these values to match the declared relationship and coverage; symbolic contract/machine/refinement IDs alone are insufficient.

A provided capability is the abstract contract of its realizing action. For requires, the required boundary is concrete relative to the corresponding role action; delegation preserves the analogous direction. This is a conservative proposed orientation, using the existing Operation refinement rather than new semantic primitives. A capability's contract is itself a quoted type descriptor; the actual admitted contract point belongs to El of that descriptor. The current generic behavior model shares explicit type carriers; tagged sums may be used for heterogeneous participants, subject to static admission.

Neither the static Architecture model nor the behavioral bundle proves a running implementation conforms to its model. Canonical provenance linking of IDs to actual current checked source and refinement evidence, implementation conformance and system-wide interaction among multiple connector instances remain separate verifier obligations. No boolean field on the input grants trust. Wiring that passes structural tests can still fail behavioral compatibility.

## 4. Review and legacy migration

The independent Python review exercises selected finite layer/grant equations against separate table/Boolean oracles, role coverage, and directed evidence/export cases. It checks lexical keyword block balancing for every candidate source file. It is not an Unvibe parser or interpreter, source extractor, ArchUnitTS adapter, trusted evidence implementation, or proof of the complete library equations.

The included legacy declarative inventory is extracted from v6.25 connector manifest data: seven connector families and fifteen role-binding instances. The review checks named participants and role coverage; it does not migrate or prove legacy protocol behavior. The component example uses fictional file identities to illustrate a model and a membership claim, not verified evidence. Full v6.25 semantic/conformance parity and actual independent source-to-observation golden fixtures remain open.

D9 (Source and Architecture): candidate specification and finite review completed; source elaboration, interpreter, trusted extractor integration, exact evidence provenance, behavioral admission, runtime conformance and legacy parity are still open. Earlier D1–D8 review status is not promoted by this package.
