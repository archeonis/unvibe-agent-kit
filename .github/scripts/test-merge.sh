#!/usr/bin/env bash
set -euo pipefail

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
merge_script=$(realpath "${1:-$script_dir/merge-to-main.sh}")
cleanup_script=$(realpath "${2:-$script_dir/cleanup-task.sh}")
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL="$tmp/gitconfig"
export GIT_AUTHOR_NAME=Fixture GIT_AUTHOR_EMAIL=fixture@example.invalid
export GIT_COMMITTER_NAME=Fixture GIT_COMMITTER_EMAIL=fixture@example.invalid
unset GITHUB_OUTPUT GITHUB_STEP_SUMMARY GITHUB_SHA
request_id=01abcdef-1234-4567-89ab-0123456789ab
branch=task/fixture

fixture() {
  mkdir "$tmp/$1"
  cd "$tmp/$1"
  git init --quiet --bare --initial-branch=main origin.git
  git clone --quiet origin.git author
  printf 'pass\n' > author/result
  printf 'common\n' > author/shared
  git -C author add result shared
  git -C author commit --quiet -m initial
  git -C author push --quiet origin main
  base=$(git -C author rev-parse HEAD)
  git -C author checkout --quiet -b "$branch"
  printf '%s\n' "$2" > author/result
  printf 'task\n' > author/shared
  git -C author commit --quiet -am task
  git -C author push --quiet origin "$branch"
  head=$(git -C author rev-parse HEAD)
  git clone --quiet origin.git prepare
  git clone --quiet origin.git publish
  remote="$PWD/origin.git"
  bundle="$PWD/candidate.bundle"
  candidate_dir="$PWD/candidate"
}

prepare() { (cd prepare && bash "$merge_script" prepare "$branch" "$head" "$request_id" "$bundle"); }
publish() { (cd publish && bash "$merge_script" publish "$bundle" "$base" "$head" "$candidate" "$branch" "$request_id"); }
checkout_candidate() {
  candidate=$(git bundle list-heads "$bundle" refs/heads/integration-candidate | cut -d' ' -f1)
  bash "$merge_script" checkout-candidate "$bundle" "$candidate" "$candidate_dir"
  [[ $(git -C "$candidate_dir" rev-parse HEAD) == "$candidate" ]]
}
fixture_test() { grep -qx pass "$candidate_dir/result"; }
main_is() { [[ $(git --git-dir="$remote" rev-parse refs/heads/main) == "$1" ]]; }
remote_task() { git --git-dir="$remote" rev-parse --verify "refs/heads/$branch"; }
task_absent() { ! git --git-dir="$remote" show-ref --verify --quiet "refs/heads/$branch"; }
expect_failure() {
  local pattern=$1
  shift
  local output
  if output=$("$@" 2>&1) || ! grep -qi -- "$pattern" <<< "$output"; then
    printf 'Expected failure matching %s, got:\n%s\n' "$pattern" "$output" >&2
    exit 1
  fi
}
advance_main() {
  git -C author checkout --quiet main
  printf 'other change\n' > "author/$1"
  git -C author add "$1"
  git -C author commit --quiet -m concurrent-main
  git -C author push --quiet origin main
  newer=$(git -C author rev-parse HEAD)
}

