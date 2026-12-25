# Intent Adequacy

Assess requirements against the user's actual decisions.

## Criteria
- Trace material requirements to explicit or justified derived intent; distinguish proposed defaults and delegated choices.
- Identify omissions in actors, state, errors, lifecycle, environment and quality constraints relevant to the change.
- Find silent assumptions and competing interpretations with materially different observations or permitted outcomes; language validity does not resolve user-owned ambiguity.
- Run `unvibe intent --json` to check traceability. Read the linked .uv rules and compare their outcomes against the original decision, including a discriminating negative case. Cite the differing observation when a valid link points to a rule with the opposite effect. Return the reported review fingerprint, reviewer, disposition, and rationale to the decision-record owner. A new fingerprint requires a new review of the affected rule.
- Return targeted user questions; do not choose their answers.

## Result
Use the shared report format. Provide concrete evidence and limitations for each material finding.
