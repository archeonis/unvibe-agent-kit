# Stateful tests

Derive the smallest independent oracle from the canonical state contract. Start with a short discriminating trace if it covers the risk; generate traces when meaningful interactions require them. Observe the actual system after relevant steps and map its states, events or results into the contract. Preserve permitted alternatives, and include deliberate illegal operations and their required outcomes rather than filtering all invalid steps away.

Initialize the model and actual environment to equivalent states; apply explicit fixtures or migrations. Isolate each trace, reset persistent state and control time/randomness where necessary. Test real persistence and dependency composition separately when fakes omit semantics. Record seed, minimized trace, setup, environment and scope so failures replay. Do not count a failed setup as evidence of a behavior violation. Preserve resource cleanup and avoid production data.
