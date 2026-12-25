import { compileDeclaration, encodePoint, isPoint, loadModel, pointKey, selectDeclaration, type Point } from "@archeonis/unvibe-language";
import { environmentSchedule, environmentTranscript, scheduleDigest, type EnvironmentSchedule } from "../bindings/environment-tape.ts";
import { resolveBehavior } from "../refinement/concrete-behavior.ts";
import type { OracleOptions } from "../specification/point-oracle.ts";
import { ModelGraphBudgetError, sameCommand } from "./lts.ts";

type RuntimeEvent = Readonly<{
  sequence: number;
  kind: "command" | "passive";
  label: Point;
  input: Point;
  output: Point;
  state?: Point;
  /** Number of consumed environment decisions when the row was captured. */
  clock?: number;
}>;
type RuntimeClock = Readonly<{sequence:number;kind:"clock";clock:number}>;
export type RuntimeObservation = RuntimeEvent | RuntimeClock;
export type RuntimeMonitorOptions = OracleOptions & Readonly<{
  initialState?: Point;
  capture: "complete" | "partial";
  observations: readonly RuntimeObservation[];
  deadline?: Readonly<{
    trigger: Point;
    response: Point;
    withinMs: number;
    clock: Readonly<{schedule:EnvironmentSchedule;transcript:string}>;
  }>;
}>;

type ReportRow = Readonly<{sequence:number;kind:string;label?:string;input?:string;output?:string;state?:string;timeMs?:number}>;
type Status = "observed" | "open" | "refuted";
const limit = 512;

function transcriptTimes(clock: NonNullable<RuntimeMonitorOptions["deadline"]>["clock"]) {
  const schedule = environmentSchedule(clock.schedule);
  const recorded = environmentTranscript(clock.transcript);
  if (recorded.schedule !== scheduleDigest(schedule) || recorded.startMs !== schedule.startMs ||
      JSON.stringify(recorded.consumed) !== JSON.stringify(schedule.steps.slice(0,recorded.consumed.length))) {
    throw new TypeError("Clock transcript does not match the selected environment");
  }
  const times = [schedule.startMs];
  for (const step of recorded.consumed) times.push(step.kind === "clock" ? step.atMs : times.at(-1)!);
  return times;
}

/** Check one captured finite prefix of a linked Behavior model. The capture source
 * must attribute rows to a single execution and faithfully identify omitted rows.
 */
