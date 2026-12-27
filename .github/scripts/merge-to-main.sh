#!/usr/bin/env bash
set -euo pipefail

fail() { printf '%s\n' "$*" >&2; exit 1; }
sha_ok() { [[ $1 =~ ^[0-9a-f]{40}$ ]]; }
resolve() { git rev-parse --verify "$1^{commit}"; }
remote_tip() {
  local record
  record=$(git ls-remote --exit-code origin "$1") || fail "Missing remote ref: $1"
  printf '%s\n' "${record%%$'\t'*}"
}
report() {
  printf '%s=%s\n' "$1" "$2"
  if [[ -n ${GITHUB_OUTPUT:-} ]]; then
    printf '%s=%s\n' "$1" "$2" >> "$GITHUB_OUTPUT"
  fi
}
import_bundle() {
  git fetch --no-tags "$1" refs/heads/integration-candidate >&2
  resolve FETCH_HEAD
}
validate_request() {
  local local_task='[a-z0-9]+(-[a-z0-9]+)*'
  local task_uuid='[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}'
  [[ ($1 =~ ^task/$local_task$ && ${#1} -le 53) ||
     ($1 =~ ^$local_task/$local_task-$task_uuid(-r[0-9]{1,16})?$ && ${#1} -le 145) ]] || fail 'Invalid task branch'
  sha_ok "$2" || fail 'Invalid task SHA'
  [[ $3 =~ ^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$ ]] || fail 'Invalid request ID'
}

case ${1:-} in
  prepare)
    [[ $# == 5 ]] || fail 'Usage: prepare BRANCH SHA REQUEST_ID BUNDLE'
    validate_request "$2" "$3" "$4"
    git fetch --no-tags origin refs/heads/main:refs/remotes/origin/integration-base \
      "refs/heads/$2:refs/remotes/origin/integration-head"
    base=$(resolve refs/remotes/origin/integration-base)
    head=$(resolve refs/remotes/origin/integration-head)
    if [[ -n ${GITHUB_SHA:-} ]] && ! git diff --quiet "$GITHUB_SHA" "$base" -- \
      .github/workflows/merge-to-main.yml .github/scripts/; then
      fail 'Integration policy changed since dispatch; submit a fresh request'
    fi
    [[ $head == "$3" ]] || fail 'Task SHA no longer matches the remote tip'
    if git merge-base --is-ancestor "$head" "$base"; then
      fail 'Task SHA is already integrated'
    fi
    # Build the candidate without checking out task files in the prepare job.
    if merge_result=$(git merge-tree --write-tree "$base" "$head"); then
      tree=${merge_result%%$'\n'*}
    else
      status=$?
      if [[ $status == 1 ]]; then
        printf '%s\n' "$merge_result" >&2
        fail 'Merge CONFLICT; merge origin/main into the task branch, resolve conflicts, push the new tip, and dispatch its new SHA'
      fi
      fail "Unable to build the merge candidate (git merge-tree exited $status)"
    fi
    candidate=$(git -c user.name='Trunk integration' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
      -c commit.gpgSign=false commit-tree "$tree" -p "$base" -p "$head" -m "Merge $2 (request $4)")
    git update-ref refs/heads/integration-candidate "$candidate"
    git bundle create "$5" refs/heads/integration-candidate
    report base "$base"
    report candidate "$candidate"
    ;;
  checkout-candidate)
    [[ $# == 4 ]] || fail 'Usage: checkout-candidate BUNDLE CANDIDATE DIRECTORY'
    sha_ok "$3" || fail 'Invalid candidate SHA'
    mkdir -- "$4"
    cd -- "$4"
    git init --quiet
    candidate=$(import_bundle "$2")
    [[ $candidate == "$3" ]] || fail 'Bundle does not match prepared candidate'
    git -c advice.detachedHead=false checkout --detach "$candidate"
    report tested_candidate "$candidate"
    ;;
  publish)
    [[ $# == 7 ]] || fail 'Usage: publish BUNDLE BASE HEAD CANDIDATE BRANCH REQUEST_ID'
    validate_request "$6" "$4" "$7"
    sha_ok "$3" && sha_ok "$5" || fail 'Invalid base or candidate SHA'
    candidate=$(import_bundle "$2")
    [[ $candidate == "$5" ]] || fail 'Bundle does not match tested candidate'
    [[ $(git rev-list --parents -n 1 "$candidate") == "$candidate $3 $4" ]] || fail 'Unexpected merge parents'
    [[ $(remote_tip "refs/heads/$6") == "$4" ]] || fail 'Task SHA changed before publication'
    [[ $(remote_tip refs/heads/main) == "$3" ]] || fail 'Main changed before publication'
    if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then
      printf 'Request: `%s`\n\nTask: `%s`\n\nTested candidate before push: `%s`\n\n' \
        "$7" "$4" "$candidate" >> "$GITHUB_STEP_SUMMARY"
    fi
    # Git omits an already-up-to-date ref from the push, including its lease.
    # Require both updates in the pre-push plan before relying on server-side CAS.
    task_ref="refs/heads/$6"
    hooks=$(mktemp -d)
    trap 'rm -rf -- "$hooks"' EXIT
    cat > "$hooks/pre-push" <<'HOOK'
#!/usr/bin/env bash
set -euo pipefail
main=0 task=0
while read -r local_ref new remote_ref old; do
  case $remote_ref in
    refs/heads/main)
      [[ $new == "$EXPECT_CANDIDATE" && $old == "$EXPECT_BASE" ]]
      main=1 ;;
    "$EXPECT_TASK_REF")
      [[ $new == 0000000000000000000000000000000000000000 && $old == "$EXPECT_TASK_SHA" ]]
      task=1 ;;
    *) exit 1 ;;
  esac
done
if [[ $main != 1 || $task != 1 ]]; then
  printf 'Atomic publication requires both ref updates\n' >&2
  exit 1
fi
# Retain the checkout's existing pre-push hook, if configured.
if [[ -x $ORIGINAL_PRE_PUSH ]]; then
  printf '%s %s %s %s\n' "$EXPECT_CANDIDATE" "$EXPECT_CANDIDATE" refs/heads/main "$EXPECT_BASE" \
    '(delete)' 0000000000000000000000000000000000000000 "$EXPECT_TASK_REF" "$EXPECT_TASK_SHA" |
    env -u GIT_CONFIG_PARAMETERS "$ORIGINAL_PRE_PUSH" "$@"
fi
HOOK
    chmod +x "$hooks/pre-push"
    EXPECT_CANDIDATE="$candidate" EXPECT_BASE="$3" EXPECT_TASK_REF="$task_ref" EXPECT_TASK_SHA="$4" \
      ORIGINAL_PRE_PUSH="$(git rev-parse --git-path hooks/pre-push)" \
      git -c "core.hooksPath=$hooks" push --atomic --force-with-lease="refs/heads/main:$3" \
      --force-with-lease="$task_ref:$4" origin "$candidate:refs/heads/main" ":$task_ref"
    report published "$candidate"
    if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then
      printf 'Request: `%s`\n\nBase: `%s`\n\nTask: `%s`\n\nTested and published: `%s`\n' \
        "$7" "$3" "$4" "$candidate" >> "$GITHUB_STEP_SUMMARY"
    fi
    ;;
  *) fail 'Expected prepare, checkout-candidate or publish' ;;
esac
