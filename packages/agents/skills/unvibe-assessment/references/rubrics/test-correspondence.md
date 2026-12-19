# Test Correspondence

Assess manually derived tests against canonical claims.

## Criteria
- Trace each affected claim to an executable check or explicit limitation, and each affected check back to its claim. Check the mirrored paths or explicit mapping, then inspect generated data, model traces and actual scope; neither paths, labels nor matching review fingerprints prove correspondence. Treat a stale marker as missing evidence for the current revision, not a semantic failure.
- Compare the declared obligation inventory with evidence from the current run. For lint and static analysis, check the effective rule, artifact and file scope, and exclusions. A missing, stale or skipped binding supplies no passing evidence.
- Identify the actual governed artifact, observation fidelity, abstraction mapping and oracle origin. A tool-only fixture cannot stand in for application evidence. Check whether the method and supporting infrastructure are proportionate to the claim, not to a line-count target.
- Check quantifiers, domain restrictions, logical operators, assumptions, pre/postconditions and nondeterministic allowed outcomes.
- Evaluate T implies P (acceptance soundness) and P implies T (rejection soundness) separately; report reviewed, supported, proven or unknown with justification.
- Check oracle independence, positive/negative/boundary witnesses and meaningful discrimination; reject vacuity, assertion-free callbacks and irrelevant errors as evidence.
- Inspect missing constraints and unjustified stronger constraints. An LLM review cannot establish general equivalence.

## Result
Use the shared report format. Provide concrete evidence and limitations for each material finding.
