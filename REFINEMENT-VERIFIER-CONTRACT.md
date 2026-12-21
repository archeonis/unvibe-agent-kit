# Refinement verifier contract and migration inventory

Normative companion to [the implementation plan](REFINEMENT-VERIFIER-IMPLEMENTATION-PLAN.md), including the confirmed specification-only and ArchUnitTS clarifications. Task 01 fixes interfaces and acceptance scenarios, not implementation.

## Declarations and plan

A trusted binding module exports a default named map via `defineRefinements`. Each key identifies exactly one obligation. `refinement(claim, subject, { verifiers, require })` creates an implementation obligation; `specificationObligation(claim, { verifiers, require })` creates one explicitly named specification-only obligation. `specification(entry).claim(qualifiedName)` resolves through the canonical Language loader; declaration formation is a prerequisite, never a discovery source for obligations. No automatic consistency or annotation-review obligation is emitted. A named semantic verifier takes a judgment, point arguments and optional scope; its evidence applies only to that selected model judgment. A qualitative verifier takes requirements from the named claim and reports assessment, not proof.

Paths resolve relative to the binding module for authoring and normalize to project-relative paths for identity; reject ambiguous, duplicate or out-of-project identities. Subject kinds are a tracked file/export executable, a tracked source/declaration selector (including erased TS types), a source-file selection, or a pinned build designation. Callable shorthand, if exposed, must carry explicit tracked export provenance; a bare function value is not a subject identity. Selector resolution covers local declarations and explicitly named local re-exports, including NodeNext source extension substitution; it does not infer a subject through `export *` or search package dependencies. It identifies sources without importing the executable. Validation resolves claims and selectors before running verifiers. Discovery order must not affect plan order. `--list` runs no verifier or acquisition; trusted binding imports may execute top-level code.

An obligation ID is the tuple `(relative binding module, binding key, qualified claim ID)`; a check ID appends the local verifier key. The obligation exists even when its verifier map is empty. The `require` keys must be distinct and refer to declared verifiers. With no explicit `require`, all declared verifiers are required. `requireBasis` can name the exact required evidence basis per required verifier; it cannot bind optional or unknown verifier keys. A binding with no required verifiers cannot be accepted by optional evidence alone. No reviewers or approval records are needed.

## Verifier and state

A verifier exposes a data descriptor and a `verify` function. Its descriptor identifies supported subject kinds, optional canonical claim IDs and permitted evidence bases, a stable identity/version, tracked project-relative inputs, and JSON-compatible run settings. The function receives an immutable resolved request, without other verifier instances. Returned evidence details must be JSON-compatible data, not callbacks or live objects. The kernel selects, fingerprints, executes, and applies acceptance policy; tools supply observations, not the governing requirement. Verdicts are `passed`, `refuted`, `inconclusive`, `invalid`, and `execution-fault`. Evidence basis is independent of verdict: selected specification judgment, empirical execution, scoped exhaustive execution, static check on enumerated files, qualitative assessment, or none. Preserve narrower native-test provenance and original artifact verdict/receipts. A check must not claim strength beyond its admitted capability and observations. A current admissible refutation prevents acceptance even if a separate verifier passed. Required checks must pass at the configured evidence strength; zero checks is open. Qualitative and empirical passes do not meet an exhaustive execution requirement.

The sole persisted workflow state is `unvibe-verification.lock.json`, schema `unvibe-verification-v1`. Its records are keyed by check ID and carry fingerprints, verdict, basis and evidence from the latest attempt. `not-run` means no record; `current` means all fingerprints agree; `stale` means a recorded result no longer matches. Neither `not-run` nor `stale` satisfies a required check. Fingerprints cover linked source bytes and their resolved import identities, the resolved subject set, the binding module and observed project-local imports, tool and adapter identity, run settings and verifier-declared support inputs. Project-local ESM imports observed when loading a binding must use explicit relative paths, absolute paths or `file:` URLs inside the project; a non-explicit resolution to a local source is unsupported and rejected. These reference forms share the same filesystem resolution and freshness check. The binding module is a shared executable input: changes to its bytes may affect every check it defines, including a change to an apparently unrelated local helper. Independent verifier settings should be tracked separately from shared executable configuration when narrow invalidation is required. The current plan alone determines visibility. A valid subject selector whose files are unavailable stays in the inventory but cannot run or satisfy a required check. A missing file, non-directory parent, or non-regular input does not by itself block an independent selected check. Invalid binding declarations and out-of-project paths are still rejected. A filtered run preserves unrelated records; a rejected conflicting write or tracked drift leaves existing bytes unchanged. Legacy schema or review records are not imported as accepted evidence.