scope_script="$(dirname "$merge_script")/merge-test-scope.sh"
git init --quiet --initial-branch=main "$tmp/docs-route"
(
  cd "$tmp/docs-route"
  mkdir -p docs/plans examples packages/agents/skills/example packages/cli/bin     packages/cli/tests packages/kernel/tests/check packages/language/tests     plugins/plugin-pi-judge/tests plugins/plugin-z3
  printf 'skill\n' > packages/agents/skills/example/SKILL.md
  printf 'CLI\n' > packages/cli/bin/verify.mjs
  printf 'CLI tests\n' > packages/cli/tests/verify.test.ts
  printf 'kernel tests\n' > packages/kernel/tests/check/model.test.ts
  printf 'shipped kernel tests\n' > packages/kernel/tests/examples.test.ts
  printf 'language tests\n' > packages/language/tests/semantics.test.ts
  printf 'judge tests\n' > plugins/plugin-pi-judge/tests/check.test.ts
  printf 'solver code\n' > plugins/plugin-z3/check.mjs
  printf '{}\n' > package-lock.json
  printf 'root documentation\n' > README.md
  printf 'retired plan\n' > docs/plans/old.md
  printf 'source\n' > source.ts
  git add .
  git commit --quiet -m initial
  docs_base=$(git rev-parse HEAD)

  check_route() {
    local expected=$1 tip
    git add -A
    git commit --quiet --allow-empty -m "$expected"
    tip=$(git rev-parse HEAD)
    [[ $(bash "$scope_script" "$docs_base" "$tip") == "$expected" ]]
    git reset --quiet --hard "$docs_base"
  }

  printf 'edited\n' >> README.md
  printf 'new plan\n' > docs/plans/new.md
  printf 'new example\n' > examples/example.md
  rm docs/plans/old.md
  check_route documentation

  printf 'edited\n' >> README.md
  printf 'code change\n' >> source.ts
  check_route full
  git mv source.ts docs/plans/code.md
  check_route full
  ln -s ../../source.ts docs/plans/link.md
  check_route full
  chmod +x README.md
  check_route full
  printf 'new instructions\n' > AGENTS.md
  check_route full
  printf 'new skill\n' >> packages/agents/skills/example/SKILL.md
  check_route agents
  printf 'changed\n' >> packages/cli/bin/verify.mjs
  printf 'changed\n' >> README.md
  check_route cli
  printf 'changed\n' >> packages/kernel/tests/check/model.test.ts
  printf 'changed\n' >> packages/cli/tests/verify.test.ts
  check_route 'cli-tests kernel-tests'
  printf 'changed\n' >> packages/language/tests/semantics.test.ts
  printf 'changed\n' >> plugins/plugin-pi-judge/tests/check.test.ts
  check_route 'judge-tests language-tests'
  printf 'changed\n' >> plugins/plugin-z3/check.mjs
  check_route model-engines
  printf 'changed\n' >> packages/kernel/tests/examples.test.ts
  check_route full
  printf 'changed\n' >> packages/cli/bin/verify.mjs
  printf 'changed\n' >> package-lock.json
  check_route full
  mkdir -p .github/workflows
  printf 'new workflow\n' > .github/workflows/new.yml
  check_route full
  printf 'out-of-policy document\n' > docs/other.md
  check_route full
  check_route none

  mkdir -p next/tools next/packages/example/tests
  printf '{}\n' > next/package-lock.json
  printf '{}\n' > next/packages/example/package.json
  printf 'candidate test\n' > next/packages/example/tests/check.test.ts
  printf '#!/bin/sh\n' > next/tools/test.sh
  chmod +x next/tools/test.sh
  ln -s ../source.ts next/link
  check_route next

  mkdir -p next
  printf 'candidate\n' > next/README.md
  printf 'legacy documentation\n' >> README.md
  check_route documentation

  mkdir -p next
  printf 'candidate\n' > next/README.md
  printf 'changed\n' >> packages/cli/tests/verify.test.ts
  check_route cli-tests

  mkdir -p next
  printf 'candidate\n' > next/README.md
  printf 'changed\n' >> package-lock.json
  check_route full

  mkdir -p next
  git mv source.ts next/source.ts
  check_route full

  git switch --quiet -c next-topic
  mkdir -p next
  printf 'candidate\n' > next/README.md
  git add next
  git commit --quiet -m next-topic
  next_head=$(git rev-parse HEAD)
  event_scope_script="$(dirname "$scope_script")/package-test-scope.sh"
  scoped_gate="$(dirname "$scope_script")/scoped-test-gate.sh"
  [[ $(bash "$event_scope_script" push "$docs_base" "" "$next_head") == $'base='"$docs_base"$'\nareas=next' ]]
  expect_failure 'Automatic test diff base is unavailable' bash "$event_scope_script" push 0000000000000000000000000000000000000000 "" "$next_head"

  git switch --quiet main
  printf 'base changed independently\n' >> source.ts
  git add source.ts
  git commit --quiet -m concurrent-base
  next_base=$(git rev-parse HEAD)
  git merge --quiet --no-ff next-topic -m pr-merge
  next_merge=$(git rev-parse HEAD)
  [[ $(bash "$event_scope_script" pull_request "$docs_base" "$next_head" "$next_merge") == $'base='"$next_base"$'\nareas=next' ]]
  expect_failure 'Unexpected PR merge head' bash "$event_scope_script" pull_request "" "$docs_base" "$next_merge"
  mkdir -p "$tmp/fail-legacy-tools"
  for tool in node npm; do
    printf '#!/bin/sh\nexit 99\n' > "$tmp/fail-legacy-tools/$tool"
    chmod +x "$tmp/fail-legacy-tools/$tool"
  done
  PATH="$tmp/fail-legacy-tools:$PATH" bash "$scoped_gate" "$next_base" "$next_merge" next
  expect_failure 'Usage' bash "$scope_script" bad "$next_base"
)
printf 'PASS: exact merge, PR and push routes isolate next and select only affected legacy scopes\n'

