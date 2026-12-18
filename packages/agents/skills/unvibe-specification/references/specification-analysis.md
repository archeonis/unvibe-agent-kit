# Risk-proportional specification analysis

Use available static validation and targeted semantic review on affected entries. Check the user intent separately. A parser or linker can report only the rules it implements.

Seek satisfying values, boundary and invalid cases, and potential counterexamples. Where material, examine legal initial states, operation feasibility, reachability and whether composed components satisfy each other's assumptions. Validate a candidate against the canonical clauses and applicable dependencies; an independently reviewed derived oracle may help execute checks. A valid value witnesses membership of the stated type, not feasibility of its operations or global consistency. Reachability needs a valid initial state and legal trace.

For risky interactions, use bounded enumeration, properties, traces or a suitable existing solver. State the actual domain, assumptions, unsupported parts, omissions and whether traversal completed. Report a validated violation with its clauses and concrete values or trace. Report “no witness found within the stated bound” as inconclusive unless the domain is complete and the evaluation sound for the claim. Unsupported semantics, timeouts and evaluation errors are not counterexamples. A reviewer's failure to find a contradiction is not an unsatisfiability result.

Retain executable model-only tests when they protect against regression or reduce substantial design risk. Otherwise keep a concise finding or example in review. Reuse an appropriate oracle for actual implementation observations if convenient, but label model-only analysis and implementation conformance separately. Escalate unresolved material contradictions or ambiguities to the coordinator.
