# Delegate in Claude Code

Apply the parent skill's delegation default. When a launch is justified and authorized, use the native `Agent` tool. Select the specialist via `subagent_type` using the exact name exposed by the tool. A plugin installation normally exposes names such as `unvibe:unvibe-verifier`; project-local agents use unqualified names such as `unvibe-verifier`.

For example, launch test derivation from a plugin installation with:

```ts
Agent({
  description: "Derive Unvibe tests",
  subagent_type: "unvibe:unvibe-verifier",
  prompt: "<test-derivation handoff>",
})
```

Use the matching implementer or assessor only when that work warrants delegation. Pass a [bounded handoff](handoffs.md), prefer one integrated independent review in a fresh context, and resume the existing specialist for corrections if supported. Send only the delta on resumption. If the call returns a background receipt, wait for the completed result before starting dependent work.

If the tool is unavailable, the role is not exposed, or launch fails, report the exact blocker. Do not silently use the built-in general-purpose agent or substitute self-review.
