# TypeScript API — refinement to implementation and verification

**Status:** proposed Node.js / TypeScript public contract, v8 candidate 0.3. See [api/index.d.ts](api/index.d.ts). These are declarations and examples, not an implemented package. No source-language external modules, adapters, binding or realization constructs are introduced.

## 1. One refinement relation, different evidence

A refinement is a claim relating two descriptions; its concrete endpoint may be an independently observed representation of a program or any other artifact. Registering a refinement never asserts its truth. The same DSL family checks the relation for a model, a function implementation, a state machine, a document, or another representable artifact. A technology-specific observation adapter is not another semantic refinement relationship.

```text
abstract descriptor A                   code artifact (revision + digest)
           |                                       |
           |                            independent observation adapter
           |                                       |
           |                       concrete descriptor C + observed points
           |                                       |
           +--- selected ordinary DSL relation ----+
                             |
               verifier: admission + correspondence
                      + coverage + evidence
                             |
                 scoped proof / counterexample /
                 not-falsified / qualitative assessment /
                 incomplete / invalid / execution fault
```

All verification selection and trust configuration is host-side. The model describes permissible results; it need not describe the algorithms, tests, solver, agent, or reviewer used to check them. A language evaluator evaluates DSL descriptions; the verifier discharges selected claims and their premises. Adapters only acquire actual data. TypeScript's type system cannot prove semantic membership merely from a structural TS type.

## 2. Public API responsibilities

| API | Contract |
|---|---|
| `createUnvibe` | Instantiates a library with a trusted registry and independent observation adapters. |
| `load` | Loads a complete model through an explicit file/module resolver; parses, links, type/rank-checks, produces immutable resolved model plus outstanding obligations or diagnostics. A successful load is not proof of all obligations. |
| `refinement` | Registers an abstract and concrete endpoint and an explicitly selected ordinary DSL truth family with typed arguments. Resolve identities, verify family arity and argument formation, validate slot declarations, ensure the selected claim actually relates the registered endpoints (including identity checks on nested model/witness operands), reject invalid declarations (diagnostic exception at registration). Returns a digest, not a proof. |
| `verify` | Selects trusted verifier and evidence plan; resolves prerequisites, acquires concrete observations if needed, verifies artifact/adapter identity, admits points, instantiates the truth family, evaluates/proves it, checks coverage; returns a discriminated outcome. |

Symbol references identify immutable loaded model digests and qualified declaration names. Parameter arguments are canonical points. Quote an endpoint descriptor using a claim argument of kind quote; use descriptor-quote for any other reference. model-point evaluates a named application and admits a canonical point; it is not a request to choose a member. Every evidence-point argument must name exactly one declared slot, and each required slot must be filled once with an actual, admitted, independently justified point. Arbitrary JS callbacks must not stand in for the selected truth family. Point codec must reject lossy numbers, duplicate canonical labels/keys and unknown variants; integers are bigint, not JSON numbers; serialize via a versioned canonical tagged encoding. Quotes reference resolved descriptors; normalization, rank validation and portable closure encoding remain implementation tasks.

The full parser is responsible for word-block syntax, module ownership, imports/requires/provides, name and lexical resolution, dependent substitutions, rank/shape checks and obligation construction. It returns immutable TypeScript data: modules, source texts, resolved symbols, declaration parameters and bodies, result-annotation kind, source spans and outstanding obligation IDs, not generated executable TypeScript. ExpressionNode sketches the resolved model boundary; exact AST node payload and canonical encoding need completion in the parser implementation. Formation errors prevent loading. Unproved semantic obligations are retained, not treated as false or automatically established. A concrete descriptor may itself be a model-point operation contract, or the domain of actual observation points; the selected family determines which operands are required. A plan must be validated against that claim (a sample may not discharge a complete-finite claim). A truth family that ignores one endpoint does not establish a registered refinement merely because it returns Unit. For generic and specialized library claims, the verifier checks all endpoint-bearing operands against the registered endpoint descriptors or admitted points. For a project-specific family, a trusted, explicitly configured claim-role mapping and sound justification of its refinement meaning is required; arbitrary helper truth families are not accepted as refinement witnesses by name alone.

## 3. Example: code as a concrete endpoint

The included [examples/code-refinement.uv](../examples/code-refinement.uv) describes permitted withdrawal steps and a wider concrete observation domain. Observe the actual result even when wrong. The implementation is illustrative, independent of the DSL evaluator:

```ts
export type Withdrawal = (balance: bigint, amount: bigint) => bigint;
export const withdraw: Withdrawal = (balance, amount) => balance - amount;
```

