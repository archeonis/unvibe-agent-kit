# Checking a dependency boundary on real source

Suppose the contract for this kit's packages forbids `language` from reaching `verification` through its TypeScript compilation dependencies; `verification` may depend on `language`. The ownership mapping comes from the workspace package roots. Ask the workspace's existing compiler for the files it actually loads for `language`, then check that no loaded file belongs to `verification`. This catches resolved references within the scope of the build configuration without a second resolver or a standalone graph service.

Run from this repository's root after installing the workspace dependencies:

```sh
set -eu
files=$(npm exec --offline -- tsc --project packages/language/tsconfig.build.json --listFilesOnly)
lang_root=$(cd packages/language/src && pwd -P)
verification_root=$(cd packages/verification && pwd -P)
printf '%s\n' "$files" | grep -q -F "$lang_root/" || {
  printf '%s\n' 'No language source was observed' >&2
  exit 1
}
if printf '%s\n' "$files" | grep -F "$verification_root/"; then
  printf '%s\n' 'Language compilation reaches verification' >&2
  exit 1
fi
```

This observation is the compiler's loaded-file closure, not a list of individual import edges. Use the same compiler's resolution trace to locate the importer if the assertion fails. Run the normal build to catch unresolved references; a compilation error is not conformance evidence. The check does not observe computed runtime loads or dependencies declared only in package manifests. If the contract also covers them, add checks that target those actual artifacts. A fixture importing `verification` can qualify the negative case, but the conformance run must still target the real `language` sources.
