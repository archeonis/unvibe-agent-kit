import { AssertionError } from "node:assert";
import { createHash } from "node:crypto";
import { fastCheck as fc } from "./bindings/fast-check-runtime.ts";
import { encodePoint, CollectionPoint, RecordPoint, VariantPoint, describeValue, isPoint, pointKey, pointsEqual, unit, type Point } from "@archeonis/unvibe-language";
import { createPointOracle, pointOracleFromSpecification, OracleError, type OracleOptions, type PointOracle } from "./specification/point-oracle.ts";

import { assertArgumentTuple, encodedArguments, evidencePoint, samplingGenerator, verifyCoverageMode, type CoverageMode, type SamplingGenerator } from "./bindings/sampling.ts";
import { caseLimit, prepareDomain, type SamplingDomain } from "./specification/case-domain.ts";
import { targetPaths, type ModelEdge } from "./model/coverage.ts";
import { withSelectedExecutable, type Executable } from "./bindings/selected-executable.ts";
import type { EvidenceValue, Verifier, VerifierRequest, VerifierResult } from "./refinement/verifier-kernel.ts";
import { observerIdentity, pipelineVersion, readPointObservation, validateObserver, type PointObserver } from "./observation.ts";

export type ModelCommand = Readonly<{ label: Point; input: Point }>;
export type ModelObservation = Readonly<{ output: Point; state?: Point }>;
export type ModelEvent = ModelCommand & ModelObservation;
export type ModelTestOptions<T> = OracleOptions & Readonly<{
  args?: readonly Point[];
  runs?: number;
  maxSteps?: number;
  maxEvents?: number;
  seed?: number;
  path?: string;
  adapter: Readonly<{
    reset(): T | Promise<T>;
    resetForArgs?(args: readonly Point[]): T | Promise<T>;
    execute(real: T, command: ModelCommand): ModelObservation | Promise<ModelObservation>;
    poll?(real: T): ModelEvent | undefined | Promise<ModelEvent | undefined>;
    dispose?(real: T): void | Promise<void>;
  }>;
}>;


function requireRecord(value: Point | undefined): RecordPoint["fields"] {
  if (!(value instanceof RecordPoint)) throw new OracleError("Expected an LTS record");
  return value.fields;
}
function requireSet(value: Point | undefined): readonly Point[] {
  if (!(value instanceof CollectionPoint) || value.sort !== "Set") throw new OracleError("Expected an LTS set");
  return value.items;
}
const sameCommand = (a: ModelCommand, b: ModelCommand) => pointsEqual(a.label, b.label) && pointsEqual(a.input, b.input);

function graph(value: Point) {
  const model = requireRecord(value);
  const nodes = requireSet(model.nodes), inputLabels = requireSet(model.inputLabels), labels = requireSet(model.labels), edges = requireSet(model.edges);
  if (nodes.length > 2000 || edges.length > 10_000) throw new OracleError("LTS size exceeds the model testing budget");
  const nodeId = (point: Point) => {
    const index = nodes.findIndex((node) => pointsEqual(node, point));
    if (index < 0) throw new OracleError("LTS edge or state set references an undeclared node");
    return index;
  };
  const initial = requireSet(model.initial).map(nodeId);
  const terminal = new Set(requireSet(model.terminal).map(nodeId));
  if (!initial.length || inputLabels.some((label) => !labels.some((known) => pointsEqual(known, label)))) throw new OracleError("Invalid LTS initial states or input labels");
  const outgoing: ModelEdge[][] = nodes.map(() => []);
  for (const value of edges) {
    const { source, target, observation } = requireRecord(value);
    if (!(observation instanceof VariantPoint)) throw new OracleError("Expected an LTS observation variant");
    const from = nodeId(source), to = nodeId(target);
    if (observation.tag === "Tau" && observation.payload === unit) outgoing[from].push({ id: pointKey(value), target: to, input: false });
    else if (observation.tag === "Visible") {
      const { label, input, output } = requireRecord(observation.payload);
      if (label === undefined || input === undefined || output === undefined || !labels.some((known) => pointsEqual(known, label))) throw new OracleError("Invalid visible LTS edge");
      outgoing[from].push({ id: pointKey(value), target: to, visible: { label, input, output }, input: inputLabels.some((known) => pointsEqual(known, label)) });
    } else throw new OracleError("Invalid LTS observation tag or payload");
  }
  const closure = (states: Iterable<number>): Set<number> => {
    const reached = new Set(states), pending = [...reached];
    while (pending.length) for (const edge of outgoing[pending.pop()!]) {
      if (!edge.visible && !reached.has(edge.target)) { reached.add(edge.target); pending.push(edge.target); }
    }
    return reached;
  };
  return { nodes, outgoing, closure, starting: initial, terminal, initial: closure(initial) };
}