The runtime registers a trusted adapter that invokes the selected compiled implementation for the requested input points. Each observed record has the actual input fields and actual returned value. The adapter may normalize representation (e.g. bigint to canonical Int) but may not compute the specification's expected answer, repair incorrect outputs, drop disallowed outputs, substitute a model implementation, or discard target exceptions. Decode input, invoke the actual code, record outcome and identity receipt. A target exception must be represented by an observable outcome when relevant (a target error that violates a required successful return can refute that contract); infrastructure failures and timeouts produce separate diagnostics. This simple observation domain models only normal returns; a real API must define the error/termination vocabulary and contract before claiming full behavior.

Illustrative client code below uses the proposed API. The trusted registry provisions the resolver, artifact, scope, verifier, adapter and policy; the digests refer to real content, not arbitrary labels. No live execution is claimed here.

```ts
import type {
  Model, DescriptorRef, Unvibe, ArtifactRef, AdapterRef,
  VerificationPolicy, Scope, Point, VerificationResult
} from "./api/index";

export async function checkWithdrawal(
  uv: Unvibe, model: Model, artifact: ArtifactRef, adapter: AdapterRef,
  scope: Scope, policy: VerificationPolicy, inputs: readonly Point[]
): Promise<VerificationResult> {
  const ref = (module: string, name: string): DescriptorRef => ({
    model: model.digest, symbol: { module, name }, arguments: []
  });
  const r = uv.refinement({
    id: "withdrawal-code-refines-step",
    abstract: { kind: "model", descriptor: ref("CodeRefinementExample", "Step") },
    concrete: {
      kind: "artifact", artifact, adapter,
      descriptor: ref("CodeRefinementExample", "Observation")
    },
    claim: {
      model: model.digest,
      family: { module: "Refinement", name: "ActualIncluded" },
      arguments: [
        { kind: "quote", endpoint: "abstract" },
        { kind: "quote", endpoint: "concrete" },
        { kind: "evidence-point", slot: "observations" }
      ]
    },
    evidenceSlots: [{
      name: "observations",
      type: ref("CodeRefinementExample", "ObservationSet"),
      origin: "observation"
    }]
  });
  return uv.verify(r, { plan: { kind: "sample", scope, inputs }, policy });
}
```

Here the adapter supplies a set of actual observation records. For each successful applicable observation, the verifier checks its membership in Step, not the adapter's opinion. The claim checks all members of that supplied set irrespective of scope truncation. An applicable counterexample refutes the claim even when other samples are incomplete if the individual counterexample is conclusively admitted. A successful run with one or more samples, without complete coverage justification, is not-falsified. Empty sampling is incomplete, not evidence of success. Full verification requires a stronger coverage obligation, e.g. an independently exhaustive input carrier plus complete outcomes or a sound proof; ActualIncluded alone cannot establish domain totality or termination.

### Connecting a real callable

The adapter registry is the practical connection to the code, not a second language construct. A Node runtime may load an exported function from an independently digest-checked build or invoke it in an isolated worker. The trusted acquisition harness (not the model and not the implementation under test) gives the function its inputs and captures raw results. For example, an adapter for the simple withdrawal operation can use these representation mappings:

```ts
import type { Point } from "./api/index";

export type Arguments = Readonly<{ balance: bigint; amount: bigint }>;
export type Actual = Readonly<{
  balance: bigint; amount: bigint; result: bigint
}>;

export const observe = (
  implementation: (balance: bigint, amount: bigint) => bigint,
  input: Arguments
): Actual => ({
  balance: input.balance,
  amount: input.amount,
  result: implementation(input.balance, input.amount)
});

export const encodeObservation = (a: Actual): Point => ({
  kind: "record",
  fields: [
    ["amount", { kind: "int", value: a.amount }],
    ["balance", { kind: "int", value: a.balance }],
    ["result", { kind: "int", value: a.result }]
  ]
});
```

This is the normal-return projection only; the acquisition harness must surround it with target/infrastructure exception handling, isolation, provenance/receipts, argument admission and coverage tracking. It encodes each observation without checking it against Step or modifying the result. It returns an admitted actual set in the observations slot and separately records all attempts and outcomes. Verification takes place on the acquired representation; it may be invoked from tests, CI or an explicit application call. No mandatory runtime wrapper, assertion insertion or agent workflow is implied by the DSL. An implementation may be checked before release, under test, or during actual use if the trusted acquisition policy supports that mode.

## 4. Representation-changing refinement

For a pure structural inclusion use `Refinement.Included` (scoped domains) or `Refinement.ActualIncluded` (explicit points). If the code uses another representation, describe the concrete type C, abstract type A and gluing relation G in ordinary Unvibe. Use `Refinement.Covers` for scoped descriptors or `Refinement.CoversActual` for actual admitted endpoint sets. In the latter, each pair of G is ordered concrete → abstract. The claim requires a valid witness for every concrete point; the graph may be provided by a constructive point family, but its totality and range must be checked. For a fixed artifact, the concrete point must be independently acquired, not invented as a witness to the specification.

