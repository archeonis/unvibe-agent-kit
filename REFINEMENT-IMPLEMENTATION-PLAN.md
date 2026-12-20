# Refinement migration and implementation plan

Status: implemented and verified; see the [acceptance record](REFINEMENT-ACCEPTANCE.md). The plan was based on repository commit `b4865f2` and the candidate 0.3 refinement bundle. This is a task plan, not a normative language specification or a claim that the tasks have been implemented. Use the candidate's `semantics.md`, grammar, library sources, `typescript-api.md`, and `api/index.d.ts` as inputs. The [previous validation plan](packages/language/SEMANTIC-VALIDATION-PLAN.md) and [status report](packages/language/SEMANTIC-VALIDATION-STATUS.md) are the baseline, not evidence for the new revision.

## Decisions and boundaries

- Retain `.uv`, `Unvibe.g4`, a single canonical linked TypeScript AST/evaluator, and unversioned package/import paths. One entry follows its explicit import closure; tools may aggregate independently selected entries. Adopt the new semantics without a second parser or a legacy runtime mode. Semantic revision and evidence schema IDs are data, not import-path suffixes.
- Required package boundary: keep `@archeonis/unvibe-language`; rename `@archeonis/unvibe-check` to `@archeonis/unvibe-verification` at the public API cutover. The CLI remains a client of both. Keep artifact execution and trust policy out of Language; no source-level code imports, executable callbacks, or dedicated refinement declaration. Do not copy the candidate's generic `ExpressionNode` if the canonical AST can expose the same information.
- A typed host declaration connects implementation files/exports to a spec, but observations come from a pinned executable build; attaching a declaration, passing a sample, reviewing a binding, and establishing a complete claim are different acts. Versioned point and evidence encodings must not be conflated with static TypeScript types.
- Proposed first execution target: local Node.js function exports from a pinned build, including async functions. The package should not silently execute arbitrary module locators from specification input. Policies, artifact resolution, trust roots, and proof/assessment backends are provisioned by the caller. Decide before artifact implementation whether adapters and loaded code are assumed trusted, or require actual OS-level isolation for untrusted code; a Node worker is not such a security boundary.
- Do not promise arbitrary predicate inference, unrestricted extensional equality, automatic complete coverage of a live implementation, or live liveness from finite samples. The plan includes decidable fragments, explicit annotations, independent evidence, and typed incomplete outcomes at those boundaries. Decide which project-specific protocol/architecture/quality claims must receive executable coverage and which external proof/assessment backends, if any, must ship. Those decisions gate the corresponding acceptance evidence, not the grammar migration.

## Dependency graph

```text
01 -> 02 -> 03 -> 04 -> 05 -> 06
            03 -> 07 -> 08 -> 09
            03 -> 10
                 08 + 09 + 10 -> 11
                 04 + 06 + 09 -> 12
                 11 + 12 -> 13 -> 14 -> 15 -> 16
```

A dependency means the upstream acceptance criteria must be met before the downstream task relies on them. Use cohesive, verified local commits. Within a task, derive failing acceptance checks before changing behavior; use fast-check with independent oracles where inputs or model structure vary. Do not remove historical baselines to make the new gates pass.

## Tasks

The **Accept** and **Gate** paragraphs are conjunctive: a task is done only when all of their checks have passed and the closure table cites the runnable command, named fixture or recorded decision and its result. A failure, skip, missing run, or unresolved required decision keeps the task open.

### 01 — Freeze the migration inventory · no dependencies

Inventory grammar and AST changes, public exports, annotated `.uv` sources, renamed/removed library symbols and exact record labels, runtime annotation uses, CLI, skills, pack fixtures, and evidence formats. Record the candidate source snapshot and classify normative requirements separately from API sketches and historical review checks. Add the remaining overload/partiality and bundled-selection coverage gaps to the inventory.

**Accept:** Each delta and currently open item maps to a task and an executable check or explicit out-of-scope reason. Preserve the old 346-declaration baseline as historical; set an independent expected inventory for the new distribution (candidate: 15 source files, 240 declarations, 10 stdlib modules, before any deliberate additions). Keep project-specific modules separate from the distribution.

