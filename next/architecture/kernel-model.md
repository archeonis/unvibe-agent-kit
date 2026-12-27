# Kernel data model and plugin boundary

[K01](../work-packages/01-kernel/k01.md) implements these shared records as `type` aliases in `next/packages/plugin-api/`. The kernel uses those same records directly. Each slice specifies relevant invariants in `next/spec/` and tests them against the real boundary before adding behavior. [Target architecture](README.md) · [Verification obligation catalog](../../docs/plans/08-verification-obligation-catalog.md)

## Linked model, judgment and scope

| Record | Required data and invariants |
| --- | --- |
| `ModelRef` and `SourceRef` | Model content identity, language version, semantic version, selected roots and declaration identity. A source location identifies file and range in the exact snapshot. Declaration, binder and syntax node IDs resolve in that snapshot. |
| `LinkedModel` | Model reference, canonical linked nodes, modules, declarations, imports, resolved references and binder mapping. It carries normalized input to semantic adapters plus source references for diagnostics. A change to a transitive import changes the snapshot used by dependent checks. |
| `PotentialObligation` | Linked origin, candidate family and trigger, source and model identity, and unresolved operand references. It records work to form and carries no semantic judgment. The formation service returns a formed obligation, an invalid diagnostic or an open/unavailable outcome. |
| `VerificationObligation` | Stable obligation ID, catalog family and specific judgment, originating model/declaration/clause, typed operands, assumptions, dependencies and subgoal IDs, semantic scope, subject when applicable, and required evidence class. Distinguish assumptions from conclusions. |
| `VerificationScope` | A tagged derived scope identifies the full declared judgment using type and expression references. An explicit restriction identifies its parent scope and supplied carrier, depth, time bound or projection. A finite type can give a fully derived finite scope. |
| `SubjectRef` | Tagged model, artifact or SUT subject. Artifact identity includes revision or content digest plus the selected symbol or projection. SUT identity includes profile and observation/setup contract versions. |
| `ObservationValue` and `ObservationBatch` | A canonical .uv point with a type reference resolvable in its model. A batch supplies projection/subject identity, coverage or missing observations, and ordering or time provenance when needed. Separate the typed value from its stable wire encoding. Preserve exact integers and collection identity. |

The semantic identity is set by the source, linkage and semantics. Consumer DTOs, runtime caches and engine-native encodings each serve separate boundaries. The shared linked view is immutable and exposes resolved references so plugins can lower it faithfully. Formation, evaluation and observed conformance carry separate judgments.

The Lean worker's general route receives the linked term table and its reachable declarations. Definition references are closure slots, and local references are distances from their binders. Lean checks the constructor shapes, reference bounds and closure of each declaration. A closed table that still needs a formation rule returns `unknown/formation-required`. Lean returns `unknown/linked-budget` when the general route reaches its lowering or request-size limit. Discharging the original obligation requires formation and checked evidence.

### Identity and scope relationships

The field names below fix the minimal information shared across the boundary. IDs are distinct typed references. Their wire form can remain a stable scalar encoding.

```ts
type ModelRef = Readonly<{
  snapshot: ModelId
  entrypoints: readonly SourceId[]
  languageVersion: Version
  semanticsVersion: Version
}>
type VerificationScope =
  | { readonly kind: "derived"; readonly domain: DomainRef }
  | { readonly kind: "restricted"; readonly parent: DomainRef; readonly restriction: RestrictionRef }
type VerificationObligation = Readonly<{
  id: ObligationId
  family: ObligationFamily
  origin: DeclarationRef
  clause: ClauseRef
  judgment: Judgment
  assumptions: readonly ClaimRef[]
  dependencies: readonly ObligationId[]
  subgoals: readonly ObligationId[]
  scope: VerificationScope
  subject: SubjectRef
  requiredEvidence: EvidenceClass
}>
type EvidenceIdentity = Readonly<{
  obligation: ObligationId
  model: ModelRef
  subject: SubjectRef
  scope: VerificationScope
  assumptionsDigest: Digest
  translator: VersionedIdentity
  provider: VersionedIdentity
  tool: VersionedIdentity
  replay: ReplayRef
}>
```

A declaration reference contains its model snapshot and resolved symbol identity. A domain or restriction reference identifies its .uv expression and resolved operands in the same model. Keep a stable obligation ID for unchanged declaration and clause identity; freshness compares the exact model and subject separately. If evidence can transfer after a change, require a checked correspondence under the new model and premises.

## Plugin requests and results