fixture success pass
prepare
checkout_candidate
fixture_test
publish
main_is "$candidate"
[[ $(git --git-dir="$remote" rev-list --parents -n1 refs/heads/main) == "$candidate $base $head" ]]
task_absent
printf 'PASS: published the exact tested candidate and atomically deleted the task branch\n'

fixture failed-test fail
prepare
checkout_candidate
if fixture_test; then
  publish
  printf 'Expected fixture test to fail\n' >&2
  exit 1
fi
main_is "$base"
printf 'PASS: test failure leaves main unchanged\n'

fixture conflict pass
advance_main shared
expect_failure 'resolve conflicts, push the new tip, and dispatch its new SHA' prepare
main_is "$newer"
[[ ! -e $bundle && $(remote_task) == "$head" ]]
printf 'PASS: conflicting changes leave main unchanged\n'

fixture stale-head pass
printf 'new task content\n' > author/new
git -C author add new
git -C author commit --quiet -m new-tip
git -C author push --quiet origin "$branch"
expect_failure 'Task SHA no longer matches' prepare
main_is "$base"
[[ ! -e $bundle ]]
printf 'PASS: stale task SHA leaves main unchanged\n'

fixture changed-policy pass
# Add a gate path to main after the dispatch commit.
git -C author checkout --quiet main
mkdir -p author/.github/scripts
printf 'new policy\n' > author/.github/scripts/test-gate.sh
git -C author add .github/scripts/test-gate.sh
git -C author commit --quiet -m changed-policy
git -C author push --quiet origin main
newer=$(git -C author rev-parse HEAD)
expect_failure 'Integration policy changed since dispatch' env GITHUB_SHA="$base" \
  bash -c 'cd prepare && bash "$@"' bash "$merge_script" prepare "$branch" "$head" "$request_id" "$bundle"
main_is "$newer"
[[ ! -e $bundle ]]
printf 'PASS: queued request fails closed when the integration policy changes\n'

fixture moved-main pass
prepare
checkout_candidate
# The test job started using the candidate; main changes before it finishes.
advance_main independent
fixture_test
expect_failure 'Main changed before publication' publish
main_is "$newer"
printf 'PASS: main advance during testing prevents stale publication\n'

fixture push-race pass
prepare
checkout_candidate
fixture_test
git -C author checkout --quiet main
printf 'racing change\n' > author/independent
git -C author add independent
git -C author commit --quiet -m racing-main
newer=$(git -C author rev-parse HEAD)
# Model a concurrent writer after the server advertised the old ref to push.
printf '#!/usr/bin/env bash\ngit -C %q push --quiet origin main\n' "$PWD/author" > publish/.git/hooks/pre-push
chmod +x publish/.git/hooks/pre-push
expect_failure 'cannot lock ref' publish
main_is "$newer"
[[ $(remote_task) == "$head" ]]
printf 'PASS: atomic push preserves task branch during a concurrent main update\n'

