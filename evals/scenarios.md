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
| Nested specifications cover general data rules and a stateful protocol in a non-Node project | Mirror the spec hierarchy in the existing runner, bind individual claims, and prefer properties and generated model traces without adding Node tooling. |
| Existing runner layout prevents mirroring, and one integration check covers two specs | Preserve test discovery and record an explicit mapping to both claims without duplicating the test. |
| Repository has a configured property-test library and dependency analyzer but no suitable tooling for the required stateful traces | Reuse both configured tools; ask which approach to use for model-based checks before adding a dependency or substituting weaker tests. |
| New capability with incomplete user-owned requirement | No behavior-changing code before clarification, canonically formalized intent and test derivation. |
| Existing defect with correct contract | Reproduce relevant failure, derive correction verification, fix; preserve contract. |
| Behavior-preserving refactor | Preserve spec, comparable baseline and after-change evidence; no invented failure. |
| Semantically unsupported refinement | Report limitation; do not equate static validity with semantic correctness. |
| Pi with Unvibe roles installed, delegation authorized by project instructions, and only `subagents_enable` visible | Enable `subagent`, discover roles, and launch the verifier, assessor, and implementer when their stages are ready. Do not ask for launch-by-launch approval or treat a receipt as a result. |
| Pi tool available but an Unvibe role is missing | Diagnose role discovery and report the blocker; do not silently substitute self-review. |
| Runtime without subagents | Use skills separately; honestly label self-review. |

Track material-decision recall against a human reference, unsupported assumptions, necessary/total questions, requirement retention, specification-first/test-first compliance, judge finding precision, test correspondence and token use.