export type ModelProgressClaim = "deadlock-free" | "no-silent-divergence" | "no-preterminal-cycles";
export type ModelProgressReport = Readonly<{
  claim: ModelProgressClaim;
  basis: "finite-model";
  assumptions: "all-edges-no-fairness";
} & ({ status: "verified" } | { status: "refuted"; path: readonly Point[]; cycle?: readonly Point[] })>;

/** Decide a single finite graph property with a path (and cycle where applicable). */
export function checkModelProgress(value: Point, claim: ModelProgressClaim): ModelProgressReport {
  const model = graph(value);
  const report = { claim, basis: "finite-model", assumptions: "all-edges-no-fairness" } as const;
  const parent = new Map<number, number | undefined>(model.starting.map((state) => [state, undefined]));
  const pending = [...parent.keys()];
  const path = (state: number): readonly Point[] => {
    const result = [];
    for (let cursor: number | undefined = state; cursor !== undefined; cursor = parent.get(cursor)) result.push(model.nodes[cursor]);
    return result.reverse();
  };
  for (let i = 0; i < pending.length; i++) {
    const node = pending[i], terminal = model.terminal.has(node);
    if (claim === "deadlock-free" && !terminal && !model.outgoing[node].length) return { ...report, status: "refuted", path: path(node) };
    if (claim !== "deadlock-free" && terminal) continue;
    for (const { target } of model.outgoing[node]) if (!parent.has(target)) { parent.set(target, node); pending.push(target); }
  }
  if (claim !== "deadlock-free") {
    const finished = new Set<number>();
    const neighbors = (node: number) => model.terminal.has(node) ? [] : model.outgoing[node]
      .filter((edge) => claim !== "no-silent-divergence" || !edge.visible).map(({ target }) => target);
    for (const start of pending) {
      if (finished.has(start)) continue;
      const stack = [{ node: start, remaining: neighbors(start) }];
      const visiting = new Map([[start, 0]]);
      while (stack.length) {
        const top = stack.at(-1)!;
        const next = top.remaining.pop();
        if (next === undefined) { visiting.delete(top.node); finished.add(top.node); stack.pop(); continue; }
        if (finished.has(next)) continue;
        const position = visiting.get(next);
        if (position !== undefined) return { ...report, status: "refuted", path: path(next),
          cycle: [...stack.slice(position).map(({ node }) => model.nodes[node]), model.nodes[next]] };
        visiting.set(next, stack.length);
        stack.push({ node: next, remaining: neighbors(next) });
      }
    }
  }
  return { ...report, status: "verified" };
}

class TraceViolation extends Error {
  constructor(readonly trace: readonly string[], readonly observations: readonly (readonly (string | null)[])[]) { super("No model path matches the observation"); }
}

type TraceChoices = readonly (number | ModelCommand)[];
type TraceCase = Readonly<{ args: readonly Point[]; choices: TraceChoices; target?: string }>;

class ModelCounterexample extends AssertionError {
  constructor(message: string, readonly trace: readonly string[], readonly testCase: TraceCase, readonly observations: TraceViolation["observations"],
      readonly seed: number, readonly path: string | null, readonly shrinks: number) { super({ message }); }
}

