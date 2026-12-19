# Delegate in Pi

Use the `pi-subagents` extension. If `subagent` is already visible, use it directly. Otherwise call `subagents_enable({})` when available, then use `subagent` on the next model request. The `subagent_launch` workflow hook is not a substitute for the `subagent` tool.

Apply the parent skill's delegation default before invoking the tool. If a launch is justified and authorized, select the exact role and pass a [bounded handoff](handoffs.md). List roles when the exact role is not already known. For example:

```ts
subagent({ action: "list" })
subagent({ agent: "unvibe-verifier", task: "<test-derivation handoff>" })
```

Use `unvibe-implementer` for delegated implementation and `unvibe-assessor` for a justified independent review. Prefer one assessor for the related artifacts; preserve a fresh context to keep that review independent. For corrections, resume the existing specialist if supported and send only the delta. Pi launches asynchronously by default: do independent work or yield for the native completion notification. Do not poll or advance a dependent stage on a launch receipt.

If a role is missing, call `subagent({ action: "doctor" })` to diagnose discovery. If neither delegation tool is exposed, or activation or launch fails, report the exact blocker. Do not silently substitute self-review.
