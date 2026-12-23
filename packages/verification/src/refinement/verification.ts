import { createHash } from "node:crypto";
import { observePoint } from "@archeonis/unvibe-plugin-api";
import { encodePoint, identifyScope, isPoint, languageRevision, pointKey, pointsEqual, RecordPoint, recordPoint, semanticEvaluatorRevision, setPoint, verifySelection,
  type EvaluationScope, type ModelLoadRequest, type Point, type VerificationReport } from "@archeonis/unvibe-language";
import { createNodeAcquisition, PinnedArtifactDrift, validateAcquisitionResult, type NodeObservation, type NodeBuild, type NodeObservationAdapter } from "./node-acquisition.ts";
import { createRefinementHost, RefinementError, type AdapterRef, type Refinement, type SlotValue, type TrustedClaim } from "./registration.ts";

export type VerificationPlan = Readonly<{ kind: "sample"; inputs: readonly Point[]; scope?: EvaluationScope; seed?: string; timeoutMs?: number }> |
  Readonly<{ kind: "complete-finite"; inputs: readonly Point[]; scope: EvaluationScope; timeoutMs?: number }> |
  Readonly<{ kind: "proof"; certificate?: string }> | Readonly<{ kind: "judgment"; rubric: string }>;
/** Reserved host provider boundaries. The built-in runtime does not accept a proof or a qualitative assessment. */
export type ProofProvider = Readonly<{
  id: string; digest: string;
  verifyCertificate(refinement: Refinement, certificate: string): Promise<Readonly<{ strength: "scoped" | "unbounded"; evidenceDigest: string; assumptions: readonly string[] }> | undefined>;
}>;
export type AssessmentProvider = Readonly<{
  id: string; digest: string;
  assess(refinement: Refinement, rubric: string): Promise<Readonly<{ judgment: "accepted" | "rejected" | "undetermined"; evidenceDigest: string; report: string }> | undefined>;
}>;
export type VerificationPolicy = Readonly<{
  digest: string; verifierId: string; verifierDigest: string; acceptedArtifactAdapters: readonly AdapterRef[];
  requiredCoverage: "complete" | "sample" | "judgment"; allowScopedProof: boolean;
}>;
/** An independently required worker classification and its adapted point. */
export type EnumeratedOutcome = Readonly<{ kind: "returned" | "target-threw"; concrete: Point }>;
export type CoverageBasis = Readonly<{
  /** Independently established required domain, not the set of inputs supplied by the test. */
  inputs: readonly Point[];
  outcomes: Readonly<{ kind: "deterministic" } | { kind: "enumerated"; entries: readonly Readonly<{ input: Point; outcomes: readonly EnumeratedOutcome[] }>[] }>;
  justification: string;
}>;
export type CoverageAuthority = Readonly<{
  id: string; digest: string;
  /** Trusted source of domain and outcome completeness. Receives no test sample or observed output. */
  analyze(refinement: Refinement, scope: EvaluationScope): CoverageBasis | undefined;
}>;
export type TrustedVerificationPolicy = Readonly<{ policy: VerificationPolicy; coverage?: CoverageAuthority; assumptions?: readonly string[] }>;
type AuthorizedCoverage = CoverageBasis & Readonly<{ authority: Pick<CoverageAuthority, "id" | "digest"> }>;
export type Coverage = Readonly<{
  basis: "sample" | "scoped-model" | "exhaustive-input-and-outcome";
  attempted: readonly Point[]; completed: readonly Point[]; missing: readonly Point[];
  completenessEvidence?: string;
}>;
export type VerificationEvidence = Readonly<{
  digest: string; refinementDigest: string; modelDigest: string; evaluatorRevision: string; semanticRevision: typeof languageRevision;
  verifierId: string; verifierDigest: string; policyDigest: string; scopeIdentity?: string;
  artifactDigest?: string; adapterDigest?: string; receipts: readonly string[]; dependencies: readonly string[];
  inputs: VerificationSnapshot; assumptions: readonly string[]; observations: readonly NodeObservation[]; prerequisites: NonNullable<VerificationReport["prerequisites"]>;
}>;
export type VerificationResult =
  | Readonly<{ status: "verified"; strength: "scoped"; evidence: VerificationEvidence; coverage: Coverage }>
  | Readonly<{ status: "refuted"; counterexample?: Point; evidence: VerificationEvidence; coverage: Coverage }>
  | Readonly<{ status: "not-falsified"; evidence: VerificationEvidence; coverage: Coverage }>
  | Readonly<{ status: "invalid"; code: "input-drift"; reason: string; evidence?: never; coverage?: never }>
  | Readonly<{ status: "invalid" | "incomplete" | "execution-fault"; reason: string; evidence?: VerificationEvidence; coverage?: Coverage }>;

