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

Pi 1.10.0 offline native RPC discovered all six shared skills. For native agent
discovery, `pi-subagents@0.90.0` was installed from the npm cache with scripts
disabled, then both the extension and `packages/agents` were registered via
`pi install` in an isolated `PI_CODING_AGENT_DIR`. In a clean project, the
offline RPC slash command `/subagents unvibe-discovery-smoke-no-such-agent`
returned these entries from its available-agent catalog:

```text
- unvibe-assessor (package)
- unvibe-implementer (package)
- unvibe-verifier (package)
```

Claude Code 2.1.334 resolved six skills and three native agents and passed
local plugin validation (author warning, catalog license/icon warnings).
Claude also validated and registered the real marketplace manifest from the
local checkout. In an isolated `CLAUDE_CONFIG_DIR`, a temporary copy of that
manifest pointed to the unpacked agent npm tarball via a relative folder
instead of the registry; `claude plugin install unvibe@archeonis` installed
version 0.2.0 and `claude plugin list` reported it enabled. The installed npm
README points to `archeonis/unvibe-agent-kit` for the eventual published route.
A subsequent Claude Code 2.1.334 session (no `--plugin-dir`) reported the
installed `unvibe@archeonis` 0.2.0 in its `system/init` stream event, with all
six `unvibe:` skills and the assessor, implementer and verifier agents. The
session used a dummy key and a closed loopback endpoint to prevent a model
turn. Remote GitHub/npm installation, live model turns, and non-Linux platforms
were not tested.

## P2 scope — LANG-06, CHECK-06

The boundary regression and the installed consumer fixture previously repeated
manual projections for the same integer upper-bound fragment. They now reuse
`evaluateIntegerMembership` while keeping the expected boundary answer
independent. Conformance cases distinguish `<` from `<=` one step below, at,
and one step above zero and signed bounds beyond `Number.MAX_SAFE_INTEGER`.
Unsupported constructs return a typed result instead of a membership answer.

The explicit `challenge` example distinguishes the valid `self <= 5` alternate
from `self < 5` at input `5`; `self < 4` survives that input. It also checks a
wrong oracle, invalid baselines and alternates, incomparable declaration kind,
and exceptions at each observation phase. The baseline file stays unchanged.
Neither the evaluator nor a single challenge establishes coverage or proof.

## Final workspace verification

A clean offline `npm ci` on Node.js 26.15.0 / npm 11.21.3 was followed by
183 passing language tests and 16 passing check tests. Both test-inclusive
TypeScript projects passed `tsc --noEmit`; parser regeneration and the 43-file
agent publication allowlist passed. The clean three-tarball consumer passed
again with the final evaluator and challenge exercised through installed public
exports. The consumer also passed with an initially empty npm cache using the
pinned local `antlr4ng@3.0.16` tarball. The installed `/legacy` migration smoke
executes valid managed baseline and alternate runs: it checks the v4 invocation,
oracle and claim diagnostics, including the alternate's exact scoped mismatch
and absence of realization execution. The CLI and standalone check fixture
assert a parser EOF error, and the latter additionally checks the typed
`SpecificationSyntaxError` cause. A separate syntactically valid fixture must
fail with `Unknown declaration ["Unresolved","Missing"]`, not a parser error.
The installed language README lists the supported static checks directly.
The consumer copied the shipped example and challenge sources out of
`node_modules` and ran all seven tests with `fast-check@4.11.0` as a demo-only
installation. Nothing was published to npm.