export async function monitorRuntimePrefix(options: RuntimeMonitorOptions) {
  const {capture,observations,deadline,initialState} = options;
  const prefix: ReportRow[] = [];
  let modelDigest: string | undefined;
  let declaration: string | undefined;
  const assumptions = ["Observed states are abstract model points", "Visible actions are captured in execution order"];
  if (deadline) assumptions.push("Rows use clock indexes from the same controlled execution","At most one response is pending per monitored trigger");
  const report = (status: Status, reason: string, extra?:Readonly<{sequence?:number;deadlineMs?:number}>) =>
    ({status,reason,capture,modelDigest,declaration,initialState:initialState === undefined ? undefined : encodePoint(initialState),
      observedPrefix:prefix,assumptions,limit,...extra});
  if (capture !== "complete" && capture !== "partial") throw new TypeError("Runtime capture must be complete or partial");
  if (initialState !== undefined && !isPoint(initialState)) throw new TypeError("Expected an Unvibe initial state");
  if (observations.length === 0) return report("open","empty-capture");
  if (observations.length > limit) return report("open","observation-limit");
  if (initialState === undefined) return report("open","missing-initial-state");
  const loaded = await loadModel({...options,projectRoot:options.projectRoot ?? process.cwd()});
  if (loaded.status !== "loaded") return report("open","model-unavailable");
  const {model} = loaded;
  modelDigest = model.digest;
  const {target} = selectDeclaration(model.specification,options.declaration,options.entry);
  declaration = target.id;
  const claim = compileDeclaration(model.specification,target.id,undefined,options.scope);
  if (claim.kind !== "formed") return report("open","model-unavailable");
  let behavior;
  try { behavior = resolveBehavior(model,claim,options.scope); }
  catch (error) {
    if (error instanceof ModelGraphBudgetError) return report("open","graph-limit");
    throw error;
  }
  if (behavior.kind !== "model") return report("open","model-unavailable");
  const node = behavior.keys.get(pointKey(initialState));
  const stronger = (reason:string,extra?:Readonly<{sequence?:number;deadlineMs?:number}>) => capture === "complete"
    ? report("refuted",reason,extra) : report("open","partial-capture",extra);
  if (node === undefined || !behavior.initial.has(node)) return stronger("illegal-initial-state");
  let possible = behavior.closure([node]);
  const silentIncoming: number[][] = behavior.nodes.map(()=>[]);
  for (const [source,edges] of behavior.outgoing.entries()) {
    for (const edge of edges) if (!edge.visible) silentIncoming[edge.target].push(source);
  }
  function silentPredecessors(target: number) {
    const reached = new Set([target]);
    for (const node of reached) for (const source of silentIncoming[node]) reached.add(source);
    return reached;
  }
  let times: readonly number[] | undefined;
  let trigger: string | undefined;
  let response: string | undefined;
  if (deadline) {
    if (!isPoint(deadline.trigger) || !isPoint(deadline.response) || !Number.isSafeInteger(deadline.withinMs) || deadline.withinMs < 0) {
      throw new TypeError("Invalid runtime deadline");
    }
    trigger = pointKey(deadline.trigger);
    response = pointKey(deadline.response);
    if (trigger === response) throw new TypeError("The trigger and response must have distinct labels");
    try { times = transcriptTimes(deadline.clock); }
    catch { return report("open","clock-unavailable"); }
  }
  let previousClock = 0;
  let orderProblem: {reason:string;sequence:number} | undefined;
  const timedRows: {row:RuntimeObservation;timeMs?:number}[] = [];
  for (const [sequence,row] of observations.entries()) {
    function problem(): string | undefined {
      if (!Number.isSafeInteger(row.sequence) || row.sequence < sequence) return "unordered-observation";
      if (row.sequence > sequence) return "observation-gap";
      if (!times) return row.kind === "clock" ? "clock-unavailable" : undefined;
      const current = row.clock;
      if (current === undefined || !Number.isSafeInteger(current) || current < 0 || current >= times.length) return "clock-unavailable";
      if (current < previousClock) return "unordered-clock";
      previousClock = current;
    }
    const reason = problem();
    if (reason) { orderProblem = {reason,sequence}; break; }
    timedRows.push({row,timeMs:times?.[previousClock]});
  }
  let due: number | undefined;
  for (const {row,timeMs} of timedRows) {
    const {sequence} = row;
    if (row.kind === "clock") {
      prefix.push({sequence,kind:row.kind,timeMs});
    } else {
      if (row.kind !== "command" && row.kind !== "passive" || !isPoint(row.label) || !isPoint(row.input) || !isPoint(row.output) ||
          row.state !== undefined && !isPoint(row.state)) throw new TypeError("Expected Unvibe event observations");
      prefix.push({sequence,kind:row.kind,label:encodePoint(row.label),input:encodePoint(row.input),output:encodePoint(row.output),
        ...(row.state === undefined ? {} : {state:encodePoint(row.state)}),...(timeMs === undefined ? {} : {timeMs})});
      if (row.state === undefined) return report("open","missing-state",{sequence});
      const next = behavior.keys.get(pointKey(row.state));
      if (next === undefined) return stronger("illegal-transition",{sequence});
      const predecessors = silentPredecessors(next);
      const output = pointKey(row.output);
      const matches = [...possible].some(from=>behavior.outgoing[from].some(edge=>
        edge.input === (row.kind === "command") && edge.visible && sameCommand(edge.visible,row) &&
          pointKey(edge.visible.output) === output && predecessors.has(edge.target)));
      if (!matches) return stronger("illegal-transition",{sequence});
      possible = behavior.closure([next]);
    }
    if (timeMs !== undefined) {
      if (due !== undefined && timeMs > due) {
        if (orderProblem) return report("open",orderProblem.reason,{sequence:orderProblem.sequence,deadlineMs:due});
        return stronger("missed-deadline",{sequence,deadlineMs:due});
      }
      if (row.kind !== "clock") {
        const label = pointKey(row.label);
        if (label === response) due = undefined;
        if (label === trigger) {
          if (due !== undefined) return report("open","overlapping-triggers",{sequence,deadlineMs:due});
          due = timeMs+deadline!.withinMs;
          if (!Number.isSafeInteger(due)) return report("open","clock-unavailable",{sequence});
        }
      }
    }
  }
  if (orderProblem) return report("open",orderProblem.reason,{sequence:orderProblem.sequence});
  if (capture === "partial") return report("open","partial-capture",due === undefined ? undefined : {deadlineMs:due});
  if (due !== undefined) return report("open","response-pending",{deadlineMs:due});
  return report("observed","consistent-prefix");
}
