import { AssertionError } from "node:assert";
import fc from "fast-check";
import { CollectionPoint, RecordPoint, VariantPoint, describeValue, pointsEqual, unit, type Point } from "@archeonis/unvibe-language";
import { createPointOracle, OracleError, type OracleOptions } from "./specification/point-oracle.ts";

export type ModelCommand = Readonly<{ label: Point; input: Point }>;
export type ModelObservation = Readonly<{ output: Point; state?: Point }>;
export type ModelTestOptions<T> = OracleOptions & Readonly<{
  args?: readonly Point[];
  runs?: number;
  maxSteps?: number;
  seed?: number;
  path?: string;
  adapter: Readonly<{
    reset(): T | Promise<T>;
    execute(real: T, command: ModelCommand): ModelObservation | Promise<ModelObservation>;
    dispose?(real: T): void | Promise<void>;
  }>;
}>;

type Edge = Readonly<{ target: number; visible?: ModelCommand & { output: Point }; input: boolean }>;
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
  requireSet(model.terminal).forEach(nodeId);
  if (!initial.length || inputLabels.some((label) => !labels.some((known) => pointsEqual(known, label)))) throw new OracleError("Invalid LTS initial states or input labels");
  const outgoing: Edge[][] = nodes.map(() => []);
  for (const value of edges) {
    const { source, target, observation } = requireRecord(value);
    if (!(observation instanceof VariantPoint)) throw new OracleError("Expected an LTS observation variant");
    const from = nodeId(source), to = nodeId(target);
    if (observation.tag === "Tau" && observation.payload === unit) outgoing[from].push({ target: to, input: false });
    else if (observation.tag === "Visible") {
      const { label, input, output } = requireRecord(observation.payload);
      if (label === undefined || input === undefined || output === undefined || !labels.some((known) => pointsEqual(known, label))) throw new OracleError("Invalid visible LTS edge");
      outgoing[from].push({ target: to, visible: { label, input, output }, input: inputLabels.some((known) => pointsEqual(known, label)) });
    } else throw new OracleError("Invalid LTS observation tag or payload");
  }
  const closure = (states: Iterable<number>): Set<number> => {
    const reached = new Set(states), pending = [...reached];
    while (pending.length) for (const edge of outgoing[pending.pop()!]) {
      if (!edge.visible && !reached.has(edge.target)) { reached.add(edge.target); pending.push(edge.target); }
    }
    return reached;
  };
  return { nodes, outgoing, closure, initial: closure(initial) };
}

class TraceViolation extends Error {
  constructor(readonly trace: readonly string[]) { super("No model path matches the observation"); }
}

/** Sample controllable traces from a finite projected Behavior.ValidLTS point. */
export async function modelBasedTest<T>(options: ModelTestOptions<T>): Promise<void> {
  const { adapter, runs = 100, maxSteps = 30, seed = 0x756e7669, path } = options;
  if (!Number.isSafeInteger(runs) || runs < 1 || runs > 10000 || !Number.isSafeInteger(maxSteps) || maxSteps < 1 || maxSteps > 1000 || !Number.isSafeInteger(seed)) {
    throw new TypeError("Invalid model test runs, seed or step budget");
  }
  const oracle = await createPointOracle(options);
  const model = graph(oracle.expected(options.args ?? []));
  if (![...model.initial].some((state) => model.outgoing[state].some(({ input }) => input))) throw new OracleError("No controllable command is reachable from the initial states");
  const digits = fc.array(fc.nat(), { minLength: 1, maxLength: maxSteps, size: "max" });
  const result = await fc.check(fc.asyncProperty(digits, async (choices) => {
    const trace: string[] = [];
    let possible = model.initial;
    const real = await adapter.reset();
    try {
      for (const choice of choices) {
        const edges = [...possible].flatMap((state) => model.outgoing[state]).filter((edge) => edge.input);
        const offered: ModelCommand[] = [];
        for (const { visible } of edges) if (visible && !offered.some((cmd) => sameCommand(cmd, visible))) offered.push(visible);
        if (!offered.length) break;
        const { label, input } = offered[choice % offered.length];
        const command = Object.freeze({ label, input });
        const observed = await adapter.execute(real, command);
        if (!observed || observed.output === undefined) throw new OracleError("Adapter did not return an output point");
        const successors = edges.filter(({ visible }) => visible && sameCommand(command, visible) && pointsEqual(visible.output, observed.output));
        possible = model.closure(successors.map(({ target }) => target));
        if (observed.state !== undefined) possible = model.closure([...possible].filter((state) => pointsEqual(model.nodes[state], observed.state!)));
        trace.push(`${describeValue(label)}(${describeValue(input)}) -> ${describeValue(observed.output)}${observed.state === undefined ? "" : ` at ${describeValue(observed.state)}`}`);
        if (!possible.size) throw new TraceViolation(trace);
      }
    } finally { await adapter.dispose?.(real); }
  }), { numRuns: runs, seed, ...(path !== undefined ? { path } : {}) });
  if (result.failed) {
    const error = result.errorInstance;
    if (!(error instanceof TraceViolation)) throw new OracleError("Model execution or observation unavailable", { cause: error });
    throw new AssertionError({ message: `${error.message} (seed=${result.seed}, path=${result.counterexamplePath})\n${error.trace.join("\n")}` });
  }
}