export type VerificationConfiguration = Readonly<{
  trustedClaims?: readonly TrustedClaim[];
  policies?: readonly TrustedVerificationPolicy[];
  node?: Readonly<{ mode: "trusted-local"; builds: readonly NodeBuild[]; adapters: readonly NodeObservationAdapter[] }>;
}>;
export type VerificationSnapshot = Readonly<{ definition: string; subject: string; reference: string; verifier: string }>;
export type VerificationRequest = Readonly<{ plan: VerificationPlan; policy: VerificationPolicy; slots?: readonly SlotValue[] }>;
const sameSnapshot = (a: VerificationSnapshot, b: VerificationSnapshot) =>
  a.definition === b.definition && a.subject === b.subject && a.reference === b.reference && a.verifier === b.verifier;
const inputDrift = (reason = "Tracked refinement inputs changed during evaluation"): VerificationResult => ({status:"invalid", code:"input-drift", reason});
const digest = (tag: string, value: unknown) => `${tag}:${createHash("sha256").update(JSON.stringify(value)).digest("hex")}`;
const adapterKey = ({id, digest, target}: AdapterRef) => JSON.stringify([id, digest, target]);
const policyKey = (policy: VerificationPolicy) => JSON.stringify([policy.digest, policy.verifierId, policy.verifierDigest,
  [...policy.acceptedArtifactAdapters].map(adapterKey).sort(), policy.requiredCoverage, policy.allowScopedProof]);
// Acquisition receipts, authorization and drift checks identify the same
// portable input, not just its denotation in the specification.
const inputKey = encodePoint;
const inputKeys = (values: readonly Point[]) => new Set(values.map(inputKey));
const uniqueInputs = (values: readonly Point[]) => [...new Map(values.map((value) => [inputKey(value), value])).values()];
const keySet = (values: readonly Point[]) => new Set(values.map(pointKey));
const outcomeKey = ({kind,concrete}: EnumeratedOutcome) => JSON.stringify([kind, pointKey(concrete)]);
function captureOutcome(outcome: EnumeratedOutcome): EnumeratedOutcome {
  const {kind,concrete} = outcome ?? {};
  if ((kind !== "returned" && kind !== "target-threw") || !isPoint(concrete)) {
    throw new RefinementError("shape", "Independent inventory requires an outcome kind and canonical point");
  }
  return {kind,concrete};
}
const failure = (status: "invalid" | "incomplete" | "execution-fault", reason: string): VerificationResult => ({ status, reason });
const resultKind = (report: VerificationReport) => report.status === "fault" ? "execution-fault" : report.status === "invalid" ? "invalid" : "incomplete";

