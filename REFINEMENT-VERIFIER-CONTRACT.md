# Refinement verification contract

The governing claim is a linked `.uv` declaration. The verifier derives evidence for an explicitly selected obligation. A language load or a type annotation alone establishes no verification result.

- A `.uv` refinement under `spec/` can select truth, concrete operation, behavior, step, or observation verification. Concrete manifests identify the SUT, carrier and scope. Finite safety and simulation use separate scope manifests with authored or generated evidence.
- A trusted Node `*.refinement.ts` or `*.refinement.mts` can attach explicitly configured verifiers. Path and export selectors track the real subject. A verifier exposes a descriptor with permitted evidence bases, settings and tracked inputs.
- `verify --list` discovers obligations and reports freshness. It neither executes a verifier nor acquires observations. Loading a trusted binding may execute its module initialization.
- `proof-obligations.lock` records the latest evidence per check. Its identity tracks the linked specification, subject, binding or manifest, configured inputs, and verifier version. A stale record cannot discharge a required check. A current admitted refutation prevents acceptance.
- A finite model result applies to the selected specification and declared scope. Stored witnesses and failure paths can be checked against the same model. PBT and MBT observations are empirical. Scoped exhaustive execution additionally requires independent coverage justification. Qualitative Pi results carry cited assessments. Verdicts and evidence bases remain distinct.
- TypeScript source facts enter the model through the TypeScript observer plugin. A project can select source scope and use ordinary `Ast`, `Call`, `Dependency` or `Metrics` predicates. An unresolved required observation leaves the obligation open.

[Verification guide](packages/verification/README.md) · [Concrete refinement and manifest examples](packages/agents/skills/unvibe-verification/references/concrete-refinements.md) · [Finite model evidence](packages/agents/skills/unvibe-verification/references/finite-model-checks.md)

## Static point fixture

The following fixture checks canonical point formation. Point records can describe source policies as data. Applying a policy to real files requires an observation refinement.

```uv
module StaticFixture
  type DependencyRule = product kind:String, from:String, forbidden:String end product end type
  type LayerBoundaries: point DependencyRule =
    record kind:"forbid-dependency", from:"src/ledger/**", forbidden:"src/http/**" end record
  end type
  type ConstructRule = product kind:String, construct:String end product end type
  type NoDebugger: point ConstructRule =
    record kind:"forbid-construct", construct:"debugger" end record
  end type
  type ImportRule = product kind:String, construct:String, specifier:String end product end type
  type NoHttpImport: point ImportRule =
    record kind:"forbid-construct", construct:"import", specifier:"./http.ts" end record
  end type
end module
```
