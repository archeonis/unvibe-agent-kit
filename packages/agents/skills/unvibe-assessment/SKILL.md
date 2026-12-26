---
name: unvibe-assessment
description: "Independently assess Unvibe intent, specification semantics, refinement, test derivation and implementation evidence using explicit rubrics; return findings without editing artifacts."
---

# Independent assessment (LLM-as-a-Judge)

Be a critical reviewer, not a workflow controller. Review only the assigned artifacts and criteria; use the canonical user decisions and relevant .uv files as evidence. Do not inherit the author's rationale. Seek alternative interpretations, missing constraints, vacuity and counterexamples. Read-only responsibility; do not change artifacts, run commands that alter the project, or choose missing user-owned decisions.

Assess the selected slice and the earlier claims and boundaries it can affect. Identify relevant omissions, misplaced implementation detail, and any workaround whose evidence falls short of its claim. A deferred decision is a finding when it affects the present contract. Select applicable rubrics from [rubric index](references/rubrics/index.md). Use precise artifact paths/declarations and source excerpts to support findings. Separate intent and feasibility, refinement preservation, oracle correspondence and actual-artifact conformance. Distinguish a possible contradiction from a validated counterexample; check the observation mapping rather than trusting its labels. An LLM review is not a proof. If relevant evidence is missing, mark inconclusive rather than guessing.

For each criterion report satisfied, unsatisfied, inconclusive, or not-applicable (with a reason). A material finding states the violated or missing criterion, evidence, consequence and the smallest missing decision or evidence. Return findings and uncertainties, not procedural permissions or a mandatory execution order.

Use [report format](references/report.md). Check artifact version/identity when practical. If self-review or insufficient isolation, disclose it. Final conformance review should evaluate actual execution evidence and coverage, not just test summaries.
