# Unvibe semantic validation completion plan

Status: planned. Baseline: `c6fc051`. The normative input is [the language semantics](reference/semantics.md), especially §3 (judgments), §8 (scope and evidence), §10 (generic registry), and §12 (minimum acceptance cases). The [executable subset](SEMANTICS.md) describes the implementation, not the contract. There is one canonical implementation over the linked TypeScript AST. Do not fork the language for the CLI, the point oracle, or model-based testing.

## What counts as complete

A linked graph can be checked for formation without running a user contract or supplying a finite carrier. Every formed construct has the specified meaning for each applicable supported judgment. Results identify their judgment and assumptions: an exact computed point, actual membership, scoped membership/enumeration, truth, or evidence for a selected contract/refinement/implementation claim. Passing formation does not prove a contract, and sampled conformance does not prove universal coverage or liveness. Valid open-ended obligations may remain unproved; that is not missing evaluator support. Unsupported normative constructs, silent skips, or truncation presented as complete are release blockers. If a normative choice is underspecified, resolve it and update the reference and its tests explicitly before claiming completion.

## Tasks, in dependency order

### 1. Inventory the contract and capture the baseline

Map each normative rule, registry entry, and §12 case to code and to an executable check or a tracked gap. Inventory all bundled examples, standard-library declarations, and selections in `reference/verification-selections.json`. Distinguish missing semantics from missing host inputs and from user-owned reasoning. Add a reusable fixture runner over canonical `.uv` sources with independent expected judgments.

**Acceptance:** Every §12 row has at least one exact case; compound rows cover both outcomes. Every registry entry and bundled declaration has an owner, test or identified task, and a closure criterion. Baseline captures actual diagnostics and failing cases for unfinished behavior; no untriaged `unsupported` result from the normative inventory.

### 2. Make judgment outcomes and budgets consistent

Separate syntax/linkage diagnostics, formation, runtime evaluation, actual membership, scoped judgments and selected claims. Give undefinedness, invalid input/model, incomplete scope or exhaustion, host failure, and a conclusive false result disjoint machine-readable outcomes with declaration identity and source spans. Audit work, depth, integer and structural-size accounting at nested calls, membership, normalization, enumeration and MBT edges. Keep reporting observational; requesting a report must not change the result.

**Acceptance:** A missing key yields semantic undefinedness; absent carrier or exhausted work yields incomplete/exhausted, not false; a malformed value yields invalid admission or a host fault; decisive truth never masks a hard failure. Negative tests cover these through the library, Check and CLI. Import paths and dependency spans remain traceable. Resource tests stop with a diagnostic rather than a stack overflow or partial success.

### 3. Complete contextual formation and shape inference

Implement bidirectional checking against expected shapes across annotations, arguments, branches, collection literals, binders and matches. Resolve contextual sum constructors against a unique proven expected tag; preserve ordinary name resolution, collision errors, and explicit `Variant`. Track structural guarantees through empty collections, aliases, open products, homogeneous and heterogeneous unions, intersections, dependent shapes and accumulator operations. Keep point-versus-domain and truth-versus-Boolean rules explicit; do not rely on a successful evaluation to establish formation. Cover `Never` parameters and vacuity without inventing a point.

**Acceptance:** Annotated or otherwise contextually constrained empty points and unambiguous sum constructors form. Unknown/ambiguous tags and collisions are diagnosed; unsupported uses do not become deferred free names. Heterogeneous `Union(Int,String)` admits either member but does not permit integer operations without a guarantee. A branch with a formation error is rejected even when not taken, while mere nonmembership of a formed exact result is checked as a separate judgment. Inputs, returns and nested collections have fast-check coverage, including cases with no inferable unique shape.

### 4. Finish universes and dependent formation

Complete static rank constraints and cumulative classifiers; check level preservation under substitution and compound construction. Preserve dynamic `El` as a bounded descriptor, without treating it as an arbitrary point or assuming an unknown field shape. Audit field/key dependency ordering and membership through later parameters, result domains, products, maps and quoted values. Cover actual ranked points hidden by open shapes and parameterized families.

**Acceptance:** All rank examples in §2.2 and §12 pass, including `Quote(U₀)` in `U₁` but not `U₀`, nested quotations, levels contributed by extra record fields, and rejected implicit quoting. A failed earlier dependency is never installed as an admitted binder. A forward acyclic `Box` is accepted, a field dependency cycle is rejected, and two substitutions with distinct captured values produce the independently expected membership results. Static shape errors are diagnosed even with an empty carrier.

### 5. Finish guarded type graphs and structural termination

Form finite mutually recursive descriptor graphs with positive references and strict structural descent; distinguish these from recursive point/domain/truth computations. Complete the documented decidable measure analysis for groups and typed specialization, tracking origins through aliases, patterns, fields and collection constituents. Support forwarding within a group only when every cycle necessarily decreases. State the algorithm and any conservative rejection explicitly in the reference; do not use a runtime timeout as proof of termination.

**Acceptance:** Alpha-renamed equivalent guarded graphs form, including supported multi-declaration groups with differing entry nodes. Reordered arguments, indirect alias/negative cycles, non-decreasing calls, and cycles through annotations, predicates, or universe lifting cannot bypass the check. Fast-check generates bounded inductive values and checks independent reference results; deliberately deep valid evaluation produces a bounded diagnostic, not a formation rejection or false membership.

### 6. Complete normalized descriptor identity

