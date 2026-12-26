#!/usr/bin/env bash
set -euo pipefail

[[ $# == 4 && $4 =~ ^[0-9a-f]{40}$ ]] || {
  echo 'Usage: package-test-scope.sh EVENT PUSH_BEFORE PR_HEAD CANDIDATE' >&2
  exit 1
}
[[ $(git rev-parse HEAD) == "$4" ]] || { echo 'Unexpected CI checkout' >&2; exit 1; }

case "$1" in
  pull_request)
    # GitHub tests the synthetic PR merge. Compare it to its actual first
    # parent, so concurrent main changes are outside the effective PR diff.
    [[ $3 =~ ^[0-9a-f]{40}$ && $(git rev-parse "$4^2") == "$3" ]] || { echo 'Unexpected PR merge head' >&2; exit 1; }
    base=$(git rev-parse --verify "$4^1")
    ;;
  push) base=$2 ;;
  *) echo 'Unsupported automatic test event' >&2; exit 1 ;;
esac
[[ $base =~ ^[0-9a-f]{40}$ ]] && git cat-file -e "$base^{commit}" 2>/dev/null || {
  echo 'Automatic test diff base is unavailable' >&2
  exit 1
}
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
areas=$(bash "$script_dir/merge-test-scope.sh" "$base" "$4")
[[ -n "$areas" ]]
printf 'base=%s\nareas=%s\n' "$base" "$areas"