For operations with actual finite contracts, use `Operation.Refines(AA,AR,CA,CR,r)`, where AA, AR, CA and CR are quotes of the abstract argument/result and concrete argument/result types, respectively. r is an admitted actual RefinementRecord. It contains the abstract and concrete admissible contract points plus:

- H : Relation.Value(AA,CA) — input concretization. Covers every required abstract input, does not silently introduce or remove concrete admitted arguments.
- G : Relation.Value(Quote(Relation.Pair(CA,CR)),Quote(Relation.Pair(AA,AR))) — abstraction of the complete actual input/output pair, not just output. Each witness must correspond to H.
- Both domains have total admitted outcome relations. For every H pair and every concrete outcome for that concrete argument, an allowed abstract outcome for that abstract argument must exist in G. The abstract permissible outcome set is authored independently of the concrete observations.
- A finite concrete contract point, even when internally total, is not automatically a complete description of a running program. Its acquisition and completeness are verifier obligations. For nondeterministic implementations, exhausting input points without exhausting possible outcomes does not establish a universal refinement.

The same r may be constructed by a named model-point family or an evidence slot assembled from the independently acquired concrete observations and fixed, admitted abstract/witness operands by the verifier. Dependent record admission validates the concrete/abstract endpoint types. Verify that every concrete outcome in r matches a receipt and that no observation is omitted; the witness assembly is deterministic and separately checked, not supplied by an observed implementation as its own proof. An adapter for actual behavior can produce a finite transition model or trace points; use Behavior.Refines for independently justified LTS models, not for unqualified finite trace samples. Role/Composition preserve their stronger input, state and progress obligations.

## 5. Verification semantics and evidence lifecycle

1. Resolve the registration against the immutable model and check all dependent types; check every selected annotation/formation/admission prerequisite.
2. Select an independent trusted policy and verifier, validate explicit plan, scope and nonvacuity/coverage requirements. No default bound is silently assumed.
3. For an artifact, pin content digest and target, load registered adapter with pinned digest, independently acquire observations and validate provenance. Runtime acquisition receives input points and artifact identity, not expected outcomes; do not infer completeness from an adapter's self-declared coverage. For a model endpoint resolve its descriptor in the designated loaded model.
4. Instantiate claim operands and verify typed slot admission, input selection, correspondence, all required dependencies and truth-domain semantics. Coverage is checked against the declared required domain, not only observed data; a complete claim must prove all relevant outcomes and states or give a sound equivalent proof.
5. Produce unambiguous verdict and evidence. Cache only with claim, semantic version, resolved model, artifact revision/content, adapter identity, verifier, scope, inputs, assumptions, policy, evidence and dependencies pinned. Invalidate affected edges when any dependency changes.

| Status | Meaning |
|---|---|
| verified / scoped | A sound result on the explicit complete scope and assumptions. |
| verified / unbounded | A sound accepted proof beyond a finite carrier, with stated assumptions. |
| refuted | Conclusive applicable counterexample with provenance; no inference from invalid/incomplete evaluation alone. |
| not-falsified | Applicable samples found no violation; not universal verification. |
| assessed | A qualitative judgment under a specified rubric, with reviewer/provenance; not formal proof even if accepted. |
| incomplete | Missing relevant observations, carrier, proof, coverage, or unfinished required evaluation. |
| invalid | Invalid models, ill-typed claim, mismatched artifact, malformed evidence or unsupported admission. |
| execution-fault | Infrastructure/implementation/verifier failure distinct from semantic falsehood. |

Semantic U is not automatically a refutation. It blocks required conclusive truth unless a genuinely defined expression resolves it according to language semantics. A trusted verifier may accept a sound external proof, exhaustive finite observation, or report empirical/qualitative evidence under explicit policy. A model author cannot promote an LLM judgment or sample test to proof by inserting a flag in the source. Deterministic analysis may decide a defined structural property of an artifact, but claims about subjective similarity or whether code was independently developed cannot in general be inferred from code alone. Specify qualitative criteria, observed/assessed data and evidence expectations outside the language's core; do not add special verification keywords.

## 6. Implementation boundary

The TypeScript declaration file is a proposed design contract using only type aliases for data structures (no class/interface hierarchy). It does not claim existence of a runtime implementation, proof engine or generated parser. Required implementation work includes resolved object-model export, source locations, canonical point codec, adapter isolation, independently trusted coverage/provenance validation, dependency tracking, and formal/empirical backend contracts. Policy controls and technology adapters are host configuration, not standard-library semantic declarations.
