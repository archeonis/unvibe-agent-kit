# Parallel Unvibe implementation

This directory owns the successor implementation and its delivery plan. Keep candidate source, fixtures, isolated workspace manifests and packaging here as they are introduced. The root workspace continues to serve the released implementation until the final cutover. Retain the canonical product model in [spec/system.uv](../spec/system.uv) and refine the relevant part as each slice enters development. [Architecture roadmap](../docs/plans/unvibe-jatkokehitys.md)

## Work packages

| Package | Tasks | Delivered outcome |
| --- | --- | --- |
| [00 Harness](work-packages/00-harness/) | H01–H03 | Pinned current release, independently expected acceptance cases and isolated candidate build |
| [01 Kernel](work-packages/01-kernel/) | K01–K03 | Typed plugin API, pure planning, trusted Node loader and one public run contract |
| [02 Language](work-packages/02-language/) | L01–L04 | Linked source, canonical Lean semantics and all stdlib exports |
| [03 Verification](work-packages/03-verification/) | V01–V05 | Obligation derivation, faithful routes, .uv lemmas, evidence and replay |
| [04 Workflow](work-packages/04-workflow/) | W01–W03 | Traceable intent, changed-only runs, challenge and generation |
| [05 Conformance](work-packages/05-conformance/) | C01–C05 | SUT lifecycle and profiles, PBT/MBT, runtime and static observations, implementation correspondence and Stryker |
| [06 Public surfaces](work-packages/06-surfaces/) | U01–U03 | Installed CLI, LSP, MCP and current usage guidance |
| [07 Quality](work-packages/07-quality/) | Q01–Q03 | Full verification-path coverage, migration rehearsal and improved current-scope parity |
| [08 DES and cutover](work-packages/08-des/) | D01–D05 | Session-connected simulation, alternative design and calibration, optional specialized analysis, final cutover |

One file defines each implementation task. The [canonical task DAG](spec/delivery.uv) defines exact prerequisites. The table groups them by responsibility. Packages can overlap where their specific dependencies permit it.

```mermaid
flowchart LR
  H[00 Harness] --> K[01 Kernel]
  K --> L[02 Language]
  K --> V[03 Verification]
  L --> V
  V --> W[04 Workflow]
  V --> C[05 Conformance]
  W --> C
  W --> U[06 Public surfaces]
  C --> U
  V --> Q[07 Quality]
  C --> Q
  U --> Q
  Q -->|Q03 meets the complete current-scope gate| D[08 DES and final cutover]
```

[Q03](work-packages/07-quality/q03.md) covers the entire improved existing scope. This includes model-level sessions, ordering, clocks, timing claims and evidence checking without a DES dependency. DES work begins at [D01](work-packages/08-des/d01.md). [D05](work-packages/08-des/d05.md) gates replacement only after complete acceptance of the parallel implementation.

## Iteration contract

1. **Start from .uv.** Select one observable slice of the existing system contract and refine the applicable declaration at its owning abstraction level. Record confirmed outcomes and assumptions. Start with the narrow slice plus its affected invariants, imports and subjects.
2. **Derive checks against the real subject.** Use the newest verified release as an external harness. The planning baseline is Agents 0.13.0 with CLI 0.9.0, Language 0.12.0 and Kernel 0.1.0 at the pinned repository revision. H01 freezes published versions and integrity for candidate execution. Use independent known values, refusal or failure cases, and exact claim, scope and observation identities. Derive acceptance before implementing the behavior.
3. **Implement and verify.** Add only the refinement mapping and code the slice needs. Prefer existing components, keep new TypeScript functional, and keep tool-specific dependencies inside plugins. Run the linked checks and affected earlier slices. When the current harness lacks a route, preserve the .uv judgment and add the smallest independently reviewed bridge or record the obligation as open with a reproducer.
4. **Review and advance.** Retain commands, model/subject versions, observations, evidence classes, replay inputs, and any open assumptions by the task ID. Review the derived oracle before treating a pass as evidence. Advance a dependent task after its predecessor outputs and acceptance are available. An unresolved gap in the current slice blocks its corresponding gate.
5. **Replace only after final acceptance.** The current public packages remain the consumer baseline until D05 verifies one complete packed candidate. Compare it independently with the pinned release and exercise the switch and rollback in an isolated installation first. Coordinate actual replacement and publication separately.

The existing [definition of done](../docs/plans/08-verification-obligation-catalog.md#definition-of-done) is binding. Q01 inventories each semantic construction and each applicable obligation family against its derivation, full general route, applicable specialized routes, translation correspondence, negative case and replay. A well-formed model with an open proof retains its path. A missing general translation blocks completion. Q02 checks the handover against installed surfaces. Q03 must include every core task. D05 repeats those checks on the final candidate and includes the DES acceptance and rollback evidence.

## Validate this plan

Run these commands from the repository root with Node 26.15.0 or later and the pinned language packages built or installed.

```sh
node packages/cli/bin/unvibe.mjs validate --root . --entry spec/system.uv --entry next/spec/delivery.uv
node next/check-plan.mjs
node next/check-plan.mjs --mermaid
```

The check evaluates the .uv delivery assertions with the current language package. It also checks task-document links, dependency parity, catalog coverage, the complete core predecessor set for Q03, and the final cutover ancestry. Its negative fixtures cover cycles, missing prerequisites, early DES, missing general verification and cutover without DES acceptance. These checks validate the plan and its model. Successor implementation evidence is produced by the tasks.

The trusted test inventory needs a reviewed change before integrating the new top-level path into the merge pipeline. H03 owns onboarding `next/` and candidate test discovery. The current planning branch leaves the production test gate and publication configuration unchanged.
