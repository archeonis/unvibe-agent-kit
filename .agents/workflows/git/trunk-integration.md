---
type: Policy
description: Defines task isolation and automatic integration of completed changes.
tags: [git, agents, integration]
---
# Trunk integration policy

Use `main` as the integration branch. Use one dedicated worktree and one local branch for an independently integrable outcome. For Agent OS-managed work, publish to the assigned GitHub branch. The integration workflow accepts Agent OS branches with a task UUID suffix and the existing `task/<slug>` convention. Keep implementation, tests, documentation, review fixes, and integration retries for that outcome in the same worktree. A command, commit, checklist item, or new session is not a new task. Read-only inspection and status checks do not require a worktree. Use a separate branch and worktree for unrelated changes that can be integrated independently; parallel tasks must not share a checkout.

Commit verified changes at logical milestones using [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). Use `type(scope): description` or `type: description`, for example `fix(verification): handle empty input`. Each commit should describe one cohesive change.

Use the [task worktree playbook](task-worktree.md) to start. For requested repository changes, integration is part of finishing the task. Once the requested scope is complete, the required local checks have passed, and the task worktree is clean and committed, follow the [integration playbook](request-integration.md) automatically. Do not stop at a local commit or ask separately whether to merge. Verify publication and complete safe cleanup before reporting the task done.

Do not start integration if the user requested a draft, local-only work, or an approval checkpoint. Workflow and test-gate changes still require explicit maintainer review. For routine integration, use GitHub Actions without a pull request; do not commit or push directly to `main`. Only a successful workflow run may publish the tested merge commit. Request maintainer review in Agent OS Inbox for changes to the integration workflow or its trusted test gate. GitHub Packages releases require separate explicit authorization.

The merge workflow chooses the appropriate checks from the exact merge diff.
Allowlisted prose uses the documentation gate. Recognized code and test
areas run their affected suites, and shared or unrecognized changes use the
full gate. Every route publishes through the same tested commit and atomic
ref checks. See the [CI test inventory](../../../.github/ci-test-inventory.md).
