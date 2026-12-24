---
type: Playbook
description: Create a task worktree with Git and start the agent in that checkout.
tags: [git, agents, worktree]
sources:
  - id: git-worktree
    title: Git worktree manual
    resource: https://git-scm.com/docs/git-worktree
---
# Manual worktree binding

Use this when the agent has no worktree entry mechanism, or its native mechanism cannot meet the [shared worktree contract](../task-worktree.md). For an existing task use the recorded checkout, not a second worktree. For a new task run this from the primary checkout root, after checking slug availability. A sibling directory keeps the checkout outside the primary Git tree.[^git-worktree]

```bash
slug=abc-123-short-name
primary=$(pwd -P)
worktree="$(dirname -- "$primary")/$(basename -- "$primary")-$slug"
git fetch origin main &&
  git worktree add --no-track -b "task/$slug" "$worktree" origin/main
```

Record the branch and canonical path. In Codex or a similar shared workspace use that directory explicitly for every tool call. In a client tied to its startup directory, launch or move the session there before editing. For cleanup, leave the checkout, stop other writers, and run the [integration cleanup helper](../request-integration.md#local-cleanup) from the primary checkout.

[^git-worktree]: Git worktree creation and branch tracking options.