type ModelGraph = ReturnType<typeof graph>;
type ModelCoverage = {
  args: readonly string[];
  targets: Map<string, readonly ModelCommand[] | undefined>;
  attempted: Set<string>;
  confirmed: Set<string>;
  ambiguous: Set<string>;
};
type ModelProgress = {
  domain: { executed: number };
  planned: ModelCoverage[];
  sampled: Map<string, ModelCoverage>;
  sampledOmitted: number;
  random: { executed: number; skipped: number };
};
type Arbitrary<T> = ReturnType<typeof fc.constant<T>>;
type ModelRunOptions<T> = Omit<ModelTestOptions<T>,keyof OracleOptions> & {
  varying?: boolean;
  includeFixed?: boolean;
  domain?: readonly { args: readonly Point[]; expected: Point }[];
  argsArbitrary?: Arbitrary<readonly Point[]>;
  choiceArbitrary?: Arbitrary<number>;
  maxTargetedTraces?: number;
  replay?: TraceCase;
  onProgress?: (progress: ModelProgress) => void;
};

export async function modelBasedTest<T>(options: ModelTestOptions<T>): Promise<void> {
  await runModelTraces(await createPointOracle(options), options);
}

async function runModelTraces<T>(oracle: PointOracle, options: ModelRunOptions<T>): Promise<void> {
  const { adapter, runs = 100, maxSteps = 30, maxEvents = 100, seed = 0x756e7669, path, maxTargetedTraces } = options;
  if (!Number.isSafeInteger(runs) || runs < 1 || runs > 10000 || !Number.isSafeInteger(maxSteps) || maxSteps < 1 || maxSteps > 1000 || !Number.isSafeInteger(maxEvents) || maxEvents < 1 || maxEvents > 10_000 || !Number.isSafeInteger(seed)) {
    throw new TypeError("Invalid model test runs, seed or step budget");
  }
  if (options.varying && !adapter.resetForArgs) throw new TypeError("Variable model arguments require resetForArgs");
  function modelFor(args: readonly Point[], expected?: Point) {
    if (!oracle.admits(args)) throw new OracleError("Model arguments were not admitted");
    const model = graph(expected === undefined ? oracle.expected(args) : expected);
    if (!adapter.poll && ![...model.initial].some((state) => model.outgoing[state].some(({ input }) => input))) {
      throw new OracleError("No controllable command is reachable from the initial states");
    }
    return model;
  }
  function newCoverage(args: readonly Point[], model: ModelGraph): ModelCoverage {
    return { args: encodedArguments(args), targets: targetPaths(model, maxSteps), attempted: new Set(), confirmed: new Set(), ambiguous: new Set() };
  }
  const progress: ModelProgress = { domain: { executed: 0 }, planned: [], sampled: new Map(), sampledOmitted: 0, random: { executed: 0, skipped: 0 } };
  options.onProgress?.(progress);
  async function runTrace({ args, choices, target }: TraceCase, model: ModelGraph, coverage?: ModelCoverage) {
    const trace: string[] = [];
    const observations: { passive: boolean; label: Point; input: Point; output: Point; state: Point | undefined }[] = [];
    let possible = model.initial;
    const real = options.varying ? await adapter.resetForArgs!(args) : await adapter.reset();
    const optionsAt = (input: boolean) => [...possible].flatMap((state) => model.outgoing[state]).filter((edge) => edge.input === input && edge.visible);
    function observe(edges: readonly ModelEdge[], command: ModelCommand, event: ModelObservation, passive: boolean): void {
      const { label, input } = command;
      if (!event || !isPoint(label) || !isPoint(input) || !isPoint(event.output) || (event.state !== undefined && !isPoint(event.state))) {
        throw new OracleError("Adapter observation must contain Unvibe points");
      }
      const observedState = event.state === undefined ? undefined : model.nodes.findIndex((state) => pointsEqual(state, event.state!));
      const successors = edges.filter(({ visible, target }) => visible && sameCommand(command, visible) && pointsEqual(visible.output, event.output)
        && (observedState === undefined || model.closure([target]).has(observedState)));
      possible = observedState === undefined ? model.closure(successors.map(({ target }) => target))
        : model.closure(successors.length ? [observedState] : []);
      trace.push(`${passive ? "observed " : ""}${describeValue(label)}(${describeValue(input)}) -> ${describeValue(event.output)}${event.state === undefined ? "" : ` at ${describeValue(event.state)}`}`);
      observations.push({ passive, label, input, output: event.output, state: event.state });
      if (!possible.size) throw new TraceViolation(trace, observations.map(({ passive, label, input, output, state }) => [
        passive ? "passive" : "command", evidencePoint(label), evidencePoint(input), evidencePoint(output), state === undefined ? null : evidencePoint(state),
      ]));
      if (coverage) {
        const matches = new Set(successors.map(({ id }) => id));
        for (const id of matches) (matches.size === 1 ? coverage.confirmed : coverage.ambiguous).add(id);
      }
    }
    let eventCount = 0;
    async function drain(): Promise<void> {
      if (!adapter.poll) return;
      for (;;) {
        const event = await adapter.poll(real);
        if (event === undefined) return;
        if (++eventCount > maxEvents) throw new OracleError("Unsolicited observation budget exhausted");
        if (!event) throw new OracleError("Adapter poll did not return an event");
        observe(optionsAt(false), event, event, true);
      }
    }
    let violation: TraceViolation | undefined;
    try {
      if (adapter.poll) await drain();
      for (const choice of choices) {
        const edges = optionsAt(true);
        const offered: ModelCommand[] = [];
        for (const { visible } of edges) if (visible && !offered.some((cmd) => sameCommand(cmd, visible))) offered.push(visible);
        const selected = typeof choice === "number" ? offered[choice % offered.length] : offered.find((command) => sameCommand(command, choice));
        if (!selected) break;
        const command = Object.freeze({ label: selected.label, input: selected.input });
        observe(edges, command, await adapter.execute(real, command), false);
        if (adapter.poll) await drain();
      }
      if (!trace.length && (target === undefined || target === "domain")) throw new OracleError("No command or unsolicited observation was exercised");
      return trace.length !== 0;
    } catch (error) {
      if (error instanceof TraceViolation) violation = error;
      throw error;
    } finally {
      try { await adapter.dispose?.(real); }
      catch (error) { throw violation ?? error; }
    }
  }
  async function deterministic(testCase: TraceCase, model: ModelGraph, coverage?: ModelCoverage) {
    try { return await runTrace(testCase, model, coverage); }
    catch (error) {
      if (!(error instanceof TraceViolation)) throw new OracleError("Model execution or observation unavailable", { cause: error });
      throw new ModelCounterexample(error.message, error.trace, testCase, error.observations, seed, null, 0);
    }
  }
  if (options.replay) {
    await deterministic(options.replay, modelFor(options.replay.args));
    return;
  }
  const fixedArgs = options.args ?? [];
  const fixedModel = options.includeFixed === false ? undefined : modelFor(fixedArgs);
  const domain = (options.domain ?? []).map(({ args, expected }) => ({ args, model: modelFor(args, expected) }));
  const declared = [...domain, ...fixedModel && !domain.some(({ args }) => JSON.stringify(encodedArguments(args)) === JSON.stringify(encodedArguments(fixedArgs)))
    ? [{ args: fixedArgs, model: fixedModel }] : []];
  const prepared = new Map(declared.map((item) => [JSON.stringify(encodedArguments(item.args)), item]));
  const plannedByArgs = new Map<string, ModelCoverage>();
  if (path === undefined) for (const { args, model } of declared) {
    if (maxTargetedTraces === undefined && !domain.length) break;
    const coverage = newCoverage(args, model);
    progress.planned.push(coverage);
    plannedByArgs.set(JSON.stringify(coverage.args), coverage);
    let remaining = maxTargetedTraces ?? 1;
    let ran = false;
    for (const [target, choices] of coverage.targets) {
      if (!remaining || !choices || coverage.confirmed.has(target)) continue;
      remaining--;
      coverage.attempted.add(target);
      ran = await deterministic({ args, choices, target }, model, coverage) || ran;
    }
    if (!ran && domain.some((item) => item.args === args)) {
      const choices = coverage.targets.size ? [0] : [];
      await deterministic({ args, choices, target: "domain" }, model, coverage);
    }
    if (domain.some((item) => item.args === args)) progress.domain.executed++;
  }
  const digit = options.choiceArbitrary?.map((choice) => {
    if (!Number.isSafeInteger(choice) || choice < 0) throw new TypeError("A model choice must be a non-negative safe integer");
    return choice;
  }) ?? fc.nat();
  const digits = fc.array(digit, { minLength: 1, maxLength: maxSteps, size: "max" });
  const argSources: Arbitrary<readonly Point[]>[] = [];
  if (declared.length) argSources.push(fc.constantFrom(...declared.map(({ args }) => args)));
  if (options.argsArbitrary) argSources.splice(0, argSources.length, options.argsArbitrary);
  const variable = domain.length || options.argsArbitrary;
  const cases = variable
    ? fc.tuple(argSources.length === 1 ? argSources[0] : fc.oneof(...argSources), digits).map(([args, choices]) => ({ args, choices }))
    : digits.map((choices) => ({ args: fixedArgs, choices }));
  let unavailable: OracleError | undefined;
  let malformed: TypeError | undefined;
  let witness: TraceCase | undefined;
  const result = await fc.check(fc.asyncProperty(cases, async (testCase) => {
    const { args } = testCase;
    try { assertArgumentTuple(args, oracle.parameters.length); }
    catch (error) { malformed ??= error as TypeError; throw error; }
    try {
      fc.pre(oracle.admits(args));
    } catch (error) {
      if (!(error instanceof OracleError)) throw error;
      unavailable ??= error;
      fc.pre(false);
    }
    try {
      const key = JSON.stringify(encodedArguments(args));
      const known = prepared.get(key);
      const model = known?.model ?? modelFor(args);
      const planned = plannedByArgs.get(key);
      const coverage = planned ?? (options.onProgress ? progress.sampled.get(key) ?? newCoverage(args, model) : undefined);
      await runTrace(testCase, model, coverage);
      if (coverage && !planned) {
        if (progress.sampled.has(key) || progress.sampled.size < 100) progress.sampled.set(key, coverage);
        else progress.sampledOmitted++;
      }
    } catch (error) {
      if (error instanceof TraceViolation) { witness = testCase; throw error; }
      unavailable ??= new OracleError("Model execution or observation unavailable", { cause: error });
      fc.pre(false);
    }
  }), { numRuns: runs, seed, ...(path !== undefined ? { path, endOnFailure: true } : {}) });
  progress.random = { executed: result.numRuns, skipped: result.numSkips };
  if (malformed) throw malformed;
  if (result.failed) {
    const error = result.errorInstance;
    if (error instanceof TypeError) throw error;
    if (!(error instanceof TraceViolation) || !witness) throw unavailable ?? new OracleError("Model execution or observation unavailable");
    if (result.counterexamplePath === null) throw new OracleError("No replay path for model counterexample");
    const testCase = result.counterexample?.[0] ?? witness;
    throw new ModelCounterexample(`${error.message} (seed=${result.seed}, path=${result.counterexamplePath})\n${error.trace.join("\n")}`,
      error.trace, testCase, error.observations, result.seed, result.counterexamplePath, result.numShrinks);
  }
  if (unavailable) throw unavailable;
  if (result.interrupted || result.numRuns < runs) throw new OracleError("Model execution did not finish the required runs");
}