## Static claim fragment and fixture inputs

Use a formed, zero-argument `: point` declaration returning the exact record described below. Translation reads the canonical point, not source text or inferred prose. Reject extra or missing fields, wrong values, unsupported syntax in the evaluated result or unresolved file coverage rather than partially accepting. No production architecture rules are added.

```uv
module StaticFixture
  type DependencyRule = product kind:String, from:String, forbidden:String end product end type
  type LayerBoundaries: point DependencyRule =
    record kind:"forbid-dependency", from:"src/ledger/**", forbidden:"src/http/**" end record
  end type
  type ConstructRule = product kind:String, construct:String end product end type
  type NoDebugger: point ConstructRule =
    record kind:"forbid-construct", construct:"debugger" end record
  end type
  type ImportRule = product kind:String, construct:String, specifier:String end product end type
  type NoHttpImport: point ImportRule =
    record kind:"forbid-construct", construct:"import", specifier:"./http.ts" end record
  end type
end module
```

Dependency rule: inspect direct, statically resolvable local imports/re-exports in the resolved file set; the source and resolved destination paths use project-relative matching. Allowed fixture: `src/ledger/post.ts` imports `src/domain/amount.ts`; forbidden fixture: it imports `src/http/client.ts`. Changing only `forbidden` to `src/domain/**` reverses those verdicts. If a necessary edge or file cannot be accounted for, do not pass. Lint rule: `export const balance = 1;` passes and `debugger; export const balance = 1;` produces a file-specific violation. A spec-only change to an unsupported construct yields inconclusive, not success. On the same two files, replace the `NoDebugger` body and result descriptor with those of `NoHttpImport` while retaining the selected name. Both files now pass because neither imports `./http.ts`; a third file importing `./http.ts` must fail the derived import check. No handwritten duplicate rule or repository lint config determines either verdict.

Generated property and model checks use the selected executable's explicit ESM graph. Declare project-local runtime helpers outside the selected subject and discovered binding edges in verifier `inputs`, using their requested paths (or matching patterns), including lazy driver imports. Undeclared project-local dependencies, substituted export paths, URL-observing `import.meta` in executed subject modules, and local CommonJS loading through ESM or `createRequire` are outside the generated execution fragment and do not supply empirical evidence. Explicit application query strings are retained for supported modules; the generation marker itself is not a user-facing configuration option. A point counterexample is reported as replayable only after observing the same violation on the same input from a fresh module generation. These checks assume trusted project code and are not an execution sandbox.

An adapter may provide a read-only `snapshotInputs` observation when file globs cannot represent the verifier's relevant inputs. The state compares that observation before execution and again before committing, without running the verifier to list state. The ArchUnitTS adapter uses this hook to re-resolve the selected relative static imports and re-exports, including a change from a usable target to an unresolved or unselected target. It does not recursively track unrelated project sources. It stages the selected graph under neutral file names and maps graph evidence back to project paths; accepted static evidence records both adapter and tool identities.

Derived lint uses `oxlint({ executable })` with an explicit, trusted Oxlint installation. The adapter translates the selected construct to an isolated configuration and stages only the bound sources. Repository lint settings and ignore files are not inputs; inline overrides, unsupported claims or tool versions, and missing or inconsistent file, rule or diagnostic evidence cannot produce a pass. The import claim compares ordinary static ECMAScript import literals exactly, without trimming; import-equals, dynamic imports and module re-exports yield inconclusive for that claim. Derived runs disable all Oxlint ignore sources, including when the staging directory is inside the project. Tool reports must be valid JSON without duplicate object keys. The state observes the selected executable's canonical path, bytes and permission bits without launching it; a launcher with external dependencies remains part of the trusted tool installation.

