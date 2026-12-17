# Verification test layout, naming and traceability

Use this convention for new specification-derived verification artifacts. Preserve the project's established runner-discoverable naming patterns and directory structure when compatible; do not reorganize an existing project or install a new runner without a need and authorization.

## Placement

Tests belong to the same owning project as the canonical spec/ directory, normally under tests/. For a nested package the paths are relative to that package's root. Follow deliberate shared system/integration-test ownership conventions.

Organize tests by verification purpose and, where useful, semantic module. The following directories are options, not a mandatory hierarchy:

```text
tests/
├── unit/
│   └── payments/
│       └── payment-amount.test.ts
├── property/
│   └── payments/
│       └── amount-membership.test.ts
├── model/
│   └── ordering/
│       └── order-lifecycle.test.ts
├── regression/
│   └── payments/
│       └── duplicate-payment.test.ts
├── architecture/
│   └── component-dependencies.test.ts
├── integration/
├── system/
├── metric/
├── specification/           # selective specification-only checks
├── refinement/              # selective specification-to-specification checks
└── support/
    ├── models/
    ├── fixtures/
    └── setup/
```

A small project may use a few flat test files. Create only used folders. A single test may touch more than one verification concern; place it according to its primary purpose rather than duplicating assertions. A property or model test may execute the real implementation and is a conformance test; no separate conformance/ folder is required.

- unit/: focused operation/domain checks; general requirements still deserve appropriate broad properties.
- property/: property-based and finite-domain general checks (record actual bounds and coverage).
- model/: stateful, protocol and sequence checks with independent reference models.
- regression/: reproductions of specific known defects, linked to the affected declaration and regression identity.
- architecture/: structural constraints, component contracts and dependency rules.
- integration/ and system/: real composition and external observation boundaries.
- metric/: empirical observations with declared conditions, workload and limitations.
- specification/ and refinement/: use selectively when executable model analysis provides useful evidence beyond semantic review; do not recreate the language interpreter for each project.
- support/: reusable oracles, models, generators, fixture data, alternate .unvibe models, migrations and stateful setup. Helpers are not tests themselves; avoid runner-discoverable suffixes on support files.

## Naming

Use lower-kebab-case filenames with the project's native test-runner suffix (for example .test.ts in Node projects). Prefer the domain behavior or formal claim being checked over generic names, e.g.:

- payments/amount-membership.test.ts
- ordering/order-lifecycle.test.ts
- architecture/no-direct-storage-dependency.test.ts
- regression/duplicate-payment.test.ts

Test names in the runner describe the expected property or observable behavior in plain language. For example, "Payment amount rejects integers outside the specified interval" or "Order cancellation preserves the terminal-state invariant". A filename is not a declaration ID, proof or obligation.

When helpful, retain a stable named regression identifier in code or metadata rather than encoding an arbitrary workflow task ID in a file path. Follow the installed check API's regression identifier requirements. Prefer explicit scope and method metadata rather than inferring them from folder names.

## Link to the canonical contract

- Bind each relevant executable claim to the canonical .unvibe path relative to the owning project root and an unambiguous declaration target (prefer qualified decoded segments or stable identity where supported).
- Use check() with the actual installed API where supported; see [check API](check-api.md). Do not insert workflow registration or hard phase commands. For unsupported targets, identify the declaration and binding limitation explicitly.
- Record the actual verified scope, method, independent oracle and observed results. A bound file name or declared method does not prove semantic correspondence or completeness.
- Where one test file contains multiple claims, use individually identifiable checks/test cases, rather than a broad opaque success assertion. Trace the affected claims even when several tests share an oracle.
- Do not silently duplicate the canonical requirements as a parallel spec file; independent executable models and oracle predicates remain derived verification artifacts. Review any manual translation against the canonical contract.
- On a relevant contract, test, implementation or environment change re-evaluate the affected evidence. Keep historical baseline evidence tied to the historical configuration.

For stateful checks make fixtures, initialization, isolation, replay and observation boundaries discoverable through the test or support setup. Preserve the project's existing test command and test-specific configuration. Do not count skipped tests, setup errors or helper execution as successful conformance evidence.