/** Host refinement and verification through the canonical Language evaluator. */
export function createUnvibe(config: VerificationConfiguration = {}) {
  const { registration, acquisition: node } = createRefinementHost(config, config.node && createNodeAcquisition(config.node));
  const policies = new Map<string, TrustedVerificationPolicy>();
  for (const trusted of config.policies ?? []) {
    const { policy } = trusted;
    if (!policy.digest || !policy.verifierId || !policy.verifierDigest || policies.has(policy.digest)) throw new TypeError("Invalid or duplicated trusted policy");
    const coverage = trusted.coverage && Object.freeze({...trusted.coverage});
    if (coverage && (!coverage.id || !coverage.digest)) throw new TypeError("Coverage authority must have a pinned identity");
    policies.set(policy.digest, { policy: {...policy, acceptedArtifactAdapters: policy.acceptedArtifactAdapters.map((adapter) => ({...adapter}))},
      assumptions: Object.freeze([...(trusted.assumptions ?? [])]), coverage });
  }
  async function prepare(refinement: Refinement, request: VerificationRequest): Promise<{ snapshot: VerificationSnapshot; scopeIdentity?: string; basis?: AuthorizedCoverage; artifactPinned?: boolean }> {
    if (!registration.owns(refinement)) throw new RefinementError("claim", "Unknown refinement registration");
    const trusted = policies.get(request.policy.digest);
    if (!trusted || policyKey(trusted.policy) !== policyKey(request.policy)) throw new RefinementError("claim", "Policy does not match the trusted registry");
    const { declaration } = refinement, { plan } = request;
    const { concrete } = declaration;
    const scope = "scope" in plan ? plan.scope : undefined;
    let scopeIdentity: string | undefined;
    try { if (scope) scopeIdentity = identifyScope(scope).identity; }
    catch { throw new RefinementError("shape", "Invalid verification carrier or quote catalog"); }
    const provider = trusted.coverage;
    const authority = provider && Object.freeze({id:provider.id,digest:provider.digest});
    const source = plan.kind === "complete-finite" && scope && scope.completeness !== "incomplete" && concrete.kind === "artifact"
      ? provider?.analyze(refinement, scope) : undefined;
    // Carry the identity that authorized this basis into evidence assembly.
    const basis = source && authority && { authority, inputs: [...source.inputs], justification: source.justification,
      outcomes: source.outcomes.kind === "deterministic" ? {kind: "deterministic" as const} : {kind: "enumerated" as const,
        entries: source.outcomes.entries.map(({ input, outcomes }) => ({ input, outcomes: outcomes.map(captureOutcome) })) } };
    const coverage = basis && [basis.justification, basis.inputs.map(inputKey).sort(), basis.outcomes.kind,
      basis.outcomes.kind === "enumerated" ? basis.outcomes.entries.map(({ input, outcomes }) => [inputKey(input), outcomes.map(outcomeKey).sort()]).sort() : null];
    const artifactState = concrete.kind === "artifact" ? await node?.fingerprint(concrete.artifact) : undefined;
    const planKey = "inputs" in plan ? [plan.kind, plan.inputs.map(concrete.kind === "artifact" ? inputKey : pointKey), plan.timeoutMs, "seed" in plan ? plan.seed : null] :
      plan.kind === "proof" ? [plan.kind, plan.certificate] : [plan.kind, plan.rubric];
    return { basis, scopeIdentity, artifactPinned: artifactState?.pinned, snapshot: Object.freeze({
      definition: digest("unvibe-claim-v3", [refinement.digest, planKey, (request.slots ?? []).map(({name, origin, value}) => [name, origin, pointKey(value)]).sort()]),
      reference: digest("unvibe-model-refs-v2", [declaration.claim.model, declaration.abstract.descriptor.model, concrete.descriptor.model, languageRevision, semanticEvaluatorRevision]),
      subject: digest("unvibe-subject-v2", [artifactState?.identity, concrete.kind === "artifact" ? concrete.artifact.contentDigest : null]),
      verifier: digest("unvibe-verifier-v2", [policyKey(trusted.policy), scopeIdentity, trusted.assumptions, authority?.id, authority?.digest, coverage,
        concrete.kind === "artifact" ? adapterKey(concrete.adapter) : null]),
    }) };
  }
  function copyRequest(request: VerificationRequest): VerificationRequest {
    const { plan, policy, slots } = request;
    // Coverage providers see the same immutable scope used to fingerprint,
    // authorize and evaluate the request. Canonical points are already frozen.
    const scope = "scope" in plan ? plan.scope : undefined;
    const frozenScope = scope && Object.freeze({ ...scope,
      quoteCatalogs: scope.quoteCatalogs && Object.freeze(scope.quoteCatalogs.map((catalog) => Object.freeze({...catalog}))),
    });
    return Object.freeze({
      slots: slots && Object.freeze(slots.map((slot) => Object.freeze({...slot}))),
      policy: Object.freeze({ ...policy, acceptedArtifactAdapters: Object.freeze(policy.acceptedArtifactAdapters.map((adapter) => Object.freeze({...adapter}))) }),
      plan: Object.freeze("inputs" in plan ? { ...plan, inputs: Object.freeze([...plan.inputs]), scope: frozenScope } as VerificationPlan : {...plan}),
    });
  }
  /** Optionally require the snapshot under which the caller will record the result. */
  async function verify(refinement: Refinement, request: VerificationRequest, expectedSnapshot?: VerificationSnapshot): Promise<VerificationResult> {
    try {
      const expected = expectedSnapshot && {...expectedSnapshot};
      const stable = copyRequest(request);
      const before = await prepare(refinement, stable).catch((error: unknown) => {
        if (!expected) throw error;
      });
      if (!before || (expected && !sameSnapshot(expected, before.snapshot))) return inputDrift();
      if (before.artifactPinned === false) return inputDrift("Artifact does not match its pinned build before verification");
      const result = await evaluate(refinement, stable, before.snapshot, before.scopeIdentity, before.basis);
      // A failure to confirm the basis after evaluation is also unsafe to record.
      const after = await Promise.resolve().then(() => prepare(refinement, copyRequest(request))).catch(() => undefined);
      if (!after || after.artifactPinned === false || !sameSnapshot(before.snapshot, after.snapshot)) return inputDrift();
      return result;
    } catch (error) {
      if (error instanceof RefinementError) return failure(error.status, error.message);
      return failure("execution-fault", "Could not verify or snapshot refinement inputs");
    }
  }
  async function evaluate(refinement: Refinement, request: VerificationRequest, currentInputs: VerificationSnapshot, scopeIdentity?: string, expected?: AuthorizedCoverage): Promise<VerificationResult> {
    if (!registration.owns(refinement)) return failure("invalid", "Unknown refinement registration");
    const trusted = policies.get(request.policy.digest);
    if (!trusted || policyKey(trusted.policy) !== policyKey(request.policy)) return failure("invalid", "Policy does not match the trusted registry");
    const { plan, policy } = request;
    if (plan.kind === "proof" || plan.kind === "judgment") return failure("incomplete", `No trusted ${plan.kind} provider is configured`);
    const { scope, inputs, timeoutMs } = plan;
    if (plan.kind === "complete-finite" && (!scope || scope.completeness === "incomplete")) return failure("incomplete", "Complete finite verification requires a complete declared scope");
    const slots = request.slots ?? [];
    const { declaration } = refinement;
    const concrete = declaration.concrete;
    const attempted: Point[] = [], completed: Point[] = [], missing: Point[] = [];
    let observations: readonly NodeObservation[] = [];
    let completeness: string | undefined;
    let coverageBasis: Coverage["basis"] = "sample";
    function coverage(): Coverage {
      return Object.freeze({ basis: coverageBasis, attempted: Object.freeze([...attempted]), completed: Object.freeze(uniqueInputs(completed)),
        missing: Object.freeze(uniqueInputs(missing)), ...(completeness ? { completenessEvidence: completeness } : {}) });
    }
    function evidence(reports: readonly VerificationReport[] = []): VerificationEvidence {
      const receipts = Object.freeze(observations.flatMap((item) => "receipt" in item ? [item.receipt] : []));
      const prerequisites = Object.freeze([...new Map(reports.flatMap(({ prerequisites = [] }) => prerequisites)
        .map((item) => [JSON.stringify(item), item])).values()]);
      const dependencies = Object.freeze([...(completeness && expected ? [expected.authority.digest, completeness] : []),
        ...new Set([declaration.abstract.descriptor.model, concrete.descriptor.model, declaration.claim.model])]);
      const snapshot: Omit<VerificationEvidence, "digest"> = {
        refinementDigest: refinement.digest, modelDigest: declaration.claim.model, evaluatorRevision: semanticEvaluatorRevision,
        semanticRevision: languageRevision, verifierId: trusted?.policy.verifierId ?? policy.verifierId, verifierDigest: trusted?.policy.verifierDigest ?? policy.verifierDigest, policyDigest: trusted?.policy.digest ?? policy.digest,
        scopeIdentity, ...(concrete.kind === "artifact" ? { artifactDigest: concrete.artifact.contentDigest, adapterDigest: concrete.adapter.digest } : {}),
        receipts, dependencies, inputs: currentInputs, assumptions: trusted?.assumptions ?? Object.freeze([]), observations, prerequisites,
      };
      const identity = digest("unvibe-verification-v2", [refinement.digest, currentInputs, semanticEvaluatorRevision, languageRevision, policyKey(trusted?.policy ?? policy),
        scopeIdentity, plan.kind, "seed" in plan ? plan.seed : undefined, timeoutMs, inputs.map(inputKey),
        slots.map(({name, origin, value}) => [name, origin, pointKey(value)]), dependencies, prerequisites, snapshot.assumptions,
        observations.map((o) => "receipt" in o
          ? [inputKey(o.input), o.kind, o.receipt, o.rawDigest]
          : [inputKey(o.input), o.kind, o.reason, o.rawDigest, o.targetOutcome]),
        reports.map(({status, diagnostic}) => [status, diagnostic?.kind]), coverageBasis, missing.map(inputKey)]);
      return Object.freeze({ ...snapshot, digest: identity });
    }
    const reportFor = (values: readonly SlotValue[], observed?: Point) => {
      const selected = registration.instantiate(refinement, values, scope, observed);
      const report = verifySelection(selected.model.specification, { target: [declaration.claim.family.module, declaration.claim.family.name],
        entry: selected.entry, args: selected.args, scope, judgment: "truth" });
      return { ...report, prerequisites: [...selected.prerequisites, ...(report.prerequisites ?? [])] };
    };
    try {
      if (concrete.kind === "model") {
        if (inputs.length) return failure("invalid", "A model-only refinement uses its registered arguments, not implementation inputs");
        const report = reportFor(slots);
        if (report.status === "refuted") return { status: "refuted", evidence: evidence([report]), coverage: coverage() };
        if (report.status !== "verified") return failure(resultKind(report), report.diagnostic?.reason ?? "Model judgment did not resolve");
        if (plan.kind === "sample") return { status: "not-falsified", evidence: evidence([report]), coverage: coverage() };
        if (!trusted.policy.allowScopedProof || trusted.policy.requiredCoverage !== "complete") return failure("incomplete", "Policy does not authorize scoped verification");
        coverageBasis = "scoped-model";
        return { status: "verified", strength: "scoped", evidence: evidence([report]), coverage: coverage() };
      }
      if (!trusted.policy.acceptedArtifactAdapters.some((adapter) => adapterKey(adapter) === adapterKey(concrete.adapter))) return failure("invalid", "Policy does not authorize this artifact adapter and target");
      const builtin = registration.builtin(refinement);
      const singletonSafe = builtin === "Refinement.ActualIncluded";
      const setClaim = singletonSafe || builtin === "Refinement.CoversActual" || builtin === "Refinement.Witnesses";
      const operation = builtin === "Operation.Refines";
      if (!setClaim && !operation) return failure("incomplete", "No independent observation assembly is configured for this claim family; finite traces are not a complete LTS");
      const observationSlot = declaration.evidenceSlots.find(({origin}) => origin === "observation");
      const operationOperand = declaration.claim.arguments[4];
      const operationSlot = operationOperand?.kind === "evidence-point" ? operationOperand.slot : undefined;
      if ((setClaim && !observationSlot) || (operation && !operationSlot) || slots.some(({ origin, name }) => origin === "observation" || name === observationSlot?.name)) {
        return failure("invalid", "Artifact observation slots accept only acquired points");
      }
      if (!node) return failure("incomplete", "No independent Node acquisition is configured");
      if (!inputs.length) return failure("incomplete", "No nonempty observation attempts were selected");
      const authorizedBasis = plan.kind === "complete-finite" ? expected : undefined;
      if (plan.kind === "complete-finite") {
        if (!authorizedBasis?.justification.trim() || !authorizedBasis.inputs.length || !trusted.policy.allowScopedProof || trusted.policy.requiredCoverage !== "complete") {
          return failure("incomplete", "No independently authorized complete finite coverage");
        }
        const authorized = inputKeys(authorizedBasis.inputs);
        const carrier = keySet(scope!.carrier.items);
        if (authorized.size !== authorizedBasis.inputs.length || authorizedBasis.inputs.some((input) => !carrier.has(pointKey(input)))) {
          return failure("invalid", "Independent required inputs are duplicated or outside the declared carrier");
        }
        // Every selected input must be applicable before any execution or counterexample.
        if (inputs.some((input) => !authorized.has(inputKey(input)))) return failure("invalid", "Selected input is outside the independently authorized domain");
      }
      const acquisition = { artifact: concrete.artifact, adapter: concrete.adapter, inputs, timeoutMs };
      const acquired = await observePoint({ observe: node.acquire.bind(node) }, acquisition);
      validateAcquisitionResult(acquisition, acquired);
      observations = acquired.observations;
      const outcomes = new Map<string, Extract<NodeObservation, { receipt: string }>[]>(), reports: VerificationReport[] = [];
      let counterexample: Point | undefined;
      let aggregateRefuted = false;
      let issue: { status: "execution-fault" | "incomplete" | "invalid"; reason: string } | undefined;
      for (const o of observations) {
        const key = inputKey(o.input);
        attempted.push(o.input);
        if ("reason" in o) {
          missing.push(o.input);
          const status = o.kind === "incomplete" ? "incomplete" : "execution-fault";
          if (!issue || status === "execution-fault") issue = { status, reason: o.reason };
          continue;
        }
        const existing = outcomes.get(key) ?? [];
        existing.push(o);
        outcomes.set(key, existing);
        if (!singletonSafe) { completed.push(o.input); continue; }
        let report: VerificationReport;
        try { report = reportFor([...slots, { name: observationSlot!.name, origin: "observation", value: setPoint([o.concrete]) }]); }
        catch (error) {
          if (!(error instanceof RefinementError)) throw error;
          missing.push(o.input); issue = { status: error.status, reason: error.message };
          continue;
        }
        reports.push(report);
        if (report.status === "refuted") {
          if (counterexample === undefined) counterexample = o.concrete;
          completed.push(o.input);
          continue;
        }
        if (report.status !== "verified") {
          missing.push(o.input);
          issue = { status: resultKind(report), reason: report.diagnostic?.reason ?? "Observation judgment did not resolve" };
          continue;
        }
        completed.push(o.input);
      }
      if (counterexample !== undefined) return { status: "refuted", counterexample, evidence: evidence(reports), coverage: coverage() };
      if (issue) return { ...issue, evidence: evidence(reports), coverage: coverage() };
      if (!singletonSafe) {
        const acquiredPoints = [...outcomes.values()].flatMap((items) => items.map(({concrete}) => concrete));
        let report: VerificationReport;
        if (operation) {
          const supplied = slots.find(({ name }) => name === operationSlot)?.value;
          if (!(supplied instanceof RecordPoint) || !(supplied.fields.concrete instanceof RecordPoint)) return failure("incomplete", "Missing operation witness with an independently specified concrete domain");
          for (const [input, obtained] of outcomes) for (const {concrete:point} of obtained) {
            if (!(point instanceof RecordPoint) || !Object.hasOwn(point.fields, "first") || inputKey(point.fields.first) !== input) {
              return failure("invalid", "Acquired operation pair does not identify its actual input");
            }
          }
          const domain = supplied.fields.concrete.fields.domain;
          if (!domain || (expected && !pointsEqual(domain, setPoint(expected.inputs)))) return failure("invalid", "Concrete operation domain does not match independently required inputs");
          const actual = recordPoint({ domain, outcomes: setPoint(acquiredPoints) });
          // Ignore authored outcomes; replace them by the actual pairs and re-admit the entire witness.
          const witness = recordPoint({ ...supplied.fields, concrete: actual });
          report = reportFor([...slots.filter(({ name }) => name !== operationSlot), { name: operationSlot!, origin: "witness", value: witness }], actual);
        } else {
          report = reportFor([...slots, { name: observationSlot!.name, origin: "observation", value: setPoint(acquiredPoints) }]);
        }
        reports.push(report);
        if (report.status !== "verified" && report.status !== "refuted") return { status: resultKind(report), reason: report.diagnostic?.reason ?? "Aggregate evidence did not resolve", evidence: evidence(reports), coverage: coverage() };
        aggregateRefuted = report.status === "refuted";
      }
      if (plan.kind === "sample") return aggregateRefuted
        ? { status: "incomplete", reason: "The selected witness did not cover the sample; an aggregate sample cannot establish complete correspondence", evidence: evidence(reports), coverage: coverage() }
        : { status: "not-falsified", evidence: evidence(reports), coverage: coverage() };
      const required = inputKeys(authorizedBasis!.inputs);
      const missingInputs = authorizedBasis!.inputs.filter((input) => !outcomes.has(inputKey(input)));
      if (missingInputs.length) {
        missing.push(...missingInputs);
        return { status: "incomplete", reason: "Required inputs were not observed", evidence: evidence(reports), coverage: coverage() };
      }
      let outcomeIdentity: unknown;
      if (authorizedBasis!.outcomes.kind === "deterministic") {
        const seen = new Map<string,string>();
        for (const observation of observations) {
          if (!("receipt" in observation)) continue;
          const input = inputKey(observation.input);
          const rawAndAdapted = JSON.stringify([observation.kind, observation.rawDigest, pointKey(observation.concrete)]);
          const previous = seen.get(input);
          if (previous !== undefined && previous !== rawAndAdapted) return {
            status:"invalid", reason:"Observed outcomes contradict the independent determinism premise", evidence:evidence(reports), coverage:coverage(),
          };
          seen.set(input,rawAndAdapted);
        }
        outcomeIdentity = "deterministic";
      } else {
        const known = new Map<string, Set<string>>();
        for (const {input, outcomes} of authorizedBasis!.outcomes.entries) {
          const key = inputKey(input), cases = new Set(outcomes.map(outcomeKey));
          if (!required.has(key) || known.has(key) || !cases.size || cases.size !== outcomes.length) {
            return failure("invalid", "Malformed independent outcome inventory");
          }
          known.set(key,cases);
        }
        if (known.size !== required.size) return failure("invalid", "Malformed independent outcome inventory");
        for (const input of authorizedBasis!.inputs) {
          const key = inputKey(input), allowed = known.get(key)!, actual = new Set(outcomes.get(key)!.map(outcomeKey));
          if ([...actual].some((value) => !allowed.has(value))) return {status:"invalid", reason:"Observed outcomes contradict the independent inventory",
            evidence:evidence(reports), coverage:coverage()};
          if ([...allowed].some((value) => !actual.has(value))) missing.push(input);
        }
        if (missing.length) return { status: "incomplete", reason: "Required outcomes were not observed", evidence: evidence(reports), coverage: coverage() };
        outcomeIdentity = [...known].map(([key, set]) => [key, [...set].sort()]).sort();
      }
      completeness = digest("unvibe-coverage-v2", [authorizedBasis!.authority.id, authorizedBasis!.authority.digest, authorizedBasis!.justification, [...required].sort(), outcomeIdentity]);
      coverageBasis = "exhaustive-input-and-outcome";
      return aggregateRefuted ? { status: "refuted", evidence: evidence(reports), coverage: coverage() }
        : { status: "verified", strength: "scoped", evidence: evidence(reports), coverage: coverage() };
    } catch (error) {
      if (error instanceof PinnedArtifactDrift) return inputDrift(error.message);
      if (error instanceof RefinementError) return failure(error.status, error.message);
      return failure("execution-fault", "Verification or trusted provider failed");
    }
  }
  return Object.freeze({ load: (request: ModelLoadRequest) => registration.load(request), refinement: registration.refinement,
    list: registration.list, instantiate: registration.instantiate, verify,
    async matchesPinnedSource(refinement:Refinement, target:string, absolute:string, selected:readonly string[]) {
      if (!registration.owns(refinement)) return false;
      const {concrete}=refinement.declaration;
      return concrete.kind === "artifact" && concrete.adapter.target === target &&
        (await node?.matchesSource(concrete.artifact,target,absolute,selected)) === true;
    },
    async snapshot(refinement: Refinement, request: VerificationRequest) { return (await prepare(refinement, copyRequest(request))).snapshot; } });
}

export type RefinementRuntime = ReturnType<typeof createUnvibe>;
