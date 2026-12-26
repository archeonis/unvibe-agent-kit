#!/usr/bin/env bash
set -euo pipefail

[[ $# == 3 && $2 =~ ^[0-9a-f]{40}$ && $3 =~ ^[0-9a-f]{40}$ ]] || {
  echo 'Usage: package-test-scope.sh EVENT BEFORE_OR_PR_HEAD CANDIDATE' >&2
  exit 1
}
[[ $(git rev-parse HEAD) == "$3" ]] || { echo 'Unexpected CI checkout' >&2; exit 1; }

case "$1" in
  pull_request)
    # GitHub tests the synthetic PR merge. Compare it to its actual first
    # parent, so concurrent main changes are outside the effective PR diff.
    [[ $(git rev-parse "$3^2") == "$2" ]] || { echo 'Unexpected PR merge head' >&2; exit 1; }
    base=$(git rev-parse --verify "$3^1")
    ;;
  push) base=$2 ;;
  *) echo 'Unsupported automatic test event' >&2; exit 1 ;;
esac
git cat-file -e "$base^{commit}" 2>/dev/null || {
  echo 'Automatic test diff base is unavailable' >&2
  exit 1
}
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
areas=$(bash "$script_dir/merge-test-scope.sh" "$base" "$3")
[[ -n "$areas" ]]
printf 'base=%s\nareas=%s\n' "$base" "$areas"
