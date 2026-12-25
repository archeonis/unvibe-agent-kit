import { pointsEqual, type Point } from "@archeonis/unvibe-language";
import { samplingRuntime, samplingVerifier } from "../bindings/fast-check-runtime.ts";
import { withSelectedExecutable } from "../bindings/selected-executable.ts";
import { encodedArguments, evidencePoint, samplingGenerator, verifyCoverageMode, type CoverageMode, type SamplingGenerator } from "../bindings/sampling.ts";
import { caseLimit, prepareDomain, type SamplingDomain } from "../specification/case-domain.ts";
import { pointOracleFromSpecification, OracleError } from "../specification/point-oracle.ts";
import type { EvidenceValue, Verifier, VerifierResult } from "../refinement/verifier-kernel.ts";
import { observerIdentity, pipelineVersion, readPointObservation, validateObserver, type PointObserver } from "../observation.ts";
import { boundaryCandidates, collectionLimits, type CollectionMaxLength } from "./generation.ts";
import { DeterministicPropertyCounterexample, PropertyCounterexample, runPointProperties, type PropertyProgress, type PropertyTestOptions } from "./property.ts";

export type PropertyVerifierOptions = Pick<PropertyTestOptions,"runs"|"seed"|"path"|"numbers"|"bounds"|"samples"> & Readonly<{
  inputs?: readonly string[];
  observe?: PointObserver;
  coverage?: CoverageMode;
  domain?: SamplingDomain;
  collectionMaxLength?: CollectionMaxLength;
  arbitrary?: SamplingGenerator<readonly Point[]>;
  /** Recheck a deterministic case using the existing property oracle and fresh-state replay. */
  modelCase?: Readonly<{caseId:string;args:readonly Point[]}>;
  /** Draw only from the provided domain or generator when false. */
  deriveArguments?: boolean;
}>;

