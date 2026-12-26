#!/usr/bin/env bash
set -euo pipefail

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
[[ $# == 3 ]] || { echo 'Usage: scoped-test-gate.sh BASE CANDIDATE AREAS' >&2; exit 1; }
[[ $(git rev-parse HEAD) == "$2" ]]
[[ $(bash "$script_dir/merge-test-scope.sh" "$1" "$2") == "$3" ]]

git diff --check "$1" "$2" --
if [[ $3 == next || $3 == none ]]; then
  exit
fi
node "$script_dir/check-test-inventory.mjs"
if [[ $3 == documentation ]]; then
  exit
fi

read -r -a areas <<< "$3"
declare -A selected=()
for area in "${areas[@]}"; do
  case "$area" in
    agents|cli|cli-tests|judge-tests|kernel-tests|language-tests|model-engines) selected["$area"]=1 ;;
    *) echo "Invalid scoped test area: $area" >&2; exit 1 ;;
  esac
done
[[ ${#selected[@]} -gt 0 ]]

npm ci --no-audit --no-fund
npm run build
git diff --exit-code HEAD

if [[ -v selected[language-tests] ]]; then
  npm test -w @archeonis/unvibe-language
fi
if [[ -v selected[kernel-tests] ]]; then
  npm test -w @archeonis/unvibe-kernel
fi
if [[ -v selected[judge-tests] ]]; then
  npm test -w @archeonis/unvibe-plugin-pi-judge
fi
if [[ -v selected[agents] ]]; then
  npm run validate
  npm run pack:check
  npm run test:pack:codex
fi
if [[ -v selected[cli] || -v selected[cli-tests] ]]; then
  npm test -w @archeonis/unvibe-cli
fi
if [[ -v selected[cli] ]]; then
  npm run test:scenarios
fi
if [[ -v selected[cli] || -v selected[model-engines] ]]; then
  bash "$script_dir/consumer-test-gate.sh"
fi
