# Migration — v7 to v8

**Breaking candidate.** Preserve v7 until executable parity confirms v8. The grammar and semantic changes are intentional; this package does not silently reinterpret proof caches or claim that old parsers can open new models.

| v7 form | v8 form |
|---|---|
| type T = ... end type | type T = ... end type |
| term F(...): T = ... end term | type F(...): T = ... end type |
| predicate P(...) = ... end predicate | type P(...) = ... end type (truth domain) |
| refinement R with gluing | type graph = Restricted(pair-domain,...) and type R = Refinement.Covers(...) |
| refinement R with abstraction | ordinary annotated abstraction family, graph descriptor and coverage claim |
| Literal(5), Literal(n+1) | 5, n+1 |
| product in value context | record ... end record |
| product in domain context | product ... end product, comma-separated fields |
| bare T as universe argument / field | Quote(T) |
| universe parameter A used as domain | El(A) |
| predicate true / false | Unit / Never (only in truth context) |
| Bool data true / false | unchanged |
| tag(p)=Tag or tag(p)!=Tag | TagIs(p,"Tag") / not TagIs(p,"Tag") |
| contextual Tag(payload) | Variant("Tag",payload) for unambiguous construction |
| former description alias | describe |
| chained iff / optional field comma | explicit binary conjunctions / mandatory commas |
| .uv / .uv7 | .uv (the extension does not select language semantics) |

Implementation migration must use resolved trees and context, not a broad regex replacement. The migrated sources preserve the v7 public symbol inventory, recursive and dependent model formulas, exact result annotations, and authored dependency references. Important targeted changes include dependent Box fields, Session wire type arguments and members, Role.Projected constructor versus type-family collision, Quality.accepted, Architecture capability contracts, and operation/machine contracts that contain actual records rather than quoted type descriptions. The generic Refinement library adds reusable inclusion and gluing coverage, without altering the semantics of Operation.Refines or Behavior.Refines.

The two former active refinement definitions in CoreExample are now ordinary truth families, with explicit selections in verification-selections.json. IdentityAbstraction retains its constructive annotation. Point contracts in the remaining examples continue to declare their result obligations. The quality example is a fictional supplied observation, not proof of measured latency. Other migrated library predicates remain reusable definitions: importing them establishes neither truth nor runtime evidence.

A migration from v6.25 must additionally preserve the formerly authored relationships and evidence policies described in the v7 design rationale. In particular external module adapter declarations are not resurrected; their runtime associations remain host data or ordinary architecture/behavior model fields. Legacy proof cache keys must incorporate the new semantic version and normalized descriptors; do not promote old results to verified v8 claims.

## Parser / evaluator impact

1. Represent one declaration node and optional point contract; keep spans, decoded labels and trivia.
2. Distinguish product domain and record point nodes; literals are exact descriptors; no Literal node.
3. Resolve module/symbol and lexical identities, ordered dependencies and variant tags.
4. Validate structural/point/truth guarantees and static universe bounds; Quote/El must be explicit, not dynamic casts.
5. Preserve capture-avoiding substitution and recursive guardedness; define canonical structural encoding and ordered folds.
6. Implement semantic undefinedness separately from invalid, incomplete and execution fault.
7. Implement exact actual membership, complete scoped enumeration, and independent claim selection.
8. Run full executable regression and parity checks over all migrated files before accepting a release. Retire old cache results, and update the previous v7 parser implementation plan.

No actual generated parser or verifier is provided here. The included checks recognize source structure, inspect qualified symbol/declaration/call inventory and exercise independent equation models; they cannot establish full lexical scope, actual membership or rank correctness.
