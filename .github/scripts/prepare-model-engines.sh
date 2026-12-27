#!/usr/bin/env bash
set -euo pipefail
if [[ -n "${JAVA_HOME_21_X64:-}" ]]; then export PATH="$JAVA_HOME_21_X64/bin:$PATH"; fi
mkdir -p "$RUNNER_TEMP/model-check-engines"
alloy="$RUNNER_TEMP/model-check-engines/alloy.jar"
tlc="$RUNNER_TEMP/model-check-engines/tla2tools.jar"
curl --fail --silent --show-error --location --retry 2 --max-time 60 -o "$alloy" \
  https://repo.maven.apache.org/maven2/org/alloytools/org.alloytools.alloy.dist/6.2.0/org.alloytools.alloy.dist-6.2.0.jar
curl --fail --silent --show-error --location --retry 2 --max-time 60 -o "$tlc" \
  --header 'Accept: application/octet-stream' \
  'https://api.github.com/repos/tlaplus/tlaplus/releases/assets/949717512?download=1'
printf '%s  %s\n' \
  6037cbeee0e8423c1c468447ed10f5fcf2f2743a2ffc39cb1c81f2905c0fdb9d "$alloy" \
  660e7b331afbf57249801377f8352d12d953c838bf94e1dedd6b4c42bc6766c8 "$tlc" | sha256sum --check
printf 'UNVIBE_ALLOY_JAR=%s\nUNVIBE_TLC_JAR=%s\n' "$alloy" "$tlc" >> "$GITHUB_ENV"
if [[ -n "${JAVA_HOME_21_X64:-}" ]]; then printf '%s\n' "$JAVA_HOME_21_X64/bin" >> "$GITHUB_PATH"; fi