**Gate:** Commit a checklist keyed by delta, with a unique owning task and test ID or documented exclusion for every row. Commit an expected manifest listing exact source paths, public symbols and declaration counts. Record the isolation mode and required/deferred claim and backend lists before the affected tasks start; an undecided required item is not an exclusion.

### 02 — Split result annotations and migrate source syntax · needs 01

Add `: T` and `: point T` to the canonical grammar and AST (`result.kind`, `result.domain`, annotation span). Regenerate ANTLR output. Reserve `point` in the required contexts and migrate every existing constructive annotation in repository-owned sources and fixtures before using the grammar. Document the external migration; do not reinterpret old bytes as if their guarantees were unchanged.

**Accept:** AST tests distinguish the two annotations and no annotation, preserve spans, and show binder `x:T` is unchanged. Generated parser checks pass. No `.uv8` reader, parallel grammar, or versioned public path is introduced. Every former constructive fixture is explicitly marked `point` or has a documented semantic reason to become inclusion.

**Gate:** Run parser regeneration check and AST fixtures for no annotation, inclusion, point, and unchanged parameter binder; assert the discriminant and exact source slice in each positive case. The migration inventory must account for every previous annotation, and an attempt to load `.uv8` must fail.

### 03 — Implement annotation judgments and prerequisite tracking · needs 02

Separate formation, computed descriptor, actual membership, scoped inclusion, and constructive point verification. Check a singleton body's actual membership even outside the carrier; compare general domain extensions only on a complete common carrier or through a sound accepted proof. Do not cast, clip, or guard results by their annotations. Identify annotation-dependent call-site assumptions with the concrete valuation; rework recursive calls that currently evaluate annotations as execution guards. Derive separate obligation kinds and track unproved premises transitively, including those used in recursive groups.

**Accept:** `IntCopy:Int = Int` forms; `IntCopy:point Int = Int` does not. A wrongly annotated exact point outside the carrier refutes; empty domains can satisfy inclusion without establishing inhabitation; undefined membership, missing coverage, and budget exhaustion are not success. Dependent annotations use the actual arguments. A selected claim cannot verify by relying on a circular, stale, refuted, or unaccepted premise. No point oracle or property scaffold accepts an inclusion annotation merely because it exists.

**Gate:** Assert exact formation/judgment outcomes for domain inclusion, out-of-carrier singleton refutation, vacuous inclusion versus non-inhabitation, missing scope, undefined membership and exhaustion. Test each rejected premise category and a valid tracked premise. Assert that an inclusion-only declaration is rejected by both the point oracle and scaffold.

### 04 — Adopt the candidate library and examples · needs 03

Import the ten retained modules into canonical `.uv` paths. Add `ActualIncluded`, `Witnesses`, `CoversActual`; delegate shared checks while preserving specialized operation and behavior obligations. Apply Role and Composition symbol/field renames without compatibility aliases. Move genuinely needed Source/Architecture/Quality models to project-owned modules; otherwise remove them and their dependent component/quality examples from distribution. Qualify candidate references caught by local/wildcard ambiguities; do not weaken the linker. Update exported inventories, selections, and references.

**Accept:** The expected bundle loads, links, and forms with the real generated parser. Removed paths and old public names are absent from packed output. Independently generated finite witnesses cover orientation, exact endpoints, actual points outside scope, input preservation, totality, omission of concrete outcomes, and nondeterminism. Fixtures distinguish witness coverage from all-pair admission and participant assignment from refinement. The fictional withdrawal fixture is not live artifact evidence.

**Gate:** Compare paths, counts and exported names against task 01’s manifest; a strict formation audit must report zero diagnostics. Assert positive and negative operation/behavior fixtures, including an independently enumerated nondeterministic case. Assert that packed files and public exports omit excluded modules and obsolete aliases.

### 05 — Complete contextual shape and rank constraints · needs 04

Collect and solve bidirectional shape/rank constraints for branches, literals, typed arguments, contextual tags, admitted fields, dependent maps/projections and empty accumulators. Preserve proven exact labels and alternatives; keep runtime admission distinct from static guarantees. Produce an actionable diagnostic when an annotation or refinement is needed. Bound the solver and keep it independent of the verification carrier.

**Accept:** Generated fixtures exercise information flowing back from expected shapes and earlier dependent arguments; missing guarantees, ambiguous labels, incompatible sorts and wrong ranks fail without exploiting runtime values. Closed labels may be evaluated with bounded pure semantics, not from caller input or a carrier. Annotated help resolves intended ambiguous cases without inferring arbitrary predicate consequences.

