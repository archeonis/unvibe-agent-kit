# Claude Code worktree binding

Start Claude Code from the prepared checkout or resume the session already bound to it. When available, use `EnterWorktree({ path: "<absolute-worktree>" })` for the verified existing checkout. If entering an external path needs operator approval, request it before entering. Use the [manual binding](manual.md) when a local checkout still needs to be attached to a provisioned branch.

Verify the actual session workspace for file and shell tools, then apply the [shared assignment and checkout checks](../task-worktree.md). Use the native Agent OS proxy in the assigned checkout.

Leave a native worktree with `ExitWorktree({ action: "keep" })`. If unavailable, name the session before quitting so a clean interactive workspace prompts you, and choose **keep**. An unnamed clean session may remove the worktree and branch, including ignored files. Report the blocker if the session cannot leave while keeping the worktree. Follow the [local cleanup checks](../request-integration.md#local-cleanup) after leaving.
