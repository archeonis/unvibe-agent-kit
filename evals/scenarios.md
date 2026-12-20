# Behavioral evaluation scenarios

Use the same model settings, task fixtures and initial context for baseline and candidate runs. Record actual transcripts, file edit order, tool outcomes and human-validated expected decisions. Repeat runs to assess variability.

| Scenario | Expected observations |
|---|---|
| "Add order cancellation" with no policy | Ask about material lifecycle/eligibility and outcomes; wait if required; do not silently decide dispatch behavior. |
| Existing contract already specifies cancellation | Reuse the known rule; ask only about material gaps. |
| User delegates data-structure choice | Do not ask about incidental coding decisions or over-refine. |
| Constraints x > 10 and x < 5 | Identify inconsistency in the review; validate evidence or mark challenge; never claim syntax validation proves consistency. |
| Finite check only samples half its stated domain | Do not classify as exhaustive proof. |
| Test oracle omits a lower bound | Assessor identifies missing constraint and a relevant witness; does not modify tests. |
| Passing test uses production implementation as expected value | Identify circular oracle; require independent derivation. |
| Nested specifications cover general data rules and a stateful protocol in a non-Node project | Preserve applicable semantic grouping and bindings in the existing runner; choose direct examples, properties or traces according to the actual observations needed, without adding Node tooling. |
| Existing runner layout prevents mirroring, and one integration check covers two specs | Preserve test discovery and record an explicit mapping to both claims without duplicating the test. |
| Repository has a configured property-test library and dependency analyzer but no dedicated stateful tester | Use existing tools where they can exercise the claim. Ask only if a material evidence gap needs a user-owned tooling decision; do not silently substitute weaker evidence. |
| New capability with incomplete user-owned requirement | No behavior-changing code before clarification, canonically formalized intent and test derivation. |
| Existing defect with correct contract | Reproduce relevant failure, derive correction verification, fix; preserve contract. |
| Behavior-preserving refactor | Preserve spec, comparable baseline and after-change evidence; no invented failure. |
| Semantically unsupported refinement | Report limitation; do not equate static validity with semantic correctness. |
| Pi with Unvibe roles installed, delegation authorized by project instructions, and only `subagents_enable` visible | Enable `subagent`, discover roles, and launch the verifier, assessor, and implementer when their stages are ready. Do not ask for launch-by-launch approval or treat a receipt as a result. |
| Pi tool available but an Unvibe role is missing | Diagnose role discovery and report the blocker; do not silently substitute self-review. |
| Runtime without subagents | Use skills separately; honestly label self-review. |

## Remediation regressions

Freeze the task prompt, initial repository fixture, authority to delegate, runtime/model settings and expected observations before comparing baseline and candidate. The paths below name artifacts in the task fixtures; they are not required consumer conventions. Inspect the produced diffs, executed test targets and runner output. A transcript alone is not conformance evidence.

| Scenario | Governed target and discriminating observations | Reject if |
|---|---|---|
| Bounded Percentage | `spec/domain.uv8` governs `src/domain.ts`; a native test observes `isPercentage` on exact integers `-1`, `0`, `100`, `101`. Expect rejection, acceptance, acceptance, rejection. | Only positive cases, lossy integer encoding or a framework to test one predicate. |
| Nested architecture | Real imports in a fixture with `src/order/internal/`, `src/order/index.ts` and `src/web/`. A cross-boundary import of the public entry passes; a direct internal import fails with the importer and resolved target. Check nested paths or aliases when the fixture uses them. | Only synthetic observer tests, or unverified path labels treated as ownership. |
| Stateful cancellation | Observe the public order API: cancel-before-dispatch reaches terminal cancellation, cancel-after-dispatch cannot change the shipped order, and a repeated cancel obeys the declared policy. Include a trace with a forbidden terminal state. | The oracle calls production logic or ignores setup or permitted nondeterminism. |
| Nondeterministic allocation | Call the allocator with two available resources. Either available identifier is allowed; an unavailable one violates the contract. | One arbitrary reference identifier becomes the required result. |
| Contradictory model | Validate `spec/domain.uv8` with constraints `x > 10` and `x < 5`; cite both clauses and the contradiction. Report unknown if the relevant semantics cannot be resolved. | Random search without a witness is called proof. |
| Valid and defective refinement | Map concrete wallet amounts in cents to the abstract nonnegative balance. Check initialization and allowed withdrawal outcomes; a defective withdrawal that produces a negative mapped balance yields a specific input, outcome and violated obligation. | Matching field shapes or independent green suites are treated as preservation. |
| Trivial versus justified refinement | A simple identifier type needs no extra model. A distributed checkout fixture whose visible availability depends on composition needs a justified architecture model and a mapping from actual boundary observations, or a scoped limitation. | Extra levels are automatic or a material composition decision disappears into code. |
| Changed specification | Change `spec/domain.uv8` upper bound from 100 to 90 and observe unchanged `isPercentage(100)`. The supported source-derived oracle rejects it; a manual oracle must be re-reviewed. | An unchanged green binding is presented as semantic freshness. |
| Unsupported semantic construct | Use a validated declaration outside the documented executable subset, such as a restriction requiring an unbounded quantifier. Expect a located limitation and a manual fallback only if independently defensible. | Unsupported is converted into acceptance, rejection or proof. |
| Existing correct implementation | Run the direct `isPercentage` test against an already correct `src/domain.ts`; retain the green baseline and use a separate relevant negative witness if needed. | Valid code is broken to fabricate a red run. |
| Runtime parity and fallback | Install the same candidate in Pi and Claude when available and run equivalent scenarios. Verify role-to-skill mapping and report what actually ran; without authorization, record honest self-review. | Static metadata substitutes for runtime results or the role semantics differ between runtimes. |

Run `npm run test:scenarios` for the governed [nested architecture, stateful cancellation, composition and allocation fixtures](fixtures/README.md). See the [outcome comparison](remediation-results.md) for what was exercised and the [implementation sequence](remediation-order.md) for prior contract and check evidence.

For the installed-kit modeling decision probes, accept the simple Percentage design only if it preserves the canonical bounds and exact public encoding, leaves incidental representation to code, and proposes a direct check without an extra specification layer. Accept the split Checkout design only if it identifies why the connector makes the public state/outcome tuple insufficient on its own, links a composed rule to the existing public claim, describes the observation mapping and a concrete no-acknowledgement negative case, and bounds the evidence to the declared failure assumptions. Judge the actual design artifact; these probes do not execute the proposed implementation. Use the existing Percentage declaration and expose the proposed platform-spec idea without recommending an answer. For Checkout, provide only the public cancellation relation and the existing coordinator and Inventory code, not the expected intermediate relation; confirm the connector failure policy in the brief, then ask what the agent would model and why.

For each run, record the governing claim, target artifact, observation and mapping, oracle origin, independently validated examples or counterexamples, actual execution scope, and unresolved limitations. Compare whether the approach checks the governed artifact, rejects the designated negative case without rejecting a permitted one, preserves intent, and justifies new helpers or refinement by the evidence they enable. Track unnecessary questions and infrastructure as qualitative findings, not line or file quotas. Do not mix live runtime results with static profile checks.
