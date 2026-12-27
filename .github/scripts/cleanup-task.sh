#!/usr/bin/env bash
set -euo pipefail

fail() { printf '%s\n' "$*" >&2; exit 1; }
verify_only=false
if [[ ${1:-} == --verify-only ]]; then
  verify_only=true
  shift
fi
if [[ $# != 5 ]] && { [[ $# != 3 ]] || $verify_only; }; then
  fail 'Usage (from primary checkout): cleanup-task.sh [--verify-only] REMOTE_BRANCH TASK_SHA PUBLISHED_SHA LOCAL_BRANCH ABSOLUTE_WORKTREE'
fi
branch=$1 task_sha=$2 published=$3
local_task='[a-z0-9]+(-[a-z0-9]+)*'
task_uuid='[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}'
[[ ($branch =~ ^task/$local_task$ && ${#branch} -le 100) ||
   ($branch =~ ^$local_task/$local_task-$task_uuid(-r[0-9]{1,16})?$ && ${#branch} -le 145) ]] || fail 'Invalid remote task branch'
[[ $task_sha =~ ^[0-9a-f]{40}$ && $published =~ ^[0-9a-f]{40}$ ]] || fail 'Invalid commit SHA'
root=$(git rev-parse --show-toplevel)
[[ $(pwd -P) == "$root" ]] || fail 'Run cleanup from the primary checkout root'
if [[ $# == 3 ]]; then
  # The trusted fixture on main still calls the candidate helper with three arguments.
  [[ $branch == task/* ]] || fail 'Explicit local branch and worktree required for an Agent OS branch'
  local_branch=$branch
  worktree="$root/.agents/git-worktrees/${branch#task/}"
else
  local_branch=$4 worktree=$5
fi
local_ref="refs/heads/$local_branch"
[[ -n $local_branch ]] && git check-ref-format "$local_ref" || fail 'Invalid local branch'
[[ $worktree == /* ]] || fail 'Expected an absolute worktree path'
remote_ref="refs/heads/$branch"
common_dir=$(git rev-parse --path-format=absolute --git-common-dir)
check_checkout() {
  local status target_root target_common
  # Parse paths as bytes; porcelain -z does not quote spaces or newlines.
  git worktree list --porcelain -z | python3 -c '
import os, sys
root, target, ref = map(os.fsencode, sys.argv[1:])
entries = [entry.split(b"\0") for entry in sys.stdin.buffer.read().split(b"\0\0")]
if not entries or entries[0][0] != b"worktree " + root or root == target:
    sys.exit(1)
if not os.path.isdir(target) or os.path.realpath(target) != target:
    sys.exit(1)
matching = [entry for entry in entries[1:] if entry[0] == b"worktree " + target]
sys.exit(not (len(matching) == 1 and b"branch " + ref in matching[0] and
              not any(field.split(b" ", 1)[0] in (b"locked", b"prunable", b"bare") for field in matching[0][1:])))
' "$root" "$worktree" "$local_ref" || fail 'Task checkout is not an unlocked registered linked worktree on the expected branch'
  target_root=$(git -C "$worktree" rev-parse --show-toplevel)
  target_common=$(git -C "$worktree" rev-parse --path-format=absolute --git-common-dir)
  [[ $target_root == "$worktree" && $target_common == "$common_dir" ]] || fail 'Worktree does not belong to this checkout'
  [[ $(git -C "$worktree" symbolic-ref -q HEAD) == "$local_ref" ]] || fail 'Worktree is not on the expected branch'
  [[ $(git -C "$worktree" rev-parse HEAD) == "$task_sha" ]] || fail 'Worktree tip no longer matches the integrated SHA'
  git -C "$worktree" ls-files -v -z | python3 -c '
import sys
entries = sys.stdin.buffer.read().split(b"\0")
sys.exit(any(entry[:1].islower() or entry.startswith(b"S ") for entry in entries))
' || fail 'Worktree index has flags that can hide tracked changes'
  status=$(git -C "$worktree" status --porcelain --untracked-files=all --ignored=matching --ignore-submodules=none)
  [[ -z $status ]] || fail 'Worktree has local changes or ignored files'
}
check_checkout

marker=$(mktemp)
proof_ref="refs/trunk-integration/cleanup/${marker##*/}"
trap 'git update-ref -d "$proof_ref"; rm -f -- "$marker"' EXIT
git fetch --no-tags --no-write-fetch-head origin "refs/heads/main:$proof_ref"
base=$(git rev-parse --verify "$proof_ref^{commit}")
parents=$(git rev-list --parents -n1 "$published")
[[ $parents =~ ^$published\ [0-9a-f]{40}\ $task_sha$ ]] || fail 'Published commit is not the expected task merge'
git merge-base --is-ancestor "$published" "$base" || fail 'Published commit is not on origin/main'

record=$(git ls-remote --heads origin "$remote_ref")
[[ -z $record ]] || fail 'Remote task branch still exists; retain the worktree and review the run'
check_checkout
if $verify_only; then
  printf 'Verified task worktree is ready for removal; GitHub branch %s is absent\n' "$branch"
else
  git worktree remove "$worktree"
  printf 'Removed task worktree; GitHub branch %s is absent\n' "$branch"
fi
