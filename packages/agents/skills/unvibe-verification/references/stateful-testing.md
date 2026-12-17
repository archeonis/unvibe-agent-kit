# Stateful tests

Build a minimal independent abstract model from the canonical state contract. Generate legal transitions with preconditions; deliberately exercise illegal operations and observable errors. Compare the model and system after each relevant step using a justified abstraction function. Model nondeterminism as allowed outcomes.

Initialize the model and actual environment to equivalent states; apply explicit fixtures or migrations. Isolate each trace, reset persistent state and control time/randomness where necessary. Test real persistence and dependency composition separately when fakes omit semantics. Record seed, minimized trace, setup, environment and scope so failures replay. Do not count a failed setup as evidence of a behavior violation. Preserve resource cleanup and avoid production data.
