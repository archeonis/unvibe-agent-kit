# Delegate in Pi

Use the `pi-subagents` extension. If `subagent` is already visible, use it directly. Otherwise call `subagents_enable({})` when available, then use `subagent` on the next model request. The `subagent_launch` workflow hook is not a substitute for the `subagent` tool.

List the available roles, then start the specialist for the current stage with a [bounded handoff](handoffs.md). These are separate tool calls:

```ts
subagent({ action: "list" })
subagent({ agent: "unvibe-verifier", task: "<test-derivation handoff>" })
```

Use `unvibe-implementer` for implementation and `unvibe-assessor` for each independent review. Leave the child in a fresh context. Pi launches asynchronously by default: do independent work or yield for the native completion notification. Do not poll or advance a dependent stage on a launch receipt.

If a role is missing, call `subagent({ action: "doctor" })` to diagnose discovery. If neither delegation tool is exposed, or activation or launch fails, report the exact blocker. Do not silently substitute self-review.
