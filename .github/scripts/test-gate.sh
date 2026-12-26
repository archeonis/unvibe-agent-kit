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

bash "$script_dir/consumer-test-gate.sh"
npm run test:pack:codex