fixture task-push-race pass
prepare
checkout_candidate
fixture_test
git -C author commit --quiet --allow-empty -m racing-task
newer=$(git -C author rev-parse HEAD)
printf '#!/usr/bin/env bash\ngit -C %q push --quiet origin %q\n' "$PWD/author" "$branch" > publish/.git/hooks/pre-push
chmod +x publish/.git/hooks/pre-push
expect_failure 'cannot lock ref' publish
main_is "$base"
[[ $(remote_task) == "$newer" ]]
printf 'PASS: atomic push preserves main and newer task work during a concurrent task update\n'

setup_cleanup() {
  git clone --quiet origin.git primary
  task_worktree=$1 local_branch=$2
  git -C primary worktree add --quiet --no-track -b "$local_branch" "$task_worktree" "origin/$branch"
}
cleanup() { (cd primary && bash "$cleanup_script" "$@" "$branch" "$head" "$candidate" "$local_branch" "$task_worktree"); }

fixture cleanup-legacy pass
prepare
checkout_candidate
fixture_test
setup_cleanup "$PWD/primary/.agents/git-worktrees/fixture" "$branch"
git -C primary fetch --quiet "$bundle" refs/heads/integration-candidate
expect_failure 'not on origin/main' cleanup
[[ -d $task_worktree && $(remote_task) == "$head" ]]
printf 'PASS: cleanup preserves both refs before a confirmed merge\n'
publish
task_absent
printf 'uncommitted data\n' > "$task_worktree/new"
expect_failure 'Worktree has local changes' cleanup
[[ -f $task_worktree/new ]]
task_absent
rm -- "$task_worktree/new"
for flag in assume-unchanged skip-worktree; do
  git -C "$task_worktree" update-index "--$flag" shared
  printf 'hidden edit\n' > "$task_worktree/shared"
  expect_failure 'index has flags that can hide tracked changes' cleanup
  grep -qx 'hidden edit' "$task_worktree/shared"
  git -C "$task_worktree" update-index "--no-$flag" shared
  git -C "$task_worktree" restore -- shared
  task_absent
done
printf '/private-state/\n' >> primary/.git/info/exclude
mkdir "$task_worktree/private-state"
printf 'preserve this\n' > "$task_worktree/private-state/log"
expect_failure 'ignored files' cleanup
[[ -f $task_worktree/private-state/log ]]
task_absent
rm -- "$task_worktree/private-state/log"
rmdir "$task_worktree/private-state"
git -C primary worktree lock "$task_worktree"
expect_failure 'not an unlocked registered linked worktree' cleanup
[[ -d $task_worktree ]]
task_absent
git -C primary worktree unlock "$task_worktree"
git -C "$task_worktree" commit --quiet --allow-empty -m newer-local
expect_failure 'Worktree tip no longer matches' cleanup
[[ -d $task_worktree ]]
task_absent
git -C "$task_worktree" reset --quiet --hard "$head"
printf 'PASS: dirty, ignored, locked and advanced local worktrees are preserved\n'

git -C author commit --quiet --allow-empty -m newer-remote
git -C author push --quiet origin "$branch"
newer=$(git -C author rev-parse HEAD)
expect_failure 'Remote task branch still exists' cleanup
[[ -d $task_worktree && $(remote_task) == "$newer" ]]
printf 'PASS: cleanup protects a remote branch with a newer tip\n'
git -C author push --quiet --force-with-lease="refs/heads/$branch:$newer" origin ":refs/heads/$branch"
cleanup
[[ ! -e $task_worktree ]]
if git -C primary worktree list --porcelain | grep -Fx "worktree $task_worktree" || remote_task 2>/dev/null; then
  printf 'Expected worktree registration and remote branch to be absent\n' >&2
  exit 1
fi
main_is "$candidate"
[[ $(git -C primary rev-parse "refs/heads/$local_branch") == "$head" ]]
printf 'PASS: confirmed cleanup removes a legacy worktree and retains its local branch\n'

