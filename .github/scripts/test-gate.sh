#!/usr/bin/env bash
set -euo pipefail

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
log_dir="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
node "$script_dir/check-test-inventory.mjs"
bash "$script_dir/test-merge.sh" "$PWD/.github/scripts/merge-to-main.sh" "$PWD/.github/scripts/cleanup-task.sh"
npm ci --no-audit --no-fund
npm run check:unvibe-parser -w @archeonis/unvibe-language
npm run build
git diff --exit-code HEAD
node scripts/audit-semantics.mjs --strict > "$log_dir/unvibe-formation.tsv"
npm test | tee "$log_dir/unvibe-workspace-tests.log"
node scripts/audit-test-run.mjs "$log_dir/unvibe-workspace-tests.log"
npm run pack:check

# The offline consumer needs registry metadata in addition to the cached tarballs.
npm run prepare:pack-cache
if [[ -n ${GITHUB_ACTIONS:-} ]]; then
  bash "$script_dir/prepare-model-engines.sh"
  export UNVIBE_ALLOY_JAR="$RUNNER_TEMP/model-check-engines/alloy.jar"
  export UNVIBE_TLC_JAR="$RUNNER_TEMP/model-check-engines/tla2tools.jar"
  if [[ -n ${JAVA_HOME_21_X64:-} ]]; then export PATH="$JAVA_HOME_21_X64/bin:$PATH"; fi
else
  : "${UNVIBE_ALLOY_JAR:?Set this to the Alloy JAR for the full gate}"
  : "${UNVIBE_TLC_JAR:?Set this to the TLC JAR for the full gate}"
fi
npm run test:pack
npm run test:pack:codex
