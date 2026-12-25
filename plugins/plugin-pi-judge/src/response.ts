import { types } from "node:util";

/** Snapshot plain binding data without invoking accessors or inherited properties. */
function bindingData(value: unknown, label: string): Record<string,unknown> {
  if (!value || typeof value !== "object" || types.isProxy(value) || ![null,Object.prototype].includes(Object.getPrototypeOf(value))) {
    throw new TypeError(`Invalid ${label}: expected plain binding data`);
  }
  const copy: Record<string,unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value,key)!;
    if (typeof key !== "string" || !("value" in descriptor) || !descriptor.enumerable) {
      throw new TypeError(`Invalid ${label}: ${String(key)} must be an enumerable string data property`);
    }
    copy[key] = descriptor.value;
  }
  return copy;
}

export type JudgeCriterion = Readonly<{ id:string; requirement:string }>;
export type JudgeMaterial = Readonly<{ id:string; text:string; digest:string }>;
export type JudgeRequest = Readonly<{ claim:string; criteria:readonly JudgeCriterion[]; materials:readonly JudgeMaterial[] }>;
export interface JudgeProvider {
  readonly identity: Readonly<{id:string;model:string;version:string;endpoint?:string}>;
  judge(request:JudgeRequest): Promise<unknown>;
}
const text = (value:unknown,max:number): value is string => typeof value === "string" && !!value.trim() && value.length <= max;

function plainEntries(value:unknown,maximum:number):unknown[] {
  if (!Array.isArray(value) || types.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      !value.length || value.length > maximum || Reflect.ownKeys(value).length !== value.length+1) {
    throw new TypeError("Expected a bounded plain judge response array");
  }
  return Array.from({length:value.length},(_,index)=>{
    const slot = Object.getOwnPropertyDescriptor(value,index);
    if (!slot?.enumerable || !("value" in slot)) throw new TypeError("Expected a judge response data entry");
    return slot.value;
  });
}

export function assessJudgeResponse(response:unknown,request:JudgeRequest) {
  const raw = bindingData(response,"judge response");
  if (raw.status === "insufficient") return undefined;
  if (raw.status !== "accepted" && raw.status !== "rejected") throw new TypeError("Unknown judge response");
  const criteria = plainEntries(raw.criteria,request.criteria.length);
  const expected = new Set(request.criteria.map(({id})=>id));
  const entries = criteria.map((item)=>{
    const {id,reason,verdict,references} = bindingData(item,"judge criterion");
    if (typeof id !== "string" || !expected.delete(id) || !text(reason,4000) || (verdict !== "met" && verdict !== "unmet")) throw new TypeError("Invalid judge criterion");
    const citations = plainEntries(references,12).map((reference)=>{
      const {material,quote} = bindingData(reference,"judge citation");
      if (typeof material !== "string" || !text(quote,1500) || !request.materials.find((entry)=>entry.id === material)?.text.includes(quote)) {
        throw new TypeError("Judge citation does not refer to supplied material");
      }
      return {material,quote};
    });
    return {id,reason,verdict,references:citations};
  });
  if (expected.size) throw new TypeError("Incomplete judge response");
  if ((raw.status === "accepted") !== entries.every(({verdict})=>verdict === "met")) throw new TypeError("Judge status contradicts criterion outcomes");
  return entries;
}