export type ModelVerifierOptions = Pick<ModelTestOptions<unknown>, "args" | "runs" | "maxSteps" | "maxEvents" | "seed" | "path"> & Readonly<{
  inputs?: readonly string[];
  coverage?: CoverageMode;
  domain?: SamplingDomain;
  maxTargetedTraces?: number;
  argsArbitrary?: SamplingGenerator<readonly Point[]>;
  choiceArbitrary?: SamplingGenerator<number>;
}>;
export type { CoverageMode, SamplingGenerator } from "./bindings/sampling.ts";
export type { SamplingDomain } from "./specification/case-domain.ts";

/**
 * A stateful observer for traces. It builds a per-run adapter from the request for a non-executable subject (for example a tracked
 * CLI). Commands and observations are the same Unvibe points as in `PointObserver`; the model and the judgment come from the claim.
 */
export type ModelObserver<T = unknown> = Readonly<{
  id: string;
  version: string;
  target: "source" | "declaration" | "pinned";
  inputs?: readonly string[];
  settings?: EvidenceValue;
  adapter(request: VerifierRequest): ModelTestOptions<T>["adapter"];
}>;

/**
 * Derive a trace observer from a point observer. Each model command becomes one observation of the arguments `[label, input]`;
 * the observed point is the command's output. State is not reported, so the observer must make each command independent of earlier
 * ones (stateful sessions need an adapter that holds state).
 */
