---
type: Playbook
description: Submit a tested Agent OS assignment and clean up its local worktree.
tags: [git, agents, integration]
---
# Delivery and cleanup

Recheck the [assignment and checkout](task-worktree.md), make sure the task worktree is clean, and record the full tested HEAD SHA. Push the exact commit to the provisioned branch through the Agent OS native proxy. With the verified SHA and branch in `sha` and `branch`, use `git push agent-os "$sha:refs/heads/$branch"`. Confirm the remote tip matches. If capability expires, follow the current Agent OS skill to renew it and reconcile the remote ref before retrying. Preserve the checkout and report a missing, diverged or ambiguous ref in Agent OS.

Record the exact SHA, verification commands, outcomes and remaining limits under the task acceptance criteria. Required maintainer decisions are made in Agent OS Inbox against the submitted revision. If the branch changes, rerun the affected checks and record evidence for the new revision. Agent OS owns task status and integration through the project completion rule. Follow its resulting run or merge record. If the workflow fails, loses its ref race, or reports an uncertain result, preserve the checkout and report the run and tested SHA in Agent OS.

## Local cleanup

After Agent OS confirms integration, verify the recorded merge commit on the authorized view of `main`, the exact task SHA as its second parent, and retirement of the task ref. A failed remote lookup leaves cleanup pending. If the provider checkout is runtime-managed, leave cleanup to its owner.

For a linked worktree, use the [runtime binding](bindings/index.md) to return to the primary checkout and stop other writers. Match the exact registered canonical path, local branch, and task tip. Check that the worktree is unlocked and clean, including ignored files and submodules, and that index flags cannot hide tracked changes. Back up retained files outside the checkout before removal. Use the owning runtime's removal procedure or `git worktree remove` without force for a Git-owned worktree. Keep the local branch and verify the recorded path is absent from the registry. Preserve the checkout if any check fails or the runtime refuses removal.

Where the primary checkout has authorized read access for cleanup, use [the cleanup helper](../../../.github/scripts/cleanup-task.sh) from the verified integration branch. Pass the exact remote branch, task SHA, published merge SHA, local branch, and canonical absolute worktree path. Use `--verify-only` before a runtime-owned removal.
