# Evidence classification

Separate execution (passed, assertion mismatch, error, timeout, skipped, inconclusive) from claim assessment (unknown, corroborated, challenged, proven within scope, falsified within scope, conflicted).

Traceability, semantic review, correspondence corroboration and proof are independent. If T is the test predicate and P the specification predicate: T implies P supports acceptance soundness; P implies T supports rejection soundness. Equivalence requires both. An independent validated counterexample can establish a violation without proving the entire oracle sound.

A semantic review is an assessment, not an execution result. A validated model witness establishes only the existential claim it witnesses. A successful reviewed sampled observation of the actual artifact is corroboration, not proof. Failure of an unvalidated oracle challenges the claim; infrastructure failures establish no logical conclusion. Contradictions in evidence require investigation. Exhaustive execution establishes a claim only with actual domain completeness, sound semantic correspondence and valid assumptions.

Capture claim and declaration identity, actual target and scope, method, execution result, and relevant witnesses or limitations. Note oracle origin, mapping and unsupported portions where these affect interpretation. Retain versions, bounds and replay details when needed for reproducibility; do not require a separate inventory for a trivial check. Reevaluate evidence when its source contract, test, implementation, dependencies or environment materially changes. Keep historical baseline evidence tied to its original configuration.

Acceptance is a policy decision, not a proof status. Do not hide unanswered mandatory concerns or weaken evidence requirements to achieve completion. An LLM judgment is review evidence.