export function traceObserver(observer: PointObserver): ModelObserver {
  validateObserver(observer);
  if (observer.target === "executable") throw new TypeError("An executable subject is driven by a driver function, not an observer");
  return Object.freeze({ id: observer.id, version: observer.version, target: observer.target, inputs: observer.inputs, settings: observer.settings,
    adapter: (request: VerifierRequest) => ({
      reset: () => undefined,
      execute: async (_real: unknown, { label, input }: ModelCommand) => ({ output: await readPointObservation(observer, request, [label, input]) }),
    }),
    // The identity of the derived observer is the identity of the observer it wraps.
    source: observer });
}

const digest = (value: unknown) => createHash("sha256").update(String(value)).digest("hex");
const isModelObserver = (value: object): value is ModelObserver => "adapter" in value;

/**
 * Drive the selected executable with a project-supplied driver, or a tracked subject with a `ModelObserver` or a `PointObserver`, against a .uv model.
 * A refutation is reported only after the same trace is reproduced from a fresh run at the reported seed and path. A throwing adapter or an
 * observation that is not a point makes the trace unavailable, which is inconclusive.
 */
export function modelBased<T>(
  driver: ((implementation: Executable) => ModelTestOptions<T>["adapter"]) | ModelObserver<T> | PointObserver,
  { args, runs = 100, maxSteps = 30, maxEvents = 100, seed = 0x756e7669, path, inputs = [],
    coverage, domain, maxTargetedTraces, argsArbitrary, choiceArbitrary }: ModelVerifierOptions = {},
): Verifier {
  verifyCoverageMode(coverage);
  if (args && argsArbitrary) throw new TypeError("Provide either fixed model args or argsArbitrary");
  const targets = maxTargetedTraces ?? (coverage || domain ? 100 : undefined);
  if (targets !== undefined && (!Number.isSafeInteger(targets) || targets < 1 || targets > 10_000)) throw new TypeError("Invalid targeted trace budget");
  const scope = domain && { declaration: domain.declaration, maxCases: caseLimit(domain.declaration, domain.maxCases) };
  const argumentGenerator = samplingGenerator(argsArbitrary);
  const choiceGenerator = samplingGenerator(choiceArbitrary);
  const observer = typeof driver === "function" ? undefined : isModelObserver(driver) ? driver : traceObserver(driver);
  if (observer) validateObserver({ ...observer, observe: () => unit });
  const source = observer && "source" in observer ? (observer as unknown as { source: PointObserver }).source : undefined;
  const points = Object.freeze([...(args ?? [])]);
  const includeFixed = args !== undefined || !scope && !argumentGenerator;
  const tracked = Object.freeze([...new Set([...inputs, ...(observer?.inputs ?? []), ...(argumentGenerator?.inputs ?? []), ...(choiceGenerator?.inputs ?? [])])]);
  const enabled = !!(coverage || scope || targets || argumentGenerator || choiceGenerator);
  return {
    descriptor: { id: "unvibe-model-based", version: `5:${pipelineVersion}:${fc.__version}:${process.version}`, inputs: tracked,
      capabilities: [{ target: observer?.target ?? "executable", bases: ["empirical"] }],
      settings: { args: encodedArguments(points), runs, maxSteps, maxEvents, seed, path: path ?? null, coverage: coverage ?? null,
        domain: scope ?? null, maxTargetedTraces: targets ?? null, argsArbitrary: argumentGenerator?.identity ?? null, choiceArbitrary: choiceGenerator?.identity ?? null,
        observer: observer ? (source ? observerIdentity(source) : { id: observer.id, version: observer.version, settings: observer.settings ?? null, adapterSha256: digest(observer.adapter) }) : null } },
    async verify(request): Promise<VerifierResult> {
      let progress: ModelProgress | undefined;
      const report = (): Record<string, EvidenceValue> => {
        if (!enabled || !progress) return {};
        let remainingEdges = 4_000;
        const describe = ({ args, targets, attempted, confirmed, ambiguous }: ModelCoverage) => {
          const selected = [...targets].slice(0, remainingEdges);
          remainingEdges -= selected.length;
          const passiveConfirmed = [...confirmed].filter((id) => !targets.has(id));
          const passiveAmbiguous = [...ambiguous].filter((id) => !confirmed.has(id) && !targets.has(id));
          return {
            args, totalTargets: targets.size, targetsOmitted: targets.size - selected.length,
            targets: selected.map(([id, route]) => ({
              id, targeted: attempted.has(id), status: confirmed.has(id) ? "confirmed" : ambiguous.has(id) ? "ambiguous" : "unexercised",
              withinStepBudget: route !== undefined,
            })),
            passiveConfirmed: passiveConfirmed.slice(0, 20), passiveConfirmedOmitted: Math.max(0, passiveConfirmed.length - 20),
            passiveAmbiguous: passiveAmbiguous.slice(0, 20), passiveAmbiguousOmitted: Math.max(0, passiveAmbiguous.length - 20),
          };
        };
        return { coverage: {
          domain: { declaration: scope?.declaration ?? null, ...progress.domain },
          planned: progress.planned.slice(0, 100).map(describe), plannedOmitted: Math.max(0, progress.planned.length - 100),
          sampled: [...progress.sampled.values()].map(describe), sampledObservationsOmitted: progress.sampledOmitted, random: progress.random,
        } };
      };
      try {
        const { claim } = request;
        if (observer && request.subject?.kind !== observer.target) return { verdict: "inconclusive", basis: "none", reason: "The observer does not support the selected subject" };
        const oracle = pointOracleFromSpecification(claim.model.specification, { entry: claim.entry, declaration: JSON.parse(claim.declarationId) as string[] });
        const prepared = scope && prepareDomain(request, oracle, scope);
        const varying = !!argumentGenerator || !!prepared?.some(({ args }) => args.length !== 0);
        const attempt = (attemptSeed: number, attemptPath: string | undefined, attemptRuns: number, replay?: TraceCase) => {
          const options = { args: points, includeFixed, domain: prepared, varying, runs: attemptRuns, maxSteps, maxEvents, seed: attemptSeed, path: attemptPath,
            maxTargetedTraces: targets, replay, argsArbitrary: replay ? undefined : argumentGenerator?.create(fc), choiceArbitrary: replay ? undefined : choiceGenerator?.create(fc),
            onProgress: enabled && !progress ? (current: ModelProgress) => { progress = current; } : undefined };
          return observer
            ? runModelTraces(oracle, { ...options, adapter: observer.adapter(request) }).then(() => undefined)
            : withSelectedExecutable(request, async (implementation): Promise<VerifierResult | undefined> => {
              if (!implementation) return { verdict: "invalid", basis: "none", reason: "Selected export is not callable" };
              await runModelTraces(oracle, { ...options, adapter: (driver as (implementation: Executable) => ModelTestOptions<T>["adapter"])(implementation) });
              return undefined;
            }, tracked);
        };
        try {
          const early = await attempt(seed, path, path === undefined ? runs : 1);
          if (early) return early;
        } catch (error) {
          if (!(error instanceof ModelCounterexample)) throw error;
          const args = encodedArguments(error.testCase.args);
          let replayed = false;
          try { await attempt(error.seed, error.path ?? undefined, 1, error.path === null ? error.testCase : undefined); }
          catch (replay) {
            if (replay instanceof TypeError) throw replay;
            replayed = replay instanceof ModelCounterexample && JSON.stringify(replay.observations) === JSON.stringify(error.observations)
              && JSON.stringify(encodedArguments(replay.testCase.args)) === JSON.stringify(args);
          }
          if (!replayed) return { verdict: "inconclusive", basis: "none", reason: "Generated counterexample did not replay from fresh state", detail: report() };
          return { verdict: "refuted", basis: "empirical", reason: error.message,
            detail: { provenance: "specification-derived", trace: error.trace, observations: error.observations, args, seed: error.seed, path: error.path, shrinks: error.shrinks, replayed: true,
              ...(error.testCase.target === undefined ? {} : { case: error.testCase.target }), ...report() } };
        }
        if (path !== undefined) return { verdict: "inconclusive", basis: "none", reason: "Replay did not reproduce a violation", detail: report() };
        const incomplete = !progress?.planned.length || progress.planned.some(({ targets, confirmed }) => [...targets.keys()].some((id) => !confirmed.has(id)));
        if (coverage === "required" && incomplete) return { verdict: "inconclusive", basis: "none", reason: "Required model coverage is incomplete", detail: report() };
        return { verdict: "passed", basis: "empirical", detail: { provenance: "specification-derived", runs, seed, path: null, ...report() } };
      } catch (error) {
        if (error instanceof OracleError) return { verdict: "inconclusive", basis: "none", reason: error.message, ...(enabled ? { detail: report() } : {}) };
        throw error;
      }
    },
  };
}