**Gate:** For each named constraint family, run at least one inferred success and one rejected incompatible or ambiguous case. Re-run closed-label and caller/scope-dependent rejection fixtures under two different carriers and assert unchanged formation. Add a case where an explicit annotation makes the rejected ambiguous program form, without changing its semantics.

### 06 — Extend structural termination and finish identity regressions · needs 05

Use size-change analysis across recursive call groups: track safe equality/descent for eligible argument positions, compose edges through permutations, and check recursive cycles for a well-founded decrease. Keep guard checks for recursive descriptors and bounded result-shape inference; restrict varying quote specialization when generic formation cannot prove the required shapes. Audit canonical rooted graph normalization, recursive closure captures, aliases, recursive union/intersection and budget failure; separate structural identity from extensional equivalence.

**Accept:** An independently generated suite covers accepted argument permutations and multi-position call groups, rejected nondecreasing groups, deep valid inputs stopped by a budget, and specialization changes that cannot be used as casts. Equivalent finite presentations (including redundant states, reordering and textual relocation) compare identically; changed labels/captures/transitive definitions do not. Unsupported or exhausted normalization cannot authorize evidence reuse. Advance identity/evaluator schema IDs when their meanings change.

**Gate:** Compare generated small call graphs to an independent size-change oracle; assert a terminating permutation case and a nondecreasing counterexample. Compare generated recursive graph pairs against independently specified equivalent and inequivalent outcomes. Force evaluation and normalization budgets to run out and assert non-conclusive diagnostics, not false or verified.

### 07 — Implement immutable model loading and descriptor handles · needs 03

Expose canonical resolved models including source texts, stable source/declaration/binder identities, annotation kind, spans, explicit exports, dependent obligations and a revision-bound digest. Add explicit path/module resolver support via the same frontend. Wrap current filesystem loading rather than adding a second parser. Resolve descriptor references by model digest, qualified name and canonical arguments, and support evaluating references without implicitly sampling a member.

**Accept:** A custom in-memory resolver and project-root resolver agree on equivalent snapshots. Missing/ambiguous/out-of-closure sources fail closed without implicit fallback. Mutation cannot change an already loaded model. Formation failure blocks loading; an outstanding proof does not. References cannot silently cross to a later revision or different model.

**Gate:** For matching canonical source identities assert equal model digests and resolved references across both resolvers. Assert distinct digests after a relevant edit, rejection of a crossed digest, and unchanged observations after attempted mutation. Resolver spies must show no implicit reads. Assert `invalid` on a formation error and `loaded` with outstanding obligations on a formed but unproved model.

### 08 — Define versioned point transport and scope/valuation identity · needs 07

Reuse the runtime point algebra behind a validated TS wire codec: exact bigint, decoded field/key identity, canonical ordering, quote references, and resource limits. Specify supported quote portability, including captured descriptors; reject unsupported encodings instead of treating them as empty or substituting a name. Define complete scope and quote-catalog identity, provenance, admission and membership; preserve explicit empty versus missing scope.

**Accept:** Round-trip and adversarial fast-check cases include UTF-16, unsafe JSON numbers, duplicate canonical labels/map keys, list order, nested collections, quote model/rank mismatches and invalid variants. Reordering an unordered collection does not change canonical identity; changed valuation/carrier/provenance does. Actual points outside the scope remain observable.

**Gate:** Run codec property tests for round-trip and canonical bytes; reject each listed malformed representation. For scope, assert stable identity under permutation, distinct identity under changing values/provenance, and distinct judgments for explicit empty versus missing scope. A point outside the carrier must still pass actual membership when it belongs to its descriptor.

### 09 — Register refinement and validate claim roles · needs 08

Implement the staged `createUnvibe` interface and `refinement` registration. Bind model or artifact endpoints to one ordinary DSL truth family with typed arguments and explicit evidence slots. Define audited operand mappings for library families, including nested witness endpoints; require trusted explicit role mappings for extensions. Distinguish quote, descriptor-quote, literal point, model-point and evidence-point arguments. Registration produces immutable data and identity, never proof or execution.

