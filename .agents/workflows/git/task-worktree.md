---
type: Playbook
description: Creates and uses an isolated Git worktree for one task.
tags: [git, agents, worktree]
sources:
  - id: git-worktree
    title: Git worktree manual
    resource: https://git-scm.com/docs/git-worktree
---
# Task worktree

Use the [trunk integration policy](trunk-integration.md) to decide whether you need a worktree. Continue an active task in its existing worktree. For a new task, start from the primary checkout and choose a repository-unique slug: at most 48 characters, with lowercase letters and digits separated by single hyphens. Check for collisions with active worktrees and the GitHub `task/<slug>` branch. Fetch `main` from `origin`. Use the relevant [agent binding](bindings/index.md) to create and enter a dedicated linked worktree on a new local branch based on `origin/main`, without tracking `main` as its upstream. The binding selects the location and local branch name. Do not create new worktrees under `.agents/git-worktrees/`, move existing worktrees, or switch the primary checkout's branch.[^git-worktree]

Before editing, confirm from the task session that its workspace is the registered worktree and the local branch is the one intended for this task. For a new worktree, also confirm that its starting tip equals the fetched `origin/main`. Use the task worktree for all reads, edits and commands for that task. In a shared workspace where tools accept explicit paths, set their working directory to the task worktree or use its absolute path. In a client tied to its startup directory, move the session to the worktree first.

Record the slug, primary checkout, canonical absolute worktree path, and local branch together. Carry them through handoff, integration, and cleanup. The first push creates the GitHub `task/<slug>` branch; the local branch need not have that name. Leave other worktrees and preexisting changes alone.

[^git-worktree]: Git worktree manual.
