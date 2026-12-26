#!/usr/bin/env bash
set -euo pipefail

[[ $# == 2 && $1 =~ ^[0-9a-f]{40}$ && $2 =~ ^[0-9a-f]{40}$ ]] || {
  echo 'Usage: documentation-merge.sh BASE CANDIDATE' >&2
  exit 1
}

# Classify the effective merge diff. Treat renames as separate removal and
# addition so each path must qualify on its own. Read raw modes and NUL-delimited
# paths from Git without invoking candidate helpers.
changes=$(mktemp)
trap 'rm -f -- "$changes"' EXIT
git diff-tree --no-commit-id --raw -r -z --no-renames "$1" "$2" -- > "$changes"

document_path='^(docs/plans/[A-Za-z0-9][A-Za-z0-9._-]*\.md|examples/([A-Za-z0-9][A-Za-z0-9._-]*/)*[A-Za-z0-9][A-Za-z0-9._-]*\.md|README\.md|PUBLISHING\.md|REFINEMENT-VERIFIER-CONTRACT\.md)$'
found=false
while IFS= read -r -d '' header; do
  IFS= read -r -d '' path || { echo 'Missing path in merge diff' >&2; exit 1; }
  read -r old_mode new_mode _ _ status <<< "$header"
  case "$old_mode $new_mode $status" in
    ':000000 100644 A'|':100644 100644 M'|':100644 000000 D') ;;
    *) echo full; exit 0 ;;
  esac
  if [[ ! $path =~ $document_path ]]; then
    echo full
    exit 0
  fi
  found=true
done < "$changes"

if "$found"; then
  echo documentation
else
  echo full
fi
