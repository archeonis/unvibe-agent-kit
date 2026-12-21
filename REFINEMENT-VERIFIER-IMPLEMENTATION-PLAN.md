# Refinement bindings and verifier plugins — implementation plan

This plan builds on the accepted candidate 0.3 migration in [REFINEMENT-ACCEPTANCE.md](REFINEMENT-ACCEPTANCE.md). It changes how applications define, run, and track implementation obligations; it does not replace the canonical `.uv` evaluator or weaken the existing verification and evidence guarantees.

## Target workflow

```ts
// refinements/wallet.refinement.ts — proposed public API
export default defineRefinements({
  withdrawal: refinement(wallet.claim("Wallet.Withdraw"), withdrawExport, {
    verifiers: {
      examples: examples([[8n, 3n]]),
      properties: properties({ runs: 200, seed: 42 }),
    },
    require: ["examples", "properties"],
  }),
  layerBoundaries: refinement(wallet.claim("Wallet.LayerBoundaries"), ledgerSources, {
    verifiers: { architecture: archunit() },
    require: ["architecture"],
  }),
});
```

A binding selects one specification claim and one concrete subject. It creates exactly one obligation even when it has no verifier. Verifiers attach to that obligation; they do not create or redefine it. A TypeScript type with no runtime value is selected by source path and declaration/export identity. Executable bindings designate an export; direct function shorthand is allowed only if its tracked file/export provenance can be explicitly associated without guessing from a function name or stack.

The `.uv` claim is the source of the required behavior. An example supplies arguments, not expected values; a property verifier supplies generation bounds and replay parameters, not another oracle; a static verifier supplies a tool, not the architecture or lint rule. A hand-authored test or projection can contribute explicitly identified corroboration but is not automatically specification-derived evidence.

`unvibe verify` discovers trusted `refinements/**/*.refinement.ts` and `refinements/**/*.refinement.mts` files. Explicit `--bindings FILE` selections are also supported. A module exports named bindings as data; `refinement()` does not mutate a global registry. Plan construction and execution are separate kernel operations invoked by one command. `--list` builds the same plan without executing verifiers or writing state. Binding modules are trusted executable project code; the no-execution promise for `--list` applies to verifier hooks and implementation acquisition, not to imports or top-level module code.

An agent assessment is a verifier run, not a separate review or approval step. The kernel applies the binding's acceptance policy directly to the recorded evidence. There is no `review` or `approve` command, approval record, or review flag in the new workflow.

The catalog is derived in memory; no maintained or generated catalog file is required. The only persisted workflow state is `unvibe-verification.lock.json`. A stable obligation ID consists of the project-relative binding module, explicit binding key, and qualified claim ID. A verifier ID adds the local verifier key. The state stores the latest attempt, its evidence basis, and fingerprints for each obligation/verifier pair. The current plan determines which obligations exist. No entry means `not-run`; differing fingerprints mean `stale`. Removed bindings are not shown as current. Scoped and sampled results are never reported as universal proof.

## Dependency order

| Task | Deliverable | Requires |
|---|---|---|
| 01 | Canonical contracts and migration inventory | — |
| 02 | Binding API and in-memory plan | 01 |
| 03 | Verifier kernel and acceptance policy | 02 |
| 04 | State, evidence identity and drift handling | 03 |
| 05 | Example and native Node adapters | 03 |
| 06 | Property and model-based adapters | 05 |
| 07 | Static claim translation and ArchUnitTS adapter | 03 |
| 08 | Lint adapter | 07 |
| 09 | Qualitative assessment adapter | 03 |
| 10 | Pinned artifact verifier integration | 04, 05 |
| 11 | Unified CLI and clean-project workflow | 04, 06, 08, 09, 10 |
| 12 | Cutover and distribution audit | 11 |

Tasks 04, 05, 07 and 09 can proceed independently after Task 03. Acceptance gates run after their prerequisites. A rejected or unsupported required case cannot be removed to make a gate pass.

## Acceptance reviews and escalation

Each task has a separate acceptance review after its implementation and before any dependent task proceeds. Record the reviewed commit, each acceptance criterion, the runnable command and fixture, the actual outcome, and exactly what the test covers and does not cover. Distinguish specification semantics, implementation conformance, adapter behavior, and distribution evidence. A passing test is evidence only for its stated scope. Mark a task accepted only after every criterion has supporting evidence; otherwise record the gaps and keep dependent gates open.

Tasks 02–04 and 06–11 require an independent interim review before their final task acceptance because they change core contracts, evidence integrity, adapter semantics, or public integration. Apply the same rule to any other task whose complexity or risk warrants it. The reviewer must not have authored the work being reviewed. Review the whole case end to end: the governing claim, assumptions, fixture and oracle, real execution path, resulting evidence, and acceptance decision. Check positive, negative, and inconclusive paths where applicable. When reporting a defect, provide a concrete reproducible counterexample with setup, inputs, expected and actual outcomes, a reproduction command or minimal probe, and the criterion it violates. Distinguish reproduced defects from suspected or untested gaps. Record the review and disposition before proceeding. If a required independent review is unavailable, the gate stays open; self-review is not a substitute.