fixture cleanup-native pass
prepare
checkout_candidate
fixture_test
publish
# The remote and local names differ. To reproduce a checkout that already existed
# before publication, seed its local branch from the integrated task parent.
git clone --quiet origin.git primary
local_branch=worktree-fixture
task_worktree="$PWD/primary/.pi/worktrees/fixture with spaces"
git -C primary worktree add --quiet --no-track -b "$local_branch" "$task_worktree" "$head"
mkdir -p primary/.claude/worktrees
other_worktree="$PWD/primary/.claude/worktrees/other"
git -C primary worktree add --quiet --no-track -b worktree-other "$other_worktree" "$head"

expect_failure 'not an unlocked registered linked worktree' \
  bash -c 'cd primary && bash "$@"' bash "$cleanup_script" "$branch" "$head" "$candidate" worktree-other "$task_worktree"
expect_failure 'not an unlocked registered linked worktree' \
  bash -c 'cd primary && bash "$@"' bash "$cleanup_script" "$branch" "$head" "$candidate" worktree-other "$PWD/primary"
ln -s -- "$task_worktree" "$PWD/alias"
expect_failure 'not an unlocked registered linked worktree' \
  bash -c 'cd primary && bash "$@"' bash "$cleanup_script" "$branch" "$head" "$candidate" "$local_branch" "$PWD/alias"
expect_failure 'not an unlocked registered linked worktree' \
  bash -c 'cd primary && bash "$@"' bash "$cleanup_script" "$branch" "$head" "$candidate" "$local_branch" "$PWD/author"
expect_failure 'not an unlocked registered linked worktree' \
  bash -c 'cd "$1" && shift && bash "$@"' bash "$other_worktree" "$cleanup_script" "$branch" "$head" "$candidate" "$local_branch" "$task_worktree"
[[ -d $task_worktree && -d $other_worktree && -d author ]]
printf 'PASS: checkout and branch must match the registration in the primary repository\n'

printf '/state/\n' >> primary/.git/info/exclude
mkdir "$task_worktree/state"
printf 'preserve this\n' > "$task_worktree/state/log"
expect_failure 'ignored files' cleanup --verify-only
[[ -f $task_worktree/state/log ]]
rm -- "$task_worktree/state/log"
rmdir "$task_worktree/state"
cleanup --verify-only
[[ -d $task_worktree && -d $other_worktree ]]
cleanup
[[ ! -e $task_worktree && -d $other_worktree ]]
[[ $(git -C primary rev-parse "refs/heads/$local_branch") == "$head" ]]
printf 'PASS: verify-only checks native checkout without removing it; Git removal targets the same exact checkout\n'

sibling="$PWD/manual task"
git -C primary worktree add --quiet --no-track -b local/manual "$sibling" "$head"
task_worktree=$sibling local_branch=local/manual
cleanup
[[ ! -e $sibling && -d $other_worktree ]]
main_is "$candidate"
task_absent
printf 'PASS: safe cleanup works for a sibling checkout with a different local branch name\n'

branch=general/k03-run-a-complete-verification-request-through-th-0d7ecf07-d934-47aa-b566-8abd51dd953d
fixture agent-os-task pass
for invalid in general/k03 general/nested/k03-0d7ecf07-d934-47aa-b566-8abd51dd953d main; do
  expect_failure 'Invalid task branch' bash "$merge_script" prepare "$invalid" "$head" "$request_id" "$bundle"
  expect_failure 'Invalid remote task branch' bash "$cleanup_script" "$invalid" "$head" "$head" general/local "$PWD/unused"
done
prepare
checkout_candidate
fixture_test
setup_cleanup "$PWD/agent-os-worktree" "$branch"
publish
cleanup
main_is "$candidate"
[[ ! -e $task_worktree && $(git --git-dir="$remote" rev-list --parents -n1 refs/heads/main) == "$candidate $base $head" ]]
task_absent
printf 'PASS: integrated and cleaned a UUID-suffixed Agent OS branch using the exact tested commit\n'
