---
type: Playbook
description: Start, resume, and leave task worktrees through Claude Code.
tags: [git, claude-code, worktree]
sources:
  - id: claude-tool
    title: Claude Code tool reference
    resource: https://code.claude.com/docs/en/tools-reference#enterworktree-tool-behavior
  - id: claude-worktrees
    title: Claude Code worktree guide
    resource: https://code.claude.com/docs/en/worktrees
  - id: claude-sdk
    title: Claude Agent SDK tool input types
    resource: https://code.claude.com/docs/en/agent-sdk/typescript
---
# Claude Code worktree binding

Follow the [shared worktree playbook](../task-worktree.md) for the slug and task identity. From the primary checkout, call `EnterWorktree({ name: "<slug>" })`, or start a new session with `claude --worktree <slug>`. Claude normally places these under `.claude/worktrees/<slug>/` on `worktree-<slug>`. The default `fresh` mode uses the repository's default branch; use it for this playbook only when that branch is `origin/main`, and verify the actual starting tip. If Claude cannot start at the expected base, use the [manual binding](manual.md) to create the checkout from `origin/main`, then use `EnterWorktree({ path: "<absolute-worktree>" })` or start Claude there.[^claude-tool][^claude-worktrees][^claude-sdk]

For an existing task, prefer resuming the session that is still bound to the task worktree. From the primary checkout, `EnterWorktree` with the existing registered path can also move the current session there. Paths outside `.claude/worktrees/` may need operator approval. Do not invoke new-worktree creation again for an active task; native creation/reopen can replace an old branch tip in some cases. If the tool is unavailable, ask the operator to launch Claude from the existing worktree. Verify the session's workspace before editing.[^claude-tool][^claude-worktrees]

Leave a native worktree with `ExitWorktree({ action: "keep" })`. If that tool is unavailable, name the session before quitting so a clean interactive workspace prompts you, and choose **keep**. Quitting an unnamed clean session may automatically remove the worktree and branch, including ignored files. If you cannot safely leave or keep the worktree, stop and ask the operator. After leaving, stop other writers and use the [integration cleanup helper](../request-integration.md#local-cleanup) in Git removal mode from the primary checkout. Do not reuse the completed task slug to start new work.[^claude-tool][^claude-worktrees][^claude-sdk]

[^claude-tool]: Claude Code tools and worktree session rules.
[^claude-worktrees]: Claude Code creation, base selection, session resume, and exit behavior.
[^claude-sdk]: Exact tool parameters and keep behavior.
