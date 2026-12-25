import { compileDeclaration, findAstDeclaration, pointKey, variantPoint, type EvaluationScope, type FormedDeclaration, type Point,
  type QuotedPoint, type ResolvedModel, type VariantPoint } from "@archeonis/unvibe-language";
import { graph } from "../model/lts.ts";
import { OracleError } from "../specification/point-oracle.ts";
import { behaviorSource } from "./concrete-model.ts";

const machine = '["Behavior","ValidMachine"]';
const lts = '["Behavior","ValidLTS"]';
const project = '["Behavior","Project"]';

export class UnsupportedBehaviorModel extends TypeError {}

export function resolveBehavior(model: ResolvedModel, claim: FormedDeclaration, scope?: EvaluationScope) {
  const specification = model.specification;
  const type = claim.resultApplication([],[machine,lts]);
  if (type.kind !== "result-application" || !type.application ||
      findAstDeclaration(specification,type.application.declarationId)?.span.file !== behaviorSource) {
    throw new UnsupportedBehaviorModel("Behavior requires a point of the bundled Behavior.ValidMachine or Behavior.ValidLTS, including linked aliases");
  }
  const value = claim.verifyAnnotation([]);
  if (value.kind !== "contract") {
    if (value.kind === "incomplete" || value.kind === "undefined" || value.kind === "exhausted" || value.kind === "unsupported") {
      return {kind:"open" as const,reason:value.reason};
    }
    throw new TypeError(`Cannot evaluate behavior model: ${value.reason}`);
  }
  if (!value.satisfied || value.observation === undefined) {
    throw new TypeError("Behavior model does not satisfy its declared contract");
  }
  let projected = value.observation;
  if (type.application.declarationId === machine) {
    const quoted = type.application.args as readonly QuotedPoint[];
    const projection = compileDeclaration(specification,project,new Map(quoted.map((argument,index)=>[index,argument])),scope);
    if (projection.kind !== "formed") throw new TypeError(projection.reason);
    const result = projection.verifyAnnotation([...quoted,value.observation]);
    if (result.kind === "incomplete" || result.kind === "undefined" || result.kind === "exhausted" || result.kind === "unsupported") {
      return {kind:"open" as const,reason:result.reason};
    }
    if (result.kind !== "contract" || !result.satisfied || result.observation === undefined) {
      throw new TypeError("Behavior.Project did not produce a valid LTS");
    }
    projected = result.observation;
  }
  const behavior = graph(projected);
  const keys = new Map(behavior.nodes.map((node,index)=>[pointKey(node),index]));
  return {kind:"model" as const,...behavior,keys};
}

export function behaviorCommands(behavior: ReturnType<typeof graph>) {
  const labels = new Map<string,Point>();
  const commands = new Map<string,VariantPoint>();
  for (const index of reachableBehavior(behavior,behavior.initial,true)) for (const edge of behavior.outgoing[index]) {
    if (!edge.input || !edge.visible) continue;
    const label = edge.visible.label;
    const key = pointKey(label);
    const tag = typeof label === "string" ? label : "\0"+key;
    const previous = labels.get(tag);
    if (previous !== undefined && pointKey(previous) !== key) throw new TypeError("Ambiguous concrete command label: "+tag);
    labels.set(tag,label);
    const command = variantPoint(tag,edge.visible.input);
    commands.set(pointKey(command),command);
  }
  return {commands:[...commands.values()],labels};
}

function reachableBehavior(behavior: ReturnType<typeof graph>, start: Iterable<number>, includeInputs: boolean) {
  const pending = [...new Set(start)], reached = new Set(pending);
  for (let index=0; index<pending.length; index++) for (const edge of behavior.outgoing[pending[index]]) {
    if ((!includeInputs && edge.input) || reached.has(edge.target)) continue;
    reached.add(edge.target);
    pending.push(edge.target);
  }
  return reached;
}

export function behaviorCanEmit(behavior: ReturnType<typeof graph>) {
  return [...reachableBehavior(behavior,behavior.initial,true)].some((index)=>
    behavior.outgoing[index].some((edge)=>edge.visible && !edge.input));
}

type ResolvedBehavior = Extract<ReturnType<typeof resolveBehavior>,{kind:"model"}>;

export function passiveReachable(behavior: ResolvedBehavior, states: readonly Point[]) {
  return [...reachableBehavior(behavior,states.map((state)=>behavior.keys.get(pointKey(state))!),false)]
    .map((index)=>behavior.nodes[index]);
}

export function behaviorSuccessors(behavior: ResolvedBehavior, states: readonly Point[],
  command: {label: Point; input: Point}, offered: boolean) {
  return states.flatMap((state)=>{
    const node = behavior.keys.get(pointKey(state));
    if (node === undefined) throw new OracleError("State is outside the projected behavior");
    return behavior.outgoing[node].flatMap((edge)=>
      edge.input === offered && edge.visible && pointKey(edge.visible.label) === pointKey(command.label) &&
      pointKey(edge.visible.input) === pointKey(command.input)
        ? [...behavior.closure([edge.target])].map((target)=>({next:behavior.nodes[target],output:edge.visible!.output})) : []);
  });
}
