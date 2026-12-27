---
type: Playbook
description: Dispatches and follows the exact merge request and cleans up safely.
tags: [github, git, integration]
sources:
  - id: gh-dispatch
    title: GitHub CLI workflow dispatch manual
    resource: https://cli.github.com/manual/gh_workflow_run
  - id: git-lease
    title: Git push manual
    resource: https://git-scm.com/docs/git-push
---
# Request integration

For Agent OS-managed tasks, push the exact tested tip to the branch assigned by the lease. Record acceptance evidence in Agent OS. The project completion rule dispatches the merge workflow after the required criteria pass, including Inbox approval when specified. Use the resulting run to verify publication and clean up the worktree as described below.

For legacy tasks without an Agent OS integration rule:

Start this playbook automatically when the requested changes meet the [integration readiness rules](trunk-integration.md); routine changes do not need a separate merge approval. From the recorded [task worktree](task-worktree.md), confirm that the workspace and local branch match the task and that the working tree is clean. Set `slug`, `worktree`, and `local_branch` from the recorded task identity, then run the following in Bash. Push the exact task tip to `task/<slug>` without changing the local upstream. On first publication leave `previous_sha` empty so the push requires the remote ref to be absent. On retry set it to the last SHA you confirmed publishing for this task; require a fast-forward from that SHA. If the push result is uncertain, reconcile the exact remote ref before proceeding. Never adopt an existing ref just because it has a compatible tip. Generate a new request ID for each dispatch. The dispatch selects the workflow definition on `main`, not the task branch.[^gh-dispatch][^git-lease]

```bash
set -e
[[ "$slug" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ && ${#slug} -le 48 ]]
[[ -n "$local_branch" && "$(git branch --show-current)" == "$local_branch" ]]
[[ "$(git rev-parse --show-toplevel)" == "$worktree" ]]
status=$(git status --porcelain --untracked-files=all)
[[ -z "$status" ]]
branch="task/$slug"
sha=$(git rev-parse --verify HEAD)
request_id=$(node -p 'require("node:crypto").randomUUID()')
remote_ref="refs/heads/$branch"
previous_sha=${previous_sha:-}
if [[ "$previous_sha" == "$sha" ]]; then
  record=$(git ls-remote --exit-code --heads origin "$remote_ref")
  [[ "$record" == "$sha"$'\t'"$remote_ref" ]]
else
  if [[ -n "$previous_sha" ]]; then
    [[ "$previous_sha" =~ ^[0-9a-f]{40}$ ]]
    git merge-base --is-ancestor "$previous_sha" "$sha"
  fi
  push_output=$(git push --porcelain --no-follow-tags \
    --force-with-lease="$remote_ref:$previous_sha" origin "$sha:$remote_ref")
  printf '%s\n' "$push_output"
  # Git omits leases for up-to-date refs. Require an actual update to this ref.
  flag=' '
  [[ -n "$previous_sha" ]] || flag='*'
  awk -F '\t' -v flag="$flag" -v target="$remote_ref" '
    $1 == flag && substr($2, length($2) - length(target)) == ":" target { updated = 1 }
    END { exit !updated }
  ' <<< "$push_output" || { printf '%s\n' 'Remote task ref was not updated; reconcile its ownership before dispatch.' >&2; exit 1; }
fi
# Retain sha as previous_sha once this upload is confirmed, even if dispatch fails.
printf 'Request %s for %s at %s\n' "$request_id" "$branch" "$sha"
gh workflow run merge-to-main.yml --repo archeonis/unvibe-agent-kit --ref main \
  -f "branch=$branch" -f "sha=$sha" -f "request_id=$request_id"
```

Use the returned run ID if available. Otherwise, use the unique display title to locate the run. If it is not visible yet, look again after a short delay; do not redispatch solely because it is not visible. Use the same variable values as the dispatch.[^gh-dispatch]

```bash
gh run list --repo archeonis/unvibe-agent-kit --workflow merge-to-main.yml \
  --branch main --event workflow_dispatch --limit 100 \
  --json databaseId,displayTitle,url \
  --jq ".[] | select(.displayTitle == \"Integrate $request_id\")"
gh run watch RUN_ID --repo archeonis/unvibe-agent-kit --exit-status
```

A green run is not enough on its own: look up the published SHA recorded in its summary and verify that it is an ancestor of fetched `origin/main`. Also verify the task SHA is its second parent. In a failed or canceled run, keep the branch and worktree. If the run failed or was canceled during publication, do not clean up, push, or redispatch until you reconcile the result. Take the pre-push candidate SHA and expected base and task SHAs from the run. Fetch `main`, check whether that exact candidate is in `origin/main` and has the expected two parents, and inspect the task ref on GitHub with `git ls-remote --heads origin "refs/heads/$branch"`. If the candidate is present, the task ref is absent or has changed, or any result is uncertain, preserve the worktree and ask for review; do not recreate or overwrite the remote ref. If the candidate is absent and the task ref still matches the submitted SHA, review the current `main` and submit a fresh request only once the failed or canceled run has ended. If the lookup itself fails, stop rather than treating a failed lookup as an absent ref. Fix failed tests in the task worktree. If preparation reports a merge conflict, do not edit `main` or retry the same SHA. In the task worktree, fetch `main` and merge `origin/main` into the task branch. Resolve the conflicting files, stage the resolutions, and finish the merge (or abort with `git merge --abort` if the intended resolution is unclear). Rerun the affected tests, then repeat the push and dispatch above with the new SHA and request ID. For stale main without a conflict, dispatch again against the same task SHA if the branch has not changed; for a stale task SHA, review the new tip before submitting it.

The Action advances `main` and deletes the GitHub task branch in one atomic push. Both refs must still match their expected SHAs, or neither is changed.[^git-lease]

## Local cleanup

After confirming a successful run, remove the task worktree safely. Follow the [agent binding](bindings/index.md) to leave the workspace and choose the removal mode. Stop other writers and run the helper from the primary checkout root without switching its branch. Get the helper from fetched `origin/main`, not the primary checkout's working files. Use `branch` and `sha` from the request, `published_sha` from the run summary, and the recorded `local_branch` and canonical absolute `worktree` path.

```bash
# Set cleanup_mode=(--verify-only) for native removal or cleanup_mode=() for Git removal.
(
  set -euo pipefail
  git fetch origin main
  cleaner=$(mktemp)
  trap 'rm -f -- "$cleaner"' EXIT
  git show origin/main:.github/scripts/cleanup-task.sh > "$cleaner"
  bash "$cleaner" "${cleanup_mode[@]}" "$branch" "$sha" "$published_sha" "$local_branch" "$worktree"
)
```

The helper verifies the merge and remote ref, then checks the exact registered worktree, local branch, tip, and cleanliness. By default it removes only that checkout with Git, without force; it does not delete the local branch. If the binding owns cleanup, use `--verify-only` and immediately follow the binding's native removal procedure after a successful check. Do not retry with raw Git if native removal refuses. The helper never writes to the remote and requires Python 3 for the worktree registry check.

If the remote branch exists or the local checks fail, preserve the worktree. Back up ignored state outside the worktree before retrying; confirm any files you choose to discard are disposable. After removal, confirm the recorded checkout is absent from `git worktree list` and `git ls-remote --heads origin "refs/heads/$branch"` succeeds without a matching ref.

[^gh-dispatch]: GitHub CLI workflow dispatch manual.
[^git-lease]: Git push manual.
