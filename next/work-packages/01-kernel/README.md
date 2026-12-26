# 01 · Kernel and plugin API

[Project context](../../README.md#project-context) · [Shared kernel model](../../architecture/kernel-model.md)

## Why this package exists

A common kernel keeps claim identity, scope, routing and evidence rules consistent across clients and backends. Plugins supply independent executions and candidate results. The kernel selects a trusted capability for each exact request and controls whether the returned evidence can close it.

## Inputs and ownership

Use the first harness slice and the architecture's shared records. This package owns the plugin API, pure planning and run state, Node discovery/loading, and the public kernel entry point. Semantic judgments belong to the language/Lean path and engine-specific translation stays in plugins. Model the boundary using small .uv slices before writing the corresponding TypeScript.

## Handoff and completion

Show that a plugin built against the public contract runs the same obligation the kernel planned. Listing leaves plugin modules unevaluated. Loading requires trust and compatibility. Valid evidence passes recheck; unavailable executors, cancellation and false or invalid evidence produce their respective outcomes. Language, verification and conformance packages can extend capabilities without adding engine dependencies to the kernel.

## Tasks

- [K01 · Define the shared data contracts](k01.md)
- [K02 · Discover and load the selected plugin](k02.md)
- [K03 · Run a complete request](k03.md)