Specify a versioned canonical structural representation, including ordered labels, map keys, sets, quoted descriptors, captured environments, and finite recursive graphs. Normalize alpha-equivalent lexical terms, transparent aliases, bound references in recursive graphs, and provenance-safe linked calls and dependent bodies. Resolve how linked definitions and their transitive identities enter keys; name alone or object identity is not sufficient. Do not equate arbitrary expressions on the basis of sampled or coincidentally equal extensions.

**Acceptance:** Binder renaming, unrelated lexical bindings, source layout, file relocation and field/map insertion order do not change identity where irrelevant. Different captures, tag/payload, required labels, or transitive callee behavior change identity, even when two files reuse the same qualified name. Test nested dependent terms, recursive graph entry and back-references, quotes, and map key collisions by generated equivalents and inequivalents. A structurally distinct restriction is not identified with a singleton even if the scope has only that member. Hash/key format changes invalidate previous evidence explicitly.

### 7. Close evaluator, lookup and partial-truth semantics

Audit every AST expression and core operation in §4–6 and §10 against the finished formation model. Close remaining gaps across collection/record/sum operations, `fold`/`repeat`, domain constructors, dependent projection/indexing, comparisons, pattern generators and match. Implement semantic undefinedness and strong Kleene combinations at every boundary, including dependent sources, memberships, set/logic evaluation and `defined` versus `DefinedTruth`.

**Acceptance:** No well-formed registry operation falls through a generic unsupported/default branch in the conformance inventory. Independent fast-check models cover structural maps, collections, UTF-16, comparison, traversal order and partial evaluation. Check the full T/F/U tables and appropriate hard-error propagation; `defined(P)` can be true while `DefinedTruth(P)` is false. An actual point or collection keeps members outside the verification carrier.

### 8. Finish finite scopes and explicit judgment selection

Provide a validated host profile with explicit primitive candidates, shape/depth/cardinality bounds, and quoted catalogs at used universe levels, or an explicitly supplied complete carrier with recorded provenance. Distinguish a valid empty carrier from a missing carrier or interrupted enumeration. Use one scope consistently for `Members`, typed quantifiers, scoped membership, inhabitation and relational judgments. Record scope identity and an auditable account of coverage; allow a sound equivalent computation only if its completeness conditions are reported.

**Acceptance:** Independent finite enumerators agree with `Members`, nested dependent quantification and scoped inclusion over generated small carriers. Actual membership is unchanged by replacing the scope. Unknown relevant membership, a missing catalog and an exhausted run do not produce a partial set described as complete. Exact empty and nonempty carriers, points outside the scope, and quote-level filtering all have tests. Fast-check samples are never silently substituted for complete enumeration.

### 9. Wire semantic validation through the library, CLI and evidence workflow

Expose formation reports and separately selected truth, inhabitation, point-contract, scoped inclusion and gluing/refinement checks through the library and CLI. Document accepted argument, observation and scope encodings. Make `unvibe validate --semantics` report formation without claiming to have proved the graph; verification commands must name the selected claims and their scope. Integrate with Check so derived and reviewed evidence distinguish formation, model adequacy and artifact conformance.

**Acceptance:** Clean-consumer tests exercise the public API and CLI in formation-only and selected-claim modes. The same canonical entry produces the same target identity and semantic outcomes through both. The §7 fixtures distinguish reflexive scoped refinement, actual relation admission outside the scope, coverage, nonvacuity, and independent operation totality. Lock/evidence drift reacts to relevant semantic, scope, dependency and observer changes; a successful parse, stale review, or skipped result cannot count as semantic evidence.

### 10. Separate MBT trace checking from progress and liveness

Keep the current finite trace runner as implementation conformance evidence. Add explicit model-checking entry points for the supported graph progress properties (for example reachable deadlock, silent divergence and termination), and define how initial/terminal sets, controllability and any fairness assumptions affect each judgment. For implementation tests, allow only named bounded progress observations with an explicit observation window and an adapter capable of reporting them. Do not infer quiescence from an empty poll or claim implementation liveness from finite samples.

**Acceptance:** Independently generated small graphs agree with a reference reachability/cycle analysis; tests distinguish reachable from unreachable cycles and silent divergence from terminal success. A finite counterexample includes a path or cycle and identifies the claim and assumptions. MBT regression tests keep nondeterministic successors, check silent closure and unsolicited outputs, and replay shrunk traces. Timeout or an unavailable observation is incomplete, not evidence that a system stalls or progresses.

### 11. Run the closure matrix and document supported behavior

Make the inventory from task 1 executable in CI. Verify all examples and the standard-library selections against the shipped package, not only workspace sources. Keep negative diagnostic regressions, fast-check properties against independent small models, and a public API/CLI clean-install test. Update the executable-subset guide and user-facing references only after the closure evidence is available.

**Acceptance:** All §12 fixtures and the complete normative registry matrix pass; all bundled declarations form, and each selected executable claim has its expected result for its stated scope. There are no unexplained unsupported diagnostics, skips, accidental unbounded searches or unfixed failing regressions. CI passes parser regeneration checks, build, `npm test`, `npm run pack:check`, clean-consumer `npm run test:pack`, and `git diff --check`. Any deliberately out-of-scope theorem proving, adapters or unselected obligations are listed without treating them as passed. Each increment has a cohesive local commit and records the relevant verification; no publishing is part of this plan.
