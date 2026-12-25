#!/usr/bin/env bash
set -euo pipefail
if [[ -n "${JAVA_HOME_21_X64:-}" ]]; then export PATH="$JAVA_HOME_21_X64/bin:$PATH"; fi
mkdir -p "$RUNNER_TEMP/model-check-engines"
alloy="$RUNNER_TEMP/model-check-engines/alloy.jar"
tlc="$RUNNER_TEMP/model-check-engines/tla2tools.jar"
curl --fail --silent --show-error --location --retry 2 --max-time 60 -o "$alloy" \
  https://repo.maven.apache.org/maven2/org/alloytools/org.alloytools.alloy.dist/6.2.0/org.alloytools.alloy.dist-6.2.0.jar
curl --fail --silent --show-error --location --retry 2 --max-time 60 -o "$tlc" \
  https://github.com/tlaplus/tlaplus/releases/download/v1.8.0/tla2tools.jar
printf '%s  %s\n' \
  6037cbeee0e8423c1c468447ed10f5fcf2f2743a2ffc39cb1c81f2905c0fdb9d "$alloy" \
  9b36e67cd0e1200c7c9cb7cb33ee3b23ace9df55d15e90a9a939f04a5a771ea1 "$tlc" | sha256sum --check
printf 'UNVIBE_ALLOY_JAR=%s\nUNVIBE_TLC_JAR=%s\n' "$alloy" "$tlc" >> "$GITHUB_ENV"
if [[ -n "${JAVA_HOME_21_X64:-}" ]]; then printf '%s\n' "$JAVA_HOME_21_X64/bin" >> "$GITHUB_PATH"; fi