**Accept:** Refuse wrong arities/models/ranks, duplicate/missing/wrong-origin slots, swapped H/G orientation, unrelated `Unit` helpers and a valid-looking witness containing different endpoints. Parameter/evidence-dependent checks not possible at registration remain explicit obligations, checked on instantiation. A bound file/export can be listed before any run; registration never loads executable code.

**Gate:** Run one positive model-to-model and one artifact registration before execution. Assert a registration diagnostic for each static rejection case, and an unfulfilled explicit obligation for each deferred case. Use an acquisition spy and require zero calls during registration; a rejected deferred check must not reach a verified verdict.

### 10 — Acquire real Node.js implementation observations · needs 03

Define the registry and manifest boundary for source-to-build identity, artifact revision/content, export, trusted adapter and reproduction. Pin the executed snapshot and relevant build dependencies, not just the editable `.ts` path. Design the host execution/lifecycle with budget, timeout, reset and the selected isolation threat model. The adapter receives concrete inputs and artifact identity, never the expected result or abstract comparator. Return receipts for raw outcomes and capture failed attempts separately.

**Accept:** A real synchronous and async export is executed from the pinned build; source, built artifact, export and adapter mismatches are rejected. Deliberately wrong results and target exceptions remain observable rather than being repaired or filtered. Timeouts and infrastructure failures are distinguished from target exceptions. Reject the unsupported trust/isolation mode explicitly rather than calling a worker a sandbox.

**Gate:** Run sync and async fixture exports from a built snapshot and compare acquired receipts and observations with independently known values. Change source/build/export/adapter identity one at a time and assert rejection. Test wrong return, target throw, timeout and harness failure separately; none may be silently dropped. Assert the configured isolation mode or reject an unsupported mode before execution.

### 11 — Verify refinement end to end under trusted policy · needs 08, 09, 10

Connect acquisition, observation admission, correspondence, deterministic witness assembly, claim evaluation and coverage. Implement model-only and empirical sample plans first; then complete finite inputs **and** outcomes (or complete artifact extraction), with independently authorized completeness evidence. Keep proof and qualitative assessment separate provider contracts; implement configured providers only when their acceptance criteria are defined, otherwise return incomplete. Capture observed attempts, missing inputs/outcomes, assumptions and receipt identities.

**Accept:** End-to-end withdrawal tests cover correct nonempty sample → `not-falsified`, wrong actual result → `refuted`, empty/missing evidence → `incomplete`, drift → `invalid`, infrastructure failure → `execution-fault`. Conclusive refutation can survive unrelated missing observations when its own premises are justified. Sample cannot yield `verified`; inferred exhaustiveness from self-reported adapter coverage, omitted exceptions and nondeterministic outcome omissions are rejected. Valid complete evidence yields only the strength it justifies. Operation/behavior fixtures cannot use traces as complete LTS evidence.

**Gate:** Execute every listed withdrawal verdict path and a complete finite positive case with independently checked coverage. Remove one required input, outcome, receipt or premise at a time and assert that verification no longer succeeds. Test a valid refutation with unrelated missing data, and assert that unsupported proof/assessment providers return incomplete rather than verified.

### 12 — Add explicit extensional equivalence and finish the coverage matrix · needs 04, 06, 09

Keep DSL `=` structural. Provide an explicit, selectable two-direction inclusion claim with a stated complete scope or supported proof, preserving dependent argument admission. Distinguish domain equivalence on a carrier from actual inclusion of singleton bodies and from comparing observed sets. Extend the acceptance inventory from intrinsic names to overloads, wrong arities/sorts, partiality and required absence/fault boundaries. Classify each bundled declaration as formation-only or one or more required executable selections with stated assumptions.

**Accept:** Separate independently generated tests distinguish subset from equivalence and return a concrete distinguishing witness on finite refutations. Different structures with the same scoped extension can be equivalent without comparing equal. Missing proof or scope does not refute. Each normative overload and boundary maps to a check, and required named selections—not every unselected valuation—are gated. Model liveness uses explicit finite graph claims; live liveness is not inferred from traces or bounded observations.

**Gate:** Test both directions of inclusion, verify that each counterexample is admitted on exactly one side, and assert incomplete when required scope or proof is missing. Compare required overload/boundary IDs and named executable selections against the runnable CI inventory; missing, skipped or duplicate required IDs fail the gate.

