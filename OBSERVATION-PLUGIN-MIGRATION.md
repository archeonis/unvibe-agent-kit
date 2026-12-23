# Observation plugin migration inventory

The baseline is `77d0a89`. The plugin receives an observation request and returns typed evidence. The kernel applies the selected contract. Retained entry points keep their current outcome and evidence categories through compatibility bindings.

| Current Verification entry point | Destination | Regression evidence |
| --- | --- | --- |
| `typescript` facts and calls | TypeScript plugin and compatibility bindings | `typescript.test.ts` |
| `archunit` | TypeScript dependency observations and canonical static rules | `archunit-verifier.test.ts` |
| `oxlint`, `oxlint-policy`, `bindOxlint` | Oxlint plugin observations for tool and rule tests, TypeScript observations for native static rules | `derived-oxlint.test.ts`, `oxlint-policy.test.ts`, `native-bindings.test.ts` |
| `cli-observer`, `cli-session` | CLI plugin with one-shot and stateful observations | `cli-observer.test.ts`, `cli-session.test.ts`, `cli-session-closure.test.ts` |
| `bindNodeTest`, `nativeNodeTests` | Node test observations with existing named selection | `native-bindings.test.ts` |
| `examples`, `property`, `model` | Kernel evaluation and replay over observations, plus optional sampling | `observation-pipeline.test.ts`, `generated-verifiers.test.ts`, `spec-driven-sampling.test.ts` |
| `judge`, `pi-judge` | Qualitative evidence and Pi provider plugin | `judge-verifier.test.ts` |
| `pinnedArtifact` and trusted Node acquisition | Node runtime observations with existing receipt and coverage semantics | `refinement-verification.test.ts`, `node-acquisition.test.ts` |
| Manual `check`, `challenge`, `semanticVerifier`, planning and lock APIs | Existing kernel utilities and pure specification evaluation | `challenge.test.ts`, `binding-plan.test.ts`, `verifier-state.test.ts`, CLI request tests |
 
The CLI and packed-consumer gates also exercise public package entry points. Migration is complete when the old and new paths agree on applicable positive, negative, and unavailable controls, and a new static rule runs after editing only the consumer's `.uv` source.
