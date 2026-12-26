#!/usr/bin/env bash
set -euo pipefail

[[ $# == 2 && $1 =~ ^[0-9a-f]{40}$ && $2 =~ ^[0-9a-f]{40}$ ]] || {
  echo 'Usage: merge-test-scope.sh BASE CANDIDATE' >&2
  exit 1
}

# Classify the effective merge diff. Treat renames as separate removal and
# addition so each path must qualify on its own. Read raw modes and NUL-delimited
# paths from Git without invoking candidate helpers.
changes=$(mktemp)
trap 'rm -f -- "$changes"' EXIT
git diff-tree --no-commit-id --raw -r -z --no-renames "$1" "$2" -- > "$changes"

document_path='^(docs/plans/[A-Za-z0-9][A-Za-z0-9._-]*\.md|examples/([A-Za-z0-9][A-Za-z0-9._-]*/)*[A-Za-z0-9][A-Za-z0-9._-]*\.md|README\.md|PUBLISHING\.md|REFINEMENT-VERIFIER-CONTRACT\.md)$'
declare -A areas=()
has_legacy_changes=false
has_next_changes=false

while IFS= read -r -d '' header; do
  IFS= read -r -d '' path || { echo 'Missing path in merge diff' >&2; exit 1; }
  # This namespace is isolated regardless of file type or mode. An
  # independently changed legacy path still selects its own gate.
  if [[ $path == next || $path == next/* ]]; then
    has_next_changes=true
    continue
  fi
  has_legacy_changes=true
  read -r old_mode new_mode _ _ status <<< "$header"
  case "$old_mode $new_mode $status" in
    ':000000 100644 A'|':100644 100644 M'|':100644 000000 D') ;;
    *) echo full; exit 0 ;;
  esac
  if [[ $path =~ $document_path ]]; then
    continue
  fi
  case "$path" in
    packages/cli/bin/*.mjs) areas[cli]=1 ;;
    packages/cli/tests/*.test.ts) areas[cli-tests]=1 ;;
    packages/language/tests/*.test.ts) areas[language-tests]=1 ;;
    packages/kernel/tests/examples.test.ts|packages/kernel/tests/challenge.test.ts)
      # These test sources are also shipped in the kernel tarball.
      echo full; exit 0 ;;
    packages/kernel/tests/*.test.ts) areas[kernel-tests]=1 ;;
    plugins/plugin-pi-judge/tests/*.test.ts) areas[judge-tests]=1 ;;
    plugins/plugin-alloy/*.mjs|plugins/plugin-tlc/*.mjs|plugins/plugin-z3/*.mjs)
      areas[model-engines]=1 ;;
    packages/agents/README.md|packages/agents/agent-definitions/*.md|packages/agents/skills/*.md|packages/agents/runtime/*.md|packages/agents/runtime/*.toml)
      areas[agents]=1 ;;
    *) echo full; exit 0 ;;
  esac
done < "$changes"

if ! "$has_legacy_changes"; then
  if "$has_next_changes"; then
    echo next
  else
    echo none
  fi
elif [[ ${#areas[@]} == 0 ]]; then
  echo documentation
else
  printf '%s\n' "${!areas[@]}" | LC_ALL=C sort | paste -sd ' ' -
fi