A Pi judge uses `piJudge({ model: { provider, id, endpoint }, runtime, revision, authorize })` with an explicitly configured Pi SDK 1.10.0 `ModelRuntime`. The provider and ID must select a concrete catalog chat model; virtual selections are unsupported. Supply the approved effective endpoint as a credential-free URL and keep credentials in the runtime. Authorization receives the bounded immutable capture and that destination. The supported transport is the pinned Pi OpenAI Responses transport, with a trusted runtime and provider installation. Other provider/API combinations, including Azure, are rejected before material dispatch. Before each transport start the adapter checks the prepared model and endpoint and the run's cancellation signal. Its HTTP request hook permits only the approved endpoint's `/responses` request URL and disables redirects. Only a normally completed terminal assistant response can supply qualitative evidence. For prompts beyond the inline limit, the session exposes only `read_judge_material`, which reads bounded code-point ranges from the captured material by exact ID. The reader does not access the workspace. A qualifying persisted judgment must confirm its capture matches the bounded pre-run observation; the state checks the observation again before replacing the lock.

`pinnedArtifact({ runtime, registration, request, inputs })` adapts the canonical pinned runtime to a `pinned` source/export binding. The selected model, claim and source/export must match the registration and trusted build. The state observes the runtime snapshot without acquisition, and execution must corroborate it; pinned input drift never commits a new result. A sample's `not-falsified` becomes `inconclusive/empirical`, a scoped complete success becomes `passed/exhaustive`, and refutation, incompleteness, invalidity and execution faults remain distinct. The original runtime status, receipt identities, portable point observations and coverage evidence are kept in result detail. The Node workers execute trusted pinned artifacts, not arbitrary untrusted code in a sandbox.

## Fixture inventory

| Verifier | Positive | Negative / nonpassing |
|---|---|---|
| Semantic | Selected true initial-state invariant with explicit inputs | False invariant, malformed model; never emits implementation evidence |
| Examples | Sync and async withdrawal points derive `8 − 3 = 5` from `.uv` | Wrong result `11`; empty or unadmitted examples; spec-only change changes oracle |
| Native node:test | Explicit selected case really runs and passes | Assertion violation, absent/duplicate/skipped case, harness fault |
| Property | Generated admitted withdrawal samples against canonical point oracle | Wrong return shrinks to replayable case; unsupported generation is inconclusive |
| Model-based | Real wallet reset and visible multi-step trace against selected LTS | Illegal transition with replay seed/path; absent observation cannot pass |
| ArchUnitTS | Allowed direct dependency above | Forbidden dependency; unsupported claim or incomplete input graph cannot pass |
| Lint | Clean file on supported Oxlint binary | Named diagnostic, omitted file, invalid diagnostics/tool failure |
| Judge/Pi | Named qualitative spec obligation with cited criterion-level reasons | Rejection, insufficiency, invalid citation, malformed reply, timeout and provider fault; no ambient tools or sends outside selected material |
| Pinned artifact | Real sync/async receipts; exact independent receipt oracle; authorized finite coverage | Wrong result, missing outcome, invalid inputs, infrastructure fault and transient drift; sample not exhaustive |

## Migration disposition

| Current surface | Disposition |
|---|---|
| CLI `parse`, `validate`, `verify --entry … --request …` | Retain as specification utilities, not implementation workflows |
| CLI `refinement list`, `obligations list/status` | Delegate functionality to `verify --list`; remove old command routes |
| CLI `refinement verify`, `obligations evaluate` | Delegate functionality to `verify`; remove old routes |
| CLI `refinement register`, `obligations scaffold/review` | Remove; no replacement review or approval command |
| `defineRefinementProject`, `createObligationWorkflow`, obligation formatting/types and old workflow lock writer | Remove legacy orchestration and its public surface; reuse mechanics only behind canonical workflow, with no second writer |
| `createAutoWorkflow`, `deriveAnnotatedRelations`, `deriveReasonedObligations`, `scanVerificationAnnotations`, `scaffoldPropertyTest` | Remove legacy discovery/scaffolding; no implicit obligations from annotation/JSDoc |
| `obligations.config.*`, legacy auto-discovery settings in `unvibe.json`, `proof-obligations.lock` | Remove as workflow inputs; document migration without promoting any old result to current |
| `check`, `challenge`, `readSpecificationFingerprint`, point oracle, path utility, grammar and Language exports | Retain as low-level utilities; manual checks do not implicitly register obligations |
| Existing Node, property, model and Oxlint APIs | Retain standalone execution utilities; integrate reusable engines behind adapters, not via a second workflow |
| `createUnvibe`, artifact registration/acquisition and reporting APIs | Retain as low-level pinned engine, used by the new artifact adapter; no alternate CLI registry |
