# Specification project layout and naming

Use this convention when creating, naming, moving or linking canonical specifications. Follow a project's established compatible conventions when they already exist. For new projects use these defaults. Do not invent extra directories, rename working declarations, or reorganize unrelated artifacts merely to conform to an example.

## Project root and ownership

The project root is the root of the application, library or workspace package being specified, not necessarily the Git repository root. Discover it from the existing package configuration, specifications and tests; ask the user if semantic ownership is materially unclear. A nested package ordinarily owns its own spec/ and tests/ directories. A deliberately shared system-level specification may have its own explicit owner.

Place canonical source files under the owning project's spec/ directory, with the .unvibe extension. Keep tests, fixtures, alternative test-only specifications and implementation outside that canonical specification tree. Treat the canonical specification as the source of requirements. The physical directory layout does not determine module visibility or dependency semantics.

## Suggested layout

A small library may have a single spec/library.unvibe. Introduce folders only when they help semantic navigation or distinct ownership. Example for a larger application:

```text
project/
├── spec/
│   ├── system.unvibe
│   ├── architecture/
│   │   ├── components.unvibe
│   │   └── dependencies.unvibe
│   ├── constraints/
│   │   ├── performance.unvibe
│   │   └── availability.unvibe
│   └── modules/
│       ├── ordering/
│       │   ├── ordering.unvibe
│       │   └── fulfillment.unvibe
│       └── payments/
│           ├── payments.unvibe
│           ├── payment-storage.unvibe
│           └── payment-provider.unvibe
├── tests/
└── src/
```

- system.unvibe, when useful, describes system-level intent, contracts and composition, not a duplicate inventory of all member declarations.
- architecture/ contains shared architecture contracts, structural constraints and component/connector relationships.
- constraints/ contains cross-cutting quality or environment constraints that genuinely have shared semantic ownership. Keep local constraints with the declarations they govern when clearer.
- modules/ groups application specifications by semantic responsibility, not source directory mirroring or a fixed technical layering.
- Place refinements near their semantic owner. Use a separate shared refinements/ grouping only when cross-module ownership justifies it or an existing project convention calls for it. Avoid duplicating hierarchies.

Each file should hold a coherent group of declarations. Multiple explicit, uniquely named modules may coexist in one file if they are cohesive. In v6.25 do not split one module declaration into fragments across files or duplicate module identities. If splitting becomes necessary, introduce distinct meaningful modules with explicit contracts. Preserve stable identities when moving files and update all import paths and test bindings.

## Naming conventions

For new files, use descriptive lower-kebab-case names and directories. Prefer ordering.unvibe, payment-storage.unvibe and response-time.unvibe over generic module1.unvibe, level-2.unvibe, misc.unvibe or version-numbered filenames.

| Artifact | Default convention | Example |
|---|---|---|
| Directory | lower-kebab-case | payment-processing/ |
| Specification file | lower-kebab-case.unvibe | payment-processing.unvibe |
| Module | PascalCase | PaymentProcessing |
| Type | PascalCase | Payment |
| Operation | PascalCase | ProcessPayment |
| Typestate/session/role/composition | PascalCase, meaningful role or lifecycle | PaymentLifecycle |
| Predicate | camelCase, descriptive proposition | isAuthorized |
| Constraint | PascalCase, descriptive property | PaymentDeadline |
| Field, parameter, alias | camelCase | paymentId |
| Refinement | PascalCase, relation-specific | PaymentStorageRefinement |

These are conventions, not language grammar rules. Use the actual installed grammar and project nomenclature; a grammar-reserved identifier must be quoted or avoided as appropriate. Do not rename established declaration identities merely for casing. Prefer names that express the domain and obligation; do not make directory paths, test names or arbitrary obligation identifiers part of a declaration's identity.

## Imports, module boundaries and refinements

Use explicit imports and the actual language version's requires/provides visibility semantics. A path or import alone does not grant access. Keep the module dependency graph, file import graph and refinement relations conceptually distinct. Follow the language's supported rules and validate static linkage across affected entries.

A refinement declares a meaningful relationship between abstract and concrete contracts via the language's explicit refinement mechanism. Do not introduce fixed level numbers or mirror every implementation detail in the DSL. Modeling depth may differ by component. Keep the abstract and concrete declarations distinguishable, using separate modules/files when their ownership or lifecycle warrants it, not to satisfy a fixed folder pattern.

When relocating a specification, preserve its qualified identities, update imports, check targets and documented traceability, and rerun affected validation/tests. All .unvibe files constituting the canonical specification should be discoverable under spec/; test-only alternate models belong in test support/fixtures, not in this tree.
