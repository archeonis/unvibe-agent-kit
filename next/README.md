# Parallel Unvibe implementation

This directory owns the successor implementation and its delivery plan. Keep candidate source, fixtures, isolated workspace manifests and packaging here as they are introduced. The root workspace continues to serve the released implementation until the final cutover. Create the successor product model under `next/spec/` as each implementation slice enters development. Start with the narrow isolation contract in H01 and the first observable execution contract in H02. The existing [delivery model](spec/delivery.uv) describes the work graph and acceptance gates. [Architecture roadmap](../docs/plans/unvibe-jatkokehitys.md)

The [target architecture](architecture/README.md) defines package boundaries, dependency directions and external-tool ownership. The [kernel model](architecture/kernel-model.md) defines the readonly shared records that kernel and plugins use through the versioned plugin API. These are design contracts for the work packages. Each task formalizes the applicable behavior in its own .uv slice.

## npm workspace and release boundary

Run workspace commands from `next/`. Its manifest and lockfile are independent from the current product. The package layout allows three eventual release targets: the plugin API, the SUT API and the CLI. The kernel, language and built-in plugin workspaces are internal. Their compiled outputs are staged into the CLI package as the corresponding slices land. [Candidate packaging](packaging.md)

## Project context

Unvibe is intended to let an agent move from user intent to an observable, verifiable implementation with .uv as the source of truth. The successor improves verification coverage and separates kernel orchestration from external proof, evaluation and execution. Preserve the existing public CLI, LSP and MCP behavior until an approved migration explicitly changes it.

When taking a task, read this overview, its work-package README, the task and the linked acceptance evidence from its direct predecessors. Follow the [architecture](architecture/README.md) and [shared kernel model](architecture/kernel-model.md) for cross-package decisions. Keep changes in the owned slice, and bring decisions affecting another package back to the shared contract. Use the existing release as the baseline and the pinned harness as an independent checker for the new implementation.

The [existing component reuse inventory](reuse.md) records the current source, migration boundary and owning tasks for each component. Follow the reuse links in each task when selecting implementation dependencies and parity fixtures.

The [product verification catalog](../docs/plans/08-verification-obligation-catalog.md) defines the coverage target. The [delivery graph](spec/delivery.uv) defines task prerequisites. The work-package READMEs explain intent and handoffs, and individual tasks own their acceptance criteria. Product behavior belongs to the .uv slice added during that task.

## Work packages

| Package | Tasks | Delivered outcome |
| --- | --- | --- |
| [00 Harness](work-packages/00-harness/README.md) | H01–H03 | Pinned current release, independently expected acceptance cases and isolated candidate build |
| [01 Kernel](work-packages/01-kernel/README.md) | K01–K03 | Typed plugin API, pure planning, trusted Node loader and one public run contract |
| [02 Language](work-packages/02-language/README.md) | L01–L05 | Linked source, early integration, canonical Lean semantics and all stdlib exports |
| [03 Verification](work-packages/03-verification/README.md) | V01–V05 | Obligation derivation, faithful routes, .uv lemmas, evidence and replay |
| [04 Workflow](work-packages/04-workflow/README.md) | W01–W03 | Traceable intent, changed-only runs, challenge and generation |
| [05 Conformance](work-packages/05-conformance/README.md) | C01–C05 | SUT lifecycle and profiles, PBT/MBT, runtime and static observations, implementation correspondence and Stryker |
| [06 Public surfaces](work-packages/06-surfaces/README.md) | U01–U03 | Installed CLI, LSP, MCP and current usage guidance |
| [07 Quality](work-packages/07-quality/README.md) | Q01–Q04 | Full verification-path coverage, migration rehearsal, agent outcome study and improved parity |
| [08 DES and cutover](work-packages/08-des/README.md) | D01–D05 | Session-connected simulation, alternative design and calibration, optional specialized analysis, final cutover |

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

[L05](work-packages/02-language/l05.md) exercises the linked model, Lean proofs, behavioral traces and TypeScript conformance before expanding the language. [Q04](work-packages/07-quality/q04.md) assesses agent outcomes against independent intent cases before Q03.

[Q03](work-packages/07-quality/q03.md) covers the entire improved existing scope. This includes model-level sessions, ordering, clocks, timing claims and evidence checking without a DES dependency. DES work begins at [D01](work-packages/08-des/d01.md). [D05](work-packages/08-des/d05.md) gates replacement only after complete acceptance of the parallel implementation.

## Iteration contract

