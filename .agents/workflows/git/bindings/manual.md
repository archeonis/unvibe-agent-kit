# Codex and manual worktree binding

For a prepared provider checkout, run commands from its root and use its absolute path for tools with a separate working directory. Reuse the Agent OS native proxy configured there. Apply the [shared assignment and checkout checks](../task-worktree.md) before editing and pushing.

When a local linked worktree is needed for an existing provisioned assignment, establish native proxy access according to the current Agent OS skill. Fetch and resolve the exact assigned branch through that proxy. If the local branch is already checked out, verify its registered path and resume there. Otherwise choose a free sibling directory and use `git worktree add` with that exact local branch. If the branch is absent locally, create it from the fetched assigned ref, with that ref as its upstream. Verify the resulting tip against the fetched SHA before beginning new work. Preserve existing local changes and report collisions or unexpected tips.

For a Git-owned linked checkout, follow the [local cleanup checks](../request-integration.md#local-cleanup) after leaving the checkout.
