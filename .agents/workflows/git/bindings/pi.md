---
type: Playbook
description: Create Pi task worktrees with model tools, and recover or remove existing worktrees through their owning extension.
tags: [git, pi, worktree]
sources:
  - id: native-gallery
    title: Pi package gallery for @yefengr/pi-worktree
    resource: https://pi.dev/packages/%40yefengr/pi-worktree
  - id: native-npm
    title: "@yefengr/pi-worktree 0.5.1"
    resource: https://www.npmjs.com/package/@yefengr/pi-worktree/v/0.5.1
  - id: pi-packages
    title: Pi package installation and resource selection
    resource: https://pi.dev/docs/latest/packages
---
# Pi worktree binding

For new tasks, use `@yefengr/pi-worktree@0.5.1` and its `worktree_create` model tool in a persistent Pi session. Leave existing checkouts that this extension does not manage untouched.[^native-gallery][^native-npm]

## Enable the model tools if needed

If `worktree_create` is not exposed, run `pi list` and check for the package before taking action. Review the pinned package source and respect the operator's installation and settings permissions. If absent and permitted, run `pi install npm:@yefengr/pi-worktree@0.5.1` (no `--local`) to install it in personal Pi settings. If the pinned package is already installed but disabled, enable its extension in personal Pi configuration (the personal scope of `pi config`, or the existing user package entry's resource filter). Do not change project settings, install a duplicate copy, or silently use or replace a differently configured version; resolve a version mismatch with the operator.[^native-npm][^pi-packages]

If the package is installed or was just enabled but the tool is still missing, ask the operator to run `/reload` or restart Pi in the intended workspace. Slash commands are operator UI commands, not model tools or shell commands. Continue with the native flow once `worktree_create` is visible. Use the [manual binding](manual.md) for a new task only if native creation is actually unavailable or declined, not while reload or handoff is pending.[^native-gallery][^pi-packages]

## Create and enter a new task worktree

Start the persistent Pi session at the primary checkout root. Follow the [shared worktree playbook](../task-worktree.md) for identity and collision checks, with a tighter limit of 40 characters for the repository-unique slug. Also check that `task/<slug>` does not exist locally and that the slug's destination is free under the Pi worktree root (`~/.pi/worktrees` by default, shared across repositories). `worktree_list` is repository-scoped, so check the destination path itself, including unmanaged entries. If there is a collision, choose another slug before creation; never adopt or overwrite an unrelated path.[^native-gallery][^native-npm]

Fetch `main` from `origin` and resolve `git rev-parse --verify 'origin/main^{commit}'`. Call `worktree_create` **alone**, not in a batch, and omit `repoPath` from the primary root. Use these arguments, replacing the placeholders with actual values:[^native-gallery][^native-npm]

```json
{"name":"<slug>","mode":"new-branch","baseRef":"<exact fetched origin/main commit SHA>","branch":"task/<slug>"}
```

Pass the literal commit SHA, not `origin/main`: the pinned extension invokes `git worktree add -b` without `--no-track`, so passing a remote branch ref could configure upstream tracking.[^native-npm]

Check for `.pi/worktree/setup.sh` in the primary checkout's working tree before calling the tool. If present, read the script (including any symlink target), compute `git hash-object --no-filters .pi/worktree/setup.sh` there for the reviewed content, and ask the operator to approve running it. Only with explicit approval add `setupHookApproved: true` and `setupHookBlobId` set to that reviewed hash. Never auto-approve, and stop for review if the content changes.[^native-gallery][^native-npm]

Successful creation schedules an automatic handoff and ends the current turn. Do not call more tools in the old workspace while handoff is pending. In the destination, confirm the actual Pi session workspace (including file tools), `git rev-parse --show-toplevel`, local branch, and initial `HEAD` against the canonical path returned by creation, `task/<slug>`, and the exact fetched SHA. Confirm that `git for-each-ref --format='%(upstream)' "refs/heads/task/$slug"` prints no upstream. Record the identity required by the shared playbook before editing. A shell-only directory change is not a handoff.[^native-gallery][^native-npm]

## Recover or return from a native worktree

If creation reports that handoff was unavailable or failed, keep the target and the reported recovery `migrationCommand` for the operator. Reconcile the target with `worktree_list`, the recorded identity, and the Git worktree registry before resuming; never create a duplicate or fall back to manual creation while the outcome is uncertain. For an existing managed task, use `worktree_list` to confirm the owned worktree and its exact canonical absolute path. Ask the operator to use `/worktree:switch {"worktreePath":"/absolute/path"}` to resume the saved task session, or `/worktree:migrate {"worktreePath":"/absolute/path"}` to carry the current persistent session into that same worktree. Use the reported recovery command if it matches the verified destination. Verify the actual workspace and branch again before editing. To return to the original session and directory, ask the operator to use `/worktree:return`.[^native-gallery][^native-npm]

## Remove a native worktree

After confirming successful integration, leave the task checkout and return to the primary checkout root without switching its branch. Stop other writers. Match the request's GitHub branch `task/<slug>` and the recorded local branch (also `task/<slug>` for native tasks) to the task identity. Use `worktree_list` to confirm ownership and match the exact recorded canonical absolute path and local branch; a matching slug alone is not enough.[^native-gallery][^native-npm]

Obtain explicit confirmation to remove that checkout, then run the trusted [integration cleanup helper](../request-integration.md#local-cleanup) from fetched `origin/main` with `--verify-only` and the recorded identity. Only after it passes, call `worktree_remove` with the exact absolute `worktreePath`, `confirmed: true`, and `keepBranch: true`, or have the operator use `/worktree:remove` and confirm removal of that same checkout only, keeping the branch. Verify the post-removal state as required by the cleanup playbook. If leaving, identity checks, verification, or native removal fails, preserve the worktree and report the blocker. Never force removal or fall back to raw Git for an extension-owned checkout.[^native-gallery][^native-npm]

[^native-gallery]: [Official Pi package listing](https://pi.dev/packages/%40yefengr/pi-worktree), including the worktree tools, lifecycle commands, and ownership rules.
[^native-npm]: [Pinned npm release](https://www.npmjs.com/package/@yefengr/pi-worktree/v/0.5.1); see its published README and `src/worktree-create.ts` for the release's behavior and Git invocation.
[^pi-packages]: [Official Pi package documentation](https://pi.dev/docs/latest/packages) for personal installation, resource filtering, and reload behavior.