```ts
// Design sketch. The implementing slice chooses the exact export spelling and codecs.
type CheckRequest = Readonly<{
  apiVersion: ApiVersion
  model: ModelRef
  obligation: VerificationObligation
  inputs: BoundInputSet
  route: CapabilityRef
}>
type CheckContext = Readonly<{
  attempt: AttemptId
  limits: RunLimits
  signal: AbortSignal
}>
type PluginCandidate =
  | { readonly kind: "observations"; readonly batch: ObservationBatch }
  | { readonly kind: "witness"; readonly evidence: WitnessCandidate }
  | { readonly kind: "proof"; readonly evidence: ProofCandidate }
  | { readonly kind: "solver-result"; readonly evidence: SolverCandidate }
  | { readonly kind: "assessment"; readonly evidence: AssessmentCandidate }
  | { readonly kind: "declined" | "incomplete" | "failed"; readonly diagnostic: Diagnostic }
```

- `Capability` declares protocol version, request kind, supported judgment families, semantic fragment, scope modes and evidence classes. Discovery reads matched manifest entries before loading. A request still needs eligibility, an API-compatible export and a verified trust decision. Route categories cover evaluation/proof, model search, observations, sampling, generation, mutations and simulation according to the slice.
- `BoundInputSet` identifies exact typed operands, witnesses and subject/projection details without widening the model's admitted domain. `RunLimits` covers wall time, work or sample budgets. Attempt identity, budgets, cancellation and process state are runtime concerns and leave the verification scope unchanged.
- The host resolves a `ModelRef` to an immutable linked view or scoped symbols and provides canonical observation-value operations. It can provide access to external semantic services as typed functions, with authority limited to the current request. A model-search plugin can lower the linked expression and ask the host to recheck a witness. Lean's semantic route executes using its own canonical semantics. Plugins return candidates through the versioned API.
- Generation returns proposed artifacts through its typed route. The kernel validates path confinement and collisions before a permitted commit. Sampling and DES return data such as typed traces, coverage or metrics. Their evidence class stays tied to the method, assumptions and observed scope.

## Kernel state, evidence and public view

| Record | Ownership and transitions |
| --- | --- |
| `ObligationIndex` | Kernel-private graph of the shared obligations, source and observation dependencies and derived subgoals. Freshness follows model, claim and subject identity. Linked snapshots and admitted evidence can be reused by new attempts. |
| `VerificationPlan` and `RunState` | Kernel-owned selected capabilities, order, active attempts and transient results. A pure planner selects using shared records. Runtime state distinguishes planned, loading, running, candidate, rechecking and finished. Cancellation is an attempt outcome; the obligation can remain open. |
| `EvidenceIdentity` | Subject and original obligation/claim references, model/version, scope, premises, plugin and tool versions, translation identity, and replay recipe/digest. For observed runs retain the profile, setup, inputs, seed/path when relevant and required observation metadata. |
| `Evidence` and `VerificationResult` | Kernel admission binds independently checked candidates to identity. Evidence bases distinguish checked proof, complete finite result, solver conclusion under a trust policy, witnessed refutation, observation/sample, simulation, and qualitative assessment. Outcome is separate from evidence strength and distinguishes valid evidence, refutation, unresolved, invalid model, unavailable tool, timeout and invalid evidence. |
| `PublicReport` | Public projection used by CLI, LSP and MCP: claim, subject/profile, scope, verdict, evidence basis and relevant diagnostics. Backend tags remain in internal provenance and replay records. Public DTO conversion preserves verdicts and proof strength. |

Admission and replay recheck the original judgment via the applicable external checker. Compatibility checks handle changed rules and versions before evidence can discharge a claim. A checked proof of a model property and a replayed violation in a SUT can coexist because their subjects differ.

## Boundary acceptance and task ownership

| Check | Task |
| --- | --- |
| Build a plugin outside the candidate workspace using only the public plugin API and any applicable SUT API. It reads a shared linked model and obligation/request type and returns a candidate. Kernel and plugin use the same declarations for those records. | [K01](../work-packages/01-kernel/k01.md) |
| Verify that an incompatible version, invalid tag, unknown reference and incompatible evidence class have distinct rejection paths. Only selected trusted packages evaluate module code. | [K01](../work-packages/01-kernel/k01.md), [K02](../work-packages/01-kernel/k02.md) |
| Trace one request from immutable linked snapshot through the kernel, plugin candidate, independent recheck, stored evidence and public report. Change its budget without changing scope; change model/subject identity and invalidate stale evidence. | [K03](../work-packages/01-kernel/k03.md), [V01](../work-packages/03-verification/v01.md), [V05](../work-packages/03-verification/v05.md), [W01](../work-packages/04-workflow/w01.md) |
| Preserve value admission across the SUT and source observation boundaries. Keep scope, projected values and replay semantics identical through normal, changed-only and installed public entry points. | [C01](../work-packages/05-conformance/c01.md), [C02](../work-packages/05-conformance/c02.md), [C03](../work-packages/05-conformance/c03.md), [U01](../work-packages/06-surfaces/u01.md) |
