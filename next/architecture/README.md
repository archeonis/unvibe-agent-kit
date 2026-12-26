# Successor target architecture

The successor lives under `next/` through cutover. The pinned release runs the independent acceptance harness from [H01](../work-packages/00-harness/h01.md) and [H02](../work-packages/00-harness/h02.md). Each slice writes the relevant product rules in `next/spec/`. This document defines component ownership and dependencies. The [kernel model](kernel-model.md) defines the records they exchange.

## Packages and dependency direction

[Candidate packaging](../packaging.md) defines the isolated npm workspace and the distribution boundary. Only the CLI, plugin API and SUT API are publication targets.

```text
next/
  spec/                              .uv contracts built one slice at a time
  packages/
    language/                        private grammar, parser, linker, source ranges, stdlib
    plugin-api/                      shared kernel records, capabilities and host ports
    sut-api/                         SUT lifecycle and adapter contract
    kernel/                          private runtime bundled into the CLI
      src/
        verification/                pure derivation, routing and evidence rules
        node/plugin-loader/          Node discovery, validation and dynamic import
    cli/                             published CLI, LSP/MCP and staged built-in code
    agents/                          agent skills and profiles
  plugins/                           private workspaces staged only into the CLI
    plugin-lean/                     canonical evaluation and proof checking
    plugin-z3/                       eligible scalar and finite relational search
    plugin-tlc/                      eligible behavior and temporal checking
    plugin-alloy/                    compatibility path until replacement is verified
    plugin-typescript/               typed source and dependency observations
    plugin-fast-check/               generation, shrinking and trace sampling
    plugin-pi-judge/                 qualitative observations
    plugin-stryker/                  TypeScript mutant execution
    plugin-des/                      environment and event scheduling, after Q03
```

Source dependencies point from CLI/LSP/MCP to the kernel and from the kernel to `language`, `plugin-api` and the SUT contract where needed. Plugins depend on `plugin-api` for their Unvibe integration, use `sut-api` when exercising a SUT, and own their engine dependencies. The API can use the language's neutral linked representation through a type-only dependency. The kernel builds, forms obligations and plans requests with zero plugins installed. One public kernel API serves all three surfaces. The dynamic loader belongs to the kernel's Node boundary. CLI distribution supplies the trusted location of its bundled provider catalog to that loader. The built-in workspace packages are private, and installed CLI consumers receive their compiled providers in the CLI tarball.

| Boundary | Ownership and checks | Delivery |
| --- | --- | --- |
| Source and linked snapshot | The language package parses and links .uv and provides immutable symbol, binder and source identities. Lean supplies canonical formation and evaluation. Views and lowering preserve the linked identity. | [L01](../work-packages/02-language/l01.md), [L02](../work-packages/02-language/l02.md), [L04](../work-packages/02-language/l04.md) |
| Shared records and kernel state | `plugin-api` owns the shared verification records. The kernel owns the evolving run and evidence state using those records. Plugins receive immutable inputs and narrowly scoped host services. | [K01](../work-packages/01-kernel/k01.md), [K03](../work-packages/01-kernel/k03.md) |
| Routing and Node loading | Pure planning picks a capability for the exact obligation, scope and evidence class. Node discovers package metadata and imports only the selected, trusted and compatible implementation. A refusal keeps the obligation visible. | [K02](../work-packages/01-kernel/k02.md), [V01](../work-packages/03-verification/v01.md) |
| External verification | Lean checks the original judgment and its proof or evidence. Z3, TLC and the migration-period Alloy route run eligible searches through plugins. Evidence distinguishes complete checks, scoped results and open obligations. | [V02](../work-packages/03-verification/v02.md)–[V05](../work-packages/03-verification/v05.md) |
| SUT and artifact observation | `ObservationHost` supplies value operations. The SUT contract adds start, model-owned setup and restore, commands, observations and stop. A profile owns real or stubbed topology and transport. Sampling, static analysis, qualitative observation and mutations return evidence for the selected subject. | [C01](../work-packages/05-conformance/c01.md)–[C05](../work-packages/05-conformance/c05.md) |
| Public surfaces and evidence store | CLI, LSP and MCP share model identities, obligation queries and verification routes. Protocol adapters project public results without engine identities. Stored evidence retains tool and translator provenance for recheck. | [W01](../work-packages/04-workflow/w01.md), [U01](../work-packages/06-surfaces/u01.md)–[U03](../work-packages/06-surfaces/u03.md), [Q02](../work-packages/07-quality/q02.md) |
| Simulation | .uv models environment state machines and session protocols. DES schedules admitted events, uses a virtual clock and records choices. Work starts after the improved current-scope gate. | [Q03](../work-packages/07-quality/q03.md), [D01](../work-packages/08-des/d01.md)–[D05](../work-packages/08-des/d05.md) |

Use existing components when they meet the required semantics. Use readonly TypeScript records, tagged unions and functions for new modules. Test dependency closure and structural source rules against the packed candidate. The [quality and cutover gates](../README.md#work-packages) cover public compatibility, current-scope parity and rollback.
