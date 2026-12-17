# Evidence classification

Separate execution (passed, assertion mismatch, error, timeout, skipped, inconclusive) from claim assessment (unknown, corroborated, challenged, proven within scope, falsified within scope, conflicted).

Traceability, semantic review, correspondence corroboration and proof are independent. If T is the test predicate and P the specification predicate: T implies P supports acceptance soundness; P implies T supports rejection soundness. Equivalence requires both. An independent validated counterexample can establish a violation without proving the entire oracle sound.

A successful reviewed sampled test is corroboration, not proof. Failure of an unvalidated oracle challenges the claim; infrastructure failures establish no logical conclusion. Contradictions in evidence require investigation. Exhaustive execution establishes a claim only with actual domain completeness, sound semantic correspondence and valid assumptions.

Capture declaration identity, artifact versions or hashes when useful, method, scope, actual coverage, independent oracle, execution result, witnesses, assumptions and limitations. Reevaluate evidence when its source contract, test, implementation, dependencies or environment materially changes. Keep historical baseline evidence tied to its original configuration.

Acceptance is a policy decision, not a proof status. Do not hide unanswered mandatory concerns or weaken evidence requirements to achieve completion. An LLM judgment is review evidence.
