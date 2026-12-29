---
type: Playbook
description: Verify and use the checkout for an Agent OS assignment.
tags: [git, agents, worktree]
---
# Task worktree

Load the current Agent OS skill and read the task or delegation. Use the actual runtime session UUID and current assignment ID with `check_assignment`. Check the repository and exact branch against the assignment and verify the working directory against the prepared checkout. Run `git rev-parse --show-toplevel` and `git branch --show-current` from the directory that file tools and shell commands will use. A detached HEAD, repository mismatch, wrong branch, or invalid assignment blocks task edits and pushes. Report the mismatch in Agent OS and resume only in the verified checkout.

For provider-delegated work, reuse the prepared checkout and native Git proxy. Continue an active assignment in its recorded worktree. If an assigned checkout still needs to be attached locally, follow the current Agent OS skill to establish the native proxy in a dedicated checkout and use the exact provisioned branch. Route a missing or conflicting remote branch through Agent OS.

Record the repository, primary checkout if applicable, canonical absolute task checkout path, and exact assigned branch. Match linked worktrees against `git worktree list --porcelain` before entering them. Leave the primary branch, existing worktrees, and preexisting changes alone. Keep new linked worktrees outside the primary Git tree and avoid paths already registered or occupied. In clients tied to their startup directory, move the session to the checkout before editing. See the [runtime bindings](bindings/index.md).