### 13 — Bind evidence, review and drift to the actual refinement · needs 11, 12

Extend the reviewed semantic workflow: pin model/claim and its prerequisites, endpoints, artifact/build closure, adapter and verifier identities, plan, args, scope, coverage, assumptions, policy and observed evidence/receipts. Keep model validity, empirical artifact evidence and proof/assessment distinct. Reuse typed evidence in existing obligation reports while keeping `not-falsified` separate from formal verification. Snapshot before and after runs and reject mid-run drift. Version lock/evidence schemas and document how to obtain new reviews.

**Accept:** Mutation of each tracked input independently invalidates affected review/evaluation, not unrelated claims. A stale, skipped, empty or failed run does not close an obligation. No compatibility interpretation of old evidence. Correct evidence can be reproduced and traced to its observation and policy; a configuration change cannot promote a sample to proof.

**Gate:** Start from a reviewed result and mutate each tracked dependency separately; assert drift on the affected binding and no drift on an independent binding. Assert that a mid-run change prevents writing a current record and that old schema records cannot close obligations. Assert separate reporting for empirical, scoped, unbounded and qualitative evidence where configured.

### 14 — Cut over public packages and CLI · needs 13

Rename `packages/check` to `packages/verification` and `@archeonis/unvibe-check` to `@archeonis/unvibe-verification` atomically to manifests, imports/exports, workspaces/lockfile, README, skills, scaffolds, examples, source references, CI, packaging and consumer fixtures. Preserve useful point/property/model helpers as clients of the canonical lower layers; remove superseded parallel artifact-binding paths. Provide a host registry/config entry point and CLI list/register/verify workflow; keep verification opt-in and separate from parse and formation. Publish nothing as part of this plan.

**Accept:** A clean consumer type-checks and runs the new API against a real compiled TS export and obtains matching CLI/library identities and outcomes. Negative install fixtures catch old package references and duplicate runtime copies; compatibility shims are absent. Existing testing capabilities still work with explicit `point` contracts, and the CLI can show an unverified artifact binding without executing it.

**Gate:** Clean-install the tarballs, type-check a consumer using `@archeonis/unvibe-verification` and its retained subpaths, then exercise the same refinement through the CLI and library. Assert that `@archeonis/unvibe-check` cannot resolve, no old workspace/package entry or shim is shipped, and one canonical Language runtime resolves. Scan active source, package metadata, generated output, examples, skills and CI for the old name/path; allow only listed historical or migration references. `@archeonis/unvibe-language` must still resolve unchanged by name.

### 15 — Final verification and distribution audit · needs 14

Run ANTLR regeneration, workspace build/test, strict new bundle formation audit, registry and overload matrix, package inspection and clean offline install/runtime tests. Run selected behavioral/reference regressions and reviewed evidence lifecycle tests on installed packages where applicable. Audit old module/field names and the canonical single interpretation path. Record tested revision and explicit residual limits.

**Accept:** All required checks pass with no skips or unexplained unsupported outcomes. Every normative minimum case, required overload boundary and selected bundled claim has its expected result. The demo proves actual acquisition and distinguishes sample from complete finite evidence. Worktree clean, cohesive local commits, no publish/push. Any missing required evidence is an open task, not a release note calling the plan complete.

**Gate:** Record successful exit status for parser regeneration check, build, strict bundle audit, full `npm test`, `npm run pack:check`, clean-consumer `npm run test:pack`, and `git diff --check`. Compare CI results to the required inventory and assert zero skips or missing cases. Record the tested commit and a clean final worktree.

### 16 — Confirm acceptance and supersede the old status report · needs 15

Produce a closure table mapping every task to its commits, tests and scope. Update the old validation status with the new alpha/candidate evidence and cross-link the migration and API docs. List limitations that are intentional contracts, separately from any remaining defects or genuinely deferred backends.

**Accept:** A reviewer can reproduce the checks and tell what was shown by formation, selected evaluation, independent acquisition and coverage. Do not describe acceptance by a specific user, independent review, a general proof, or a release as having happened without evidence.

**Gate:** Publish a repository-local closure table with 16 rows, each linking the implementation commit and the passing gate evidence. Mark any unmet required gate open. Cross-link the old status report to the new table and record excluded or deferred work separately from passed cases.