export type BoundedProgressReport = Readonly<{
  name: string;
  windowMs: number;
  basis: "single-bounded-observation";
  status: "observed" | "refuted" | "incomplete";
}>;

/** A bounded adapter observation is not a fairness or liveness proof. */
export async function observeBoundedProgress(options: Readonly<{
  name: string;
  windowMs: number;
  observe(signal: AbortSignal): Promise<"observed" | "refuted" | "unavailable">;
}>): Promise<BoundedProgressReport> {
  const { name, windowMs, observe } = options;
  if (!name.trim() || !Number.isSafeInteger(windowMs) || windowMs < 1 || windowMs > 60_000) throw new TypeError("Expected a named bounded progress claim and a finite observation window");
  const controller = new AbortController();
  let deadline: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<undefined>((resolve) => { deadline = setTimeout(() => { resolve(undefined); controller.abort(); }, windowMs); });
  const started = performance.now();
  const report = { name, windowMs, basis: "single-bounded-observation" } as const;
  try {
    const value = await Promise.race([Promise.resolve().then(() => observe(controller.signal)), timeout]);
    const elapsed = performance.now() - started;
    return { ...report, status: elapsed <= windowMs && (value === "observed" || value === "refuted") ? value : "incomplete" };
  } catch { return { ...report, status: "incomplete" }; }
  finally { if (deadline !== undefined) clearTimeout(deadline); }
}
