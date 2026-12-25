import { createHash } from "node:crypto";
import { CollectionPoint, RecordPoint, encodePoint, findDeclaration, pointKey, setPoint,
  type Point, type ResolvedModel } from "@archeonis/unvibe-language";
import { resolveLinkedPoint } from "./linked-point.ts";

export type OperationSample = Readonly<{input:Point; setup:Point}>;
export type TraceSample = Readonly<{state:Point; setup:Point; commands:readonly Point[] | undefined}>;

function set(value:Point | undefined, field:string) {
  if (!(value instanceof CollectionPoint) || value.sort !== "Set") throw new TypeError("Sampling scope requires a set for "+field);
  return value.items;
}

function fields(point:Point, required:readonly string[], optional:readonly string[] = []) {
  if (!(point instanceof RecordPoint) || required.some(name=>!Object.hasOwn(point.fields,name)) ||
      Object.keys(point.fields).some(name=>![...required,...optional].includes(name))) {
    throw new TypeError("Invalid sampling scope record. Expected "+required.join(", "));
  }
  return point.fields;
}

export function sharedScope(model:ResolvedModel, entry:string, name:string) {
  const declaration = findDeclaration(model.specification,name,entry).id;
  const point = resolveLinkedPoint(model,entry,{declaration:name});
  const scope = fields(point,["carrier"],["operations","traces","maxSteps"]);
  const carrier = set(scope.carrier,"carrier");
  const maximum = scope.maxSteps;
  if (maximum !== undefined && (typeof maximum !== "bigint" || maximum < 0n || maximum > 128n)) {
    throw new TypeError("Sampling maxSteps must be between 0 and 128");
  }
  const contains = new Set(carrier.map(pointKey));
  const order = (rows:readonly Point[]) => [...rows].sort((a,b)=>{
    const x = pointKey(a), y = pointKey(b);
    return x < y ? -1 : x > y ? 1 : 0;
  });
  const operations = scope.operations === undefined ? undefined : order(set(scope.operations,"operations")).map((row):OperationSample=>{
    const {input,setup} = fields(row,["input","setup"]);
    if (!contains.has(pointKey(input))) throw new TypeError("Operation sample is outside the shared carrier");
    return {input,setup};
  });
  const traces = scope.traces === undefined ? undefined : order(set(scope.traces,"traces")).map((row):TraceSample=>{
    const {state,setup,commands} = fields(row,["state","setup"],["commands"]);
    if (!contains.has(pointKey(state))) throw new TypeError("Initial sample is outside the shared carrier");
    if (commands !== undefined && (!(commands instanceof CollectionPoint) || commands.sort !== "List")) {
      throw new TypeError("Trace sample commands must be an ordered list");
    }
    const items = (commands as CollectionPoint<"List"> | undefined)?.items;
    if (items && maximum !== undefined && items.length > maximum) throw new TypeError("Trace sample exceeds the shared depth");
    return {state,setup,commands:items};
  });
  const digest = createHash("sha256").update(JSON.stringify([1,declaration,pointKey(point)])).digest("hex");
  return {identity:{declaration,digest},carrier:order(carrier).map(encodePoint),operations,traces,
    evaluation:{carrier:setPoint(carrier),provenance:declaration,completeness:"complete" as const},
    maxSteps:maximum === undefined ? undefined : Number(maximum)};
}

export type SharedScope = ReturnType<typeof sharedScope>;
