# Standalone package verification

## Transfer baseline and P0/P1

On Node.js 26.15.0 / npm 11.21.3, the destination's original `a1f6562` passed
`npm test` and `npm run pack:check`. The transfer is based on `db5ffb4`, which
only adds a local Pi state ignore. The earlier implementation came from the
HostProject task worktree (`62c4d17`, `3d9e14c`, and the CHECK-04/05 working diff);
no source-worktree checkout, dependency, or artifact is needed to build this
repository. Upstream consumer files and published packages were not changed.

| Plan tasks | Destination evidence |
| --- | --- |
| F-01, LANG-01, CHECK-01 | Destination baseline above; the parser, static-link and standalone check characterization suites are preserved. |
| LANG-02, CHECK-02/03/07 | Separate npm manifests, public CLI, callback and observation tests, and five executable examples including red/green regression and metric cases. |
| LANG-03/04/05 | Explicit module and entry selection, visibility and satisfaction-attachment tests; parser regeneration matched exactly, and all three packaged grammar copies match. |
| CHECK-04/05 | Tests cover root order, module source maps, invalid entries, ambiguity, declaration IDs, and reports without private observation values. No runtime reports are emitted for unexecuted checks. |
| REL-01/02 | Clean offline workspace install; 181 language and 14 check tests; 43-file agent package allowlist; clean offline install of all three tarballs with CLI parse/link rejection, ordinary callbacks, and an expected realization mismatch. No npm publish. |

Canonical v6.25 grammar SHA-256:
`b27950503e5546df64d9c4bd2b10d89db8dd8cf74b810bf377d9f606633275fa`.
Project-side check retains its language re-export and `./Unvibe.g4`; managed
users can opt in to `./legacy`. The former repository's `@archeonis/unvibe-core`
is not part of this destination and its compatibility export remains there.

Pi 1.10.0 offline native RPC discovered all six shared skills. Claude Code
2.1.334 resolved six skills and three native agents and passed local plugin
validation (author warning, catalog license/icon warnings). The catalog, live
model turns, Pi's third-party `pi-subagents` runtime and non-Linux platforms were
not tested. Generated Pi specialist profile content and the package manifest
were validated without installing that extension.
