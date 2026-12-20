# Verification test layout, naming and traceability

## Mirror the canonical specification

Use isomorphic structures for `spec/` and the specification-derived part of `tests/`: preserve the relative directories and file stems of the canonical specification tree. Organize by semantic ownership first, not by test method. Use the project's runner-discoverable file naming; the suffixes in this example are illustrative.

```text
spec/                              tests/
├── architecture/                  ├── architecture/
│   └── dependencies.uv8            │   └── dependencies.test
└── modules/                       └── modules/
    └── ordering/                      └── ordering/
        └── fulfillment.uv8                 ├── fulfillment.property.test
                                           └── fulfillment.model.test
```

A specification can have several test files or cases: keep them adjacent and retain the shared stem. Do not copy the specification into tests or create empty test files for claims that cannot be exercised. Prefer a readable inline predicate. Keep reused nontrivial oracles, observations, generators, fixtures and setup in test support. Do not mirror dependencies, stdlib declarations or every reusable model. A production verifier is a separately authorized system with its own contract and tests. Label methods in test names or metadata rather than splitting the mirrored tree into top-level `property/`, `model/`, or `regression/` directories.

Keep the runner and avoid unrelated moves in existing projects. If existing conventions prevent a physical mirror, make the equivalent grouping explicit in test suites or in a maintained mapping. For a cross-cutting test, place it under its canonical owning specification when possible and record each additional claim it covers. If there is no single owner, use the project's shared test location and link all affected claims. In either direction, a reviewer should be able to locate the counterpart without guessing from a filename.

## Link to the canonical contract

- Bind each executable claim to the canonical `.uv8` path relative to the owning project root and an unambiguous declaration (qualified name segments or a stable ID). Identify the exact clause or obligation when a declaration has several claims.
- Use the project's native binding if available. Otherwise record links in test names, metadata, or a maintained mapping. Make each test case's bindings explicit when a file covers several claims. A mirrored path helps navigation but is not a claim binding or evidence of coverage.
- Record method, actual scope, independent oracle and observed results. Use stable regression identifiers where useful. Report claims without executable evidence and explain why.
- Keep independent test models and oracle predicates as derived artifacts; review any manual translation against the canonical contract. Re-evaluate the affected evidence after changes and preserve each baseline's original configuration.

For stateful checks make fixtures, initialization, isolation, replay and observation boundaries discoverable through the test or support setup. Preserve the project's test command and test-specific configuration. Do not count skips, setup errors, or helper execution as successful conformance evidence.