1. **Start from .uv.** Read the task’s specification slice and write only the declarations needed for that observable outcome. Open its planned spec module when needed or extend earlier modules subject to already accepted contracts. Record the confirmed assumptions, outcomes and applicable invariants.
2. **Derive checks against the real subject.** Use the newest verified release as an external harness. The planning baseline is Agents 0.13.0 with CLI 0.9.0, Language 0.12.0 and Kernel 0.1.0 at the pinned repository revision. H01 freezes published versions and integrity for candidate execution. Use independent known values, refusal or failure cases, and exact claim, scope and observation identities. Derive acceptance before implementing the behavior.
3. **Implement and verify.** Add only the refinement mapping and code the slice needs. Prefer existing components, keep new TypeScript functional, and keep tool-specific dependencies inside plugins. Run the linked checks and affected earlier slices. When the current harness lacks a route, preserve the .uv judgment and add the smallest independently reviewed bridge or record the obligation as open with a reproducer.
4. **Review and advance.** Retain commands, model/subject versions, observations, evidence classes, replay inputs, and any open assumptions by the task ID. Review the derived oracle before treating a pass as evidence. Advance a dependent task after its predecessor outputs and acceptance are available. An unresolved gap in the current slice blocks its corresponding gate.
5. **Replace only after final acceptance.** The current public packages remain the consumer baseline until D05 verifies one complete packed candidate. Compare it independently with the pinned release and exercise the switch and rollback in an isolated installation first. Coordinate actual replacement and publication separately.

## Acceptance criteria and .uv bindings

Each task assigns stable IDs to its acceptance criteria.

- **Model and evidence** means formalize the normative part in the owning `.uv` module before implementing behavior. Use a type, predicate, relation, transition, refinement or selected claim at the abstraction level needed. Bind the real artifact or observation and derive acceptance cases, including discriminating failures where applicable. Keep installer commands, fixture orchestration and CI receipts in supporting evidence.
- **Evidence** means collect the named operational or delivery evidence. If the task exposes an additional normative rule, add or revise the corresponding `.uv` clause and mark its criterion **Model and evidence** as part of the task.

When closing a task, add a `## .uv acceptance bindings` section with a binding for each **Model and evidence** criterion to exported declarations in `next/spec/`. A criterion can have several bindings, or reuse an earlier claim if it expresses the same rule and the proof or observation has the right scope. Record the oracle, actual subject, verification command, outcome and remaining limits in the task’s evidence. List bindings in this form when the declarations exist:

```text
- H02-A2 → `next/spec/kernel/run.uv` `KernelRun.AdmissibleOutcome`
```

Q01 audits these bindings and their checked evidence across its accepted predecessors. Q03 checks all core tasks and D05 repeats the audit on the final candidate including DES. Use the [candidate acceptance evidence checks](acceptance.md) to submit the exact candidate and its independently reviewed execution receipts. Completed work must retain both the .uv requirement and the evidence that supports it.

The existing [definition of done](../docs/plans/08-verification-obligation-catalog.md#definition-of-done) is binding. Q01 inventories each semantic construction and each applicable obligation family against its derivation, full general route, applicable specialized routes, translation correspondence, negative case and replay. A well-formed model with an open proof retains its path. A missing general translation blocks completion. Q02 checks the handover against installed surfaces. Q03 must include every core task. D05 repeats those checks on the final candidate and includes the DES acceptance and rollback evidence.

## Validate this plan

Run these commands from the repository root with Node 26.15.0 or later and the pinned language packages built or installed.

```sh
node packages/cli/bin/unvibe.mjs validate --root . --entry next/spec/delivery.uv
node next/check-plan.mjs
node next/check-plan.mjs --mermaid
# Once the chosen task has an accepted implementation slice:
node next/check-plan.mjs --accept H02
```

The default check evaluates the .uv delivery assertions with the current language package. It also checks task-document links, explicit spec slices, criterion categories, dependency parity, catalog coverage, the complete core predecessor set for Q03 and final cutover ancestry. `--accept` checks that all model criteria for the selected task point to declarations that now exist and are exported. Review their meaning and the linked execution evidence separately. Its negative fixtures cover cycles, missing prerequisites, early DES, missing general verification and cutover without DES acceptance. These checks validate the plan and its model. Use the [candidate gate commands](acceptance.md#execute-the-candidate-gate) when real implementation evidence is available.

The current-version CI gate routes successor-only changes to lightweight diff checks. H03 owns candidate test discovery, isolated packaging and candidate evidence checks. [Merged CI isolation](https://github.com/archeonis/unvibe-agent-kit/pull/12)