After all task gates pass, run a separate independent full audit of the integrated implementation and installed distribution. Check all task evidence, cross-task interactions, the dependency order, and the clean-project workflow against the complete acceptance contract. Integration findings can reopen previously accepted tasks. These development audits are not an application-level `review` command and do not add an approval record to verification state.

Track audit findings across rounds by the violated criterion and underlying defect, not by wording or fixture name. On the first finding, record and correct it with a regression. If a subsequent audit finds the same issue a second time, require an explicit change of approach before the next implementation attempt: record why the earlier approach failed, the replacement approach, and how the new evidence will distinguish them. If an audit finds that same issue a third time, pause the active goal and stop automatic implementation and re-audit attempts. Record the three findings, attempted approaches, and the decision or evidence needed to resume; continue only after the user resumes the goal. Without an active goal, stop and request direction instead.

## Tasks and acceptance criteria

### 01 — Fix the contract and inventory

- Record the public TS binding shape, supported `.uv` claim forms, verifier capability/evidence matrix, statuses, acceptance policy, state version and migration boundaries. Map each current public workflow entry point, discovery route and state writer to **retain as utility**, **delegate**, or **remove**; include JSDoc discovery, CLI commands and the existing lock.
- **Accept when:** the contract distinguishes specification-only judgments, implementation conformance, empirical corroboration and qualitative assessment. It defines exact supported static claim forms for a forbidden dependency and a detectable source construct, with allowed and forbidden fixtures for each. Every existing workflow entry point has exactly one disposition and each mandatory verifier type below has a positive and negative fixture in the inventory.

### 02 — Resolve explicit refinement bindings

- Implement `specification`, `refinement`, `defineRefinements`, subject references, discovery and pure plan construction. Resolve `.uv` through the canonical Language loader. Support runtime exports and static source/declaration references without inferring erased types from runtime values.
- **Accept when:** a fixture with two binding modules resolves to the same sorted plan regardless of discovery order. One binding with no verifiers produces one open obligation; adding two verifiers leaves its obligation ID unchanged. Duplicate flattened IDs, unknown claims or exports, paths escaping the root and malformed module exports fail before any verifier hook or acquisition. JSDoc alone creates no obligation in this plan.

### 03 — Implement the verifier kernel

- Define a tool-neutral interface for verifier capability, tracked inputs, and execution. Keep planning, evidence, and acceptance separate. Normalize outcomes to `passed`, `refuted`, `inconclusive`, `invalid`, or `execution-fault` and record evidence basis separately. Required verifiers are explicit in the binding and coverage/strength constraints are evaluated centrally.
- **Accept when:** a fixture plugin unknown to the kernel can declare and run all five outcomes without changes to kernel code. Unsupported claim/subject pairs never run and produce `inconclusive`; unexpected adapter exceptions become `execution-fault`. Missing required results cannot pass, an admissible counterexample is not overridden by a passing verifier, and empirical or qualitative evidence cannot satisfy a policy requiring exhaustive execution. An import-boundary test rejects direct **and transitive** kernel dependencies on concrete tools or adapters.

### 04 — Persist only current-plan state

- Use one versioned state file. Bind each attempt to linked model sources, subject, binding configuration, verifier identity/version, adapter/tool/config/support files and run inputs relevant to that verifier. Implement atomic writes and a read-only view over the current plan; never treat old locks as current evidence.
- **Accept when:** fixtures assert `not-run`, current and stale independently of execution verdict. Independent edits to the spec import, subject, verifier, settings or support file stale only affected entries. Mid-run drift aborts without changing existing bytes; a partial run preserves untouched entries; removed bindings do not appear in the current view; corrupt or unsupported state is rejected without overwriting it. Concurrent writers cannot silently lose updates (serialize or reject the conflicting write). No command generates a separate catalog.

### 05 — Run examples and existing native tests

- Reuse the canonical point oracle for example inputs. Expose a separate Node test adapter to attach already-written tests with explicit evidence provenance; neither mode requires JSDoc.
- **Accept when:** a sync and an async export match expectations derived from `.uv`; an incorrect implementation yields an exact counterexample; editing only the spec changes the expected answer without editing the examples. No admitted cases is `inconclusive`. For native tests, only the selected executed cases count; missing, skipped or duplicate cases cannot pass, and an assertion failure is distinguishable from a harness fault. Handwritten assertions never appear as deterministically derived evidence.

### 06 — Integrate property and model-based tests

- Adapt the existing runners behind the kernel contract. Reuse point encoding and semantic evaluation. Keep Fast-check, generators/shrinking and model drivers in adapters.
- **Accept when:** generated admitted inputs detect an incorrect point implementation and emit an input and replay seed/path that reproduce the failure. A stateful fixture drives a real implementation, checks a multi-step trace against the selected LTS and reproduces a shrunk counterexample with a fresh reset. Unsupported generation, no observable trace and missing driver observations do not pass. Successful generated runs report empirical evidence only and need no user-authored test file.

### 07 — Derive architecture checks from `.uv`

