#!/usr/bin/env bash
set -euo pipefail

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)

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