export function properties({
  runs = 200, seed = 0x756e7669, path, numbers = false, bounds = { min: -1000n, max: 1000n }, samples = 20_000,
  inputs = [], observe: observer, coverage, domain, collectionMaxLength, arbitrary, deriveArguments = true, modelCase,
}: PropertyVerifierOptions = {}): Verifier {
  if (observer) validateObserver(observer);
  if (modelCase && path !== undefined) throw new TypeError("A model case has its own replay identity");
  const fixedCase = modelCase && Object.freeze({caseId:modelCase.caseId,args:Object.freeze([...modelCase.args])});
  verifyCoverageMode(coverage);
  const scope = domain && { declaration: domain.declaration, maxCases: caseLimit(domain.declaration, domain.maxCases) };
  const limits = Object.freeze({ min: bounds.min, max: bounds.max });
  const sizes = collectionLimits(collectionMaxLength);
  const generator = samplingGenerator(arbitrary);
  const tracked = Object.freeze([...new Set([...inputs, ...(observer?.inputs ?? []), ...(generator?.inputs ?? [])])]);
  const enabled = coverage !== undefined || scope !== undefined || collectionMaxLength !== undefined || generator !== undefined;
  return samplingVerifier({
    descriptor: { id: "unvibe-properties", version: `4:${pipelineVersion}:${process.version}`, inputs: tracked,
      capabilities: [{ target: observer?.target ?? "executable", bases: ["empirical"] }],
      settings: { runs, seed, path: path ?? null, numbers, samples, bounds: [limits.min.toString(), limits.max.toString()],
        ...(fixedCase ? {modelCase:{id:fixedCase.caseId,args:encodedArguments(fixedCase.args)}} : {}),
        coverage: coverage ?? null, domain: scope ?? null, collectionMaxLength: sizes, arbitrary: generator?.identity ?? null,
        observer: observer ? observerIdentity(observer) : null, ...(deriveArguments ? {} : {deriveArguments}) } },
    async verify(request): Promise<VerifierResult> {
      let progress: PropertyProgress | undefined;
      const report = (): Record<string, EvidenceValue> => enabled && progress ? { coverage: { ...progress, domain: { declaration: scope?.declaration ?? null, ...progress.domain }, collectionMaxLength: sizes } } : {};
      try {
        const { claim } = request;
        const fc = await samplingRuntime(request.projectRoot, "pbt", request.confirmInputs);
        const oracle = pointOracleFromSpecification(claim.model.specification, { entry: claim.entry, declaration: JSON.parse(claim.declarationId) as string[] });
        if (fixedCase) {
          if (!oracle.admits(fixedCase.args)) return {verdict:"invalid",basis:"none",reason:"The point contract does not admit the model witness"};
          oracle.expected(fixedCase.args);
        }
        if (observer && request.subject?.kind !== observer.target) return { verdict: "inconclusive", basis: "none", reason: "The observer does not support the selected subject" };
        const prepared = scope && prepareDomain(request, oracle, scope);
        const boundaries = deriveArguments && coverage && path === undefined ? boundaryCandidates(fc, oracle.parameters, limits, sizes, seed) : undefined;
        function run(attemptSeed: number, attemptPath?: string, replay?: DeterministicPropertyCounterexample) {
          const fixed = replay ?? fixedCase;
          const options = {
            runs: attemptPath === undefined ? runs : 1, seed: attemptSeed, path: attemptPath, numbers, bounds: limits,
            samples, collectionMaxLength: sizes, sampleDomain: prepared, deriveArguments,
            domain: attemptPath === undefined ? prepared : undefined, boundaries: attemptPath === undefined ? boundaries : undefined,
            replay: fixed && { caseId: fixed.caseId, args: fixed.args },
            arbitrary: !fixed && generator ? generator.create(fc) : undefined,
            onProgress: !progress ? (current: PropertyProgress) => { progress = current; } : undefined,
          };
          return observer
            ? runPointProperties(oracle, { ...options, observe: (args) => readPointObservation(observer, request, args) }, fc)
            : withSelectedExecutable(request, async (implementation) => {
              if (!implementation) throw new OracleError("Selected export is not callable");
              await runPointProperties(oracle, { ...options, implementation }, fc);
            }, tracked);
        }
        try { await run(seed, path); }
        catch (error) {
          if (!(error instanceof PropertyCounterexample || error instanceof DeterministicPropertyCounterexample)) throw error;
          const args = encodedArguments(error.args);
          const generated = error instanceof PropertyCounterexample;
          const observed = generated ? error.observed : error.violation.observed;
          let replayed = false;
          try { await run(generated ? error.seed : seed, generated ? error.path : undefined, generated ? undefined : error); }
          catch (replay) {
            if (replay instanceof TypeError) throw replay;
            if (replay instanceof PropertyCounterexample || replay instanceof DeterministicPropertyCounterexample) {
              const actual = replay instanceof PropertyCounterexample ? replay.observed : replay.violation.observed;
              replayed = replay.message === error.message && JSON.stringify(encodedArguments(replay.args)) === JSON.stringify(args)
                && (actual === undefined ? observed === undefined : observed !== undefined && pointsEqual(actual, observed));
            }
          }
          if (!replayed) return { verdict: "inconclusive", basis: "none", reason: "Generated counterexample did not replay from fresh state", detail: report() };
          return { verdict: "refuted", basis: "empirical", reason: error.message,
            detail: { provenance: "specification-derived", args, expected: evidencePoint(oracle.expected(error.args)),
              ...(observed === undefined ? {} : { actual: evidencePoint(observed) }),
              ...(generated ? { seed: error.seed, path: error.path, shrinks: error.shrinks } : { case: error.caseId, seed }),
              replayed: true, ...report() } };
        }
        if (path !== undefined) return { verdict: "inconclusive", basis: "none", reason: "Replay did not reproduce a violation", detail: report() };
        if (coverage === "required" && progress?.groups.some((group) => group.status === "open")) {
          return { verdict: "inconclusive", basis: "none", reason: "Required property coverage is incomplete", detail: report() };
        }
        return { verdict: "passed", basis: "empirical", detail: { provenance: "specification-derived", runs, seed, path: null,
          ...(fixedCase ? {case:fixedCase.caseId,args:encodedArguments(fixedCase.args)} : {}), ...report() } };
      } catch (error) {
        if (error instanceof OracleError) return { verdict: "inconclusive", basis: "none", reason: error.message, ...(enabled ? { detail: report() } : {}) };
        throw error;
      }
    },
  }, "pbt");
}