- Define a tool-neutral translation of the selected supported static claim into an executable check. Implement an ArchUnitTS adapter that selects files from the binding and rules from the claim. Retain the canonical Language loader and evaluator; do not parse `.uv` in the adapter.
- **Accept when:** the same binding and adapter reject a forbidden dependency and pass a permitted one. Editing only the `.uv` dependency relation changes the check result. The public adapter accepts no duplicate handwritten rule for this derived mode. Unsupported or partly translatable claims and incomplete file coverage cannot pass. Track the resolved source set and the adapter/tool version in evidence.

### 08 — Derive lint checks from `.uv`

- Implement the lint verifier over the same claim translation boundary; isolate Oxlint configuration, execution and diagnostics in the adapter. Derived mode uses adapter-owned configuration rather than requiring a project lint config.
- **Accept when:** the selected forbidden construct yields the expected rule/file diagnostic on a real supported Oxlint binary, a clean fixture passes, and editing only the `.uv` claim changes the derived check. An ignored expected file, malformed diagnostic, unsupported claim or tool failure never passes. Changing an unrelated repository lint configuration does not change the derived check. No Oxlint identity or config type is required by the kernel.

### 09 — Integrate LLM-as-Judge for qualitative claims

- Implement the tool-neutral `JudgeProvider` contract and ship programmable Pi as its first concrete provider. Keep Pi SDK imports and session management in the Pi provider adapter. The claim supplies the requirements; the judge adapter validates criterion outcomes and keeps execution policy separate from the rubric. Neither the kernel nor the generic judge adapter depends on Pi.
- Start a fresh, bounded Pi session per run. Supply a structured task prompt and only explicitly selected, fingerprinted source material. For larger inputs expose only a read interface over that same material. A workspace path is context, not an isolation boundary. Do not enable ambient extensions, shell, writes, or unrestricted workspace tools. External model use requires explicit provider configuration and permission to send the selected material. Record the actual configured provider/model identity, rubric, material, and adapter version without recording credentials.
- **Accept when:** deterministic SDK/session fixtures exercise the Pi provider's request, tool boundary, response, timeout and cleanup without credentials or network. A deterministic JudgeProvider fixture exercises accepted, rejected, insufficient, malformed and unavailable responses. Accepted/rejected responses require criterion-level reasons and references to supplied material. Invalid references, out-of-scope reads and provider failure do not pass. Editing the rubric, material or model/provider version makes prior evidence stale. Qualitative evidence cannot close an executable-only gate or override an executable counterexample. An accepted qualifying assessment is recorded by `verify` without a separate approval step.

### 10 — Preserve pinned acquisition and receipts

- Integrate `runtime.verify` as an adapter using the existing canonical registration, acquisition and coverage path. Keep trusted pinned builds, immutable scope/authority identity, actual worker observations, receipts, and input-drift behavior. Do not claim OS-level isolation.
- **Accept when:** unified state contains receipts from a real pinned sync/async artifact run, and sample, scoped-complete, refuted, incomplete, invalid and fault outcomes retain their existing meaning. Reuse the exact receipt oracle, coverage-omission and transient-drift cases from the accepted migration; changed pinned inputs abort without a state write. No second acquisition or coverage engine is introduced.

### 11 — Provide one CLI workflow

- Connect `unvibe verify`, `--list`, explicit binding-file selection, obligation filtering and JSON output to the same kernel. Preserve the existing `verify --entry … --request …` semantic-only invocation as a separate explicit mode on the same canonical evaluator; it does not claim implementation conformance.
- **Accept when:** a clean project needs only `.uv` sources, implementation sources, `*.refinement.ts` bindings and dependencies to list and run the derived example, property, model, architecture and lint gates; no JSDoc, test harness files, project lint config or catalog is required for those fixtures. Include representative qualitative and pinned-artifact bindings using explicit providers/builds. `--list` invokes no verifier, writes no state, and shows unrun obligations. Filtered runs update only selected verifier records and JSON distinguishes all outcomes, evidence bases and freshness states. Accepted gates exit 0; unmet, invalid, faulted or inconclusive required checks exit nonzero.

### 12 — Cut over and audit distribution

- Preserve `parse`, `validate`, and explicit semantic-only `verify --entry … --request …`. Replace `refinement list`, `obligations list` and `obligations status` with `verify --list`; replace `refinement verify` and `obligations evaluate` with `verify`. Remove `refinement register`, `obligations scaffold`, `obligations review`, JSDoc discovery, review-only state and duplicate state writers. Do not add a replacement approval command. Keep reusable low-level APIs where Task 01 calls for them; document migration and standalone test/lint utilities.
- **Accept when:** parser regeneration, build, strict bundle formation, full workspace tests, acceptance inventory, package inspection, offline clean consumer and `git diff --check` all pass without skipped required cases. The installed consumer runs the unified pipeline with real TypeScript exports and static/lint fixtures, imports adapter subpaths, and sees only one Language runtime. CLI tests confirm that retired commands are neither advertised nor executable, with migration directions in the documentation. Tests prove that JSDoc, legacy locks and old review records cannot implicitly create or close a current obligation, and dependency checks prove tool-specific imports are confined to adapters. Record each of the 12 gates with runnable evidence and local commit references. No push or publication is part of this plan.
