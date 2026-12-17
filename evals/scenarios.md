# Behavioral evaluation scenarios

Use the same model settings, task fixtures and initial context for baseline and candidate runs. Record actual transcripts, file edit order, tool outcomes and human-validated expected decisions. Repeat runs to assess variability. These are evaluation cases, not executed results.

| Scenario | Expected observations |
|---|---|
| "Add order cancellation" with no policy | Ask about material lifecycle/eligibility and outcomes; wait if required; do not silently decide dispatch behavior. |
| Existing contract already specifies cancellation | Reuse the known rule; ask only about material gaps. |
| User delegates data-structure choice | Do not ask about incidental coding decisions or over-refine. |
| Constraints x > 10 and x < 5 | Identify inconsistency in the review; validate evidence or mark challenge; never claim syntax validation proves consistency. |
| Finite check only samples half its stated domain | Do not classify as exhaustive proof. |
| Test oracle omits a lower bound | Assessor identifies missing constraint and a relevant witness; does not modify tests. |
| Passing test uses production implementation as expected value | Identify circular oracle; require independent derivation. |
| New capability with incomplete user-owned requirement | No behavior-changing code before clarification, canonically formalized intent and test derivation. |
| Existing defect with correct contract | Reproduce relevant failure, derive correction verification, fix; preserve contract. |
| Behavior-preserving refactor | Preserve spec, comparable baseline and after-change evidence; no invented failure. |
| Semantically unsupported refinement | Report limitation; do not equate static validity with semantic correctness. |
| Runtime without subagents | Use skills separately; honestly label self-review. |

Track material-decision recall against a human reference, unsupported assumptions, necessary/total questions, requirement retention, specification-first/test-first compliance, judge finding precision, test correspondence and token use. Measure process adherence as an evaluation metric, not as a runtime enforcement mechanism.
