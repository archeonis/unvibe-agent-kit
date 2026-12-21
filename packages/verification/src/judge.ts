import { createHash } from "node:crypto";
import { open, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { CollectionPoint, compileDeclaration, RecordPoint } from "@archeonis/unvibe-language";
import { bindingData } from "./refinement/binding-data.ts";
import type { Verifier, VerifierResult } from "./refinement/verifier-kernel.ts";

export type JudgeCriterion = Readonly<{ id:string; requirement:string }>;
export type JudgeMaterial = Readonly<{ id:string; text:string; digest:string }>;
export type JudgeRequest = Readonly<{ claim:string; criteria:readonly JudgeCriterion[]; materials:readonly JudgeMaterial[] }>;
export interface JudgeProvider {
  readonly identity: Readonly<{id:string;model:string;version:string}>;
  judge(request:JudgeRequest): Promise<unknown>;
}
const digest = (value:string)=>createHash("sha256").update(value).digest("hex");
const text = (value:unknown,max:number): value is string => typeof value === "string" && !!value.trim() && value.length <= max;

function criteriaFromClaim(spec:Parameters<typeof compileDeclaration>[0], target:string): readonly JudgeCriterion[] | undefined {
  const formed = compileDeclaration(spec,target);
  if (formed.kind !== "formed" || formed.parameters.length || formed.annotationKind !== "point") return undefined;
  const result = formed.verifyAnnotation([]);
  if (result.kind !== "contract" || !result.satisfied || !(result.observation instanceof CollectionPoint) || result.observation.sort !== "List") return undefined;
  const ids = new Set<string>(), criteria:JudgeCriterion[] = [];
  if (!result.observation.items.length || result.observation.items.length > 32) return undefined;
  for (const point of result.observation.items) {
    if (!(point instanceof RecordPoint) || Object.keys(point.fields).length !== 2) return undefined;
    const {id,requirement} = point.fields;
    if (!text(id,120) || ids.has(id) || !text(requirement,3000)) return undefined;
    ids.add(id);
    criteria.push(Object.freeze({id,requirement}));
  }
  return Object.freeze(criteria);
}

async function material(root:string,path:string,remaining:number): Promise<JudgeMaterial> {
  const absolute = await realpath(resolve(root,path));
  const name = relative(root,absolute);
  if (!name || name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name)) throw new TypeError("Judge material escapes project root");
  const file = await open(absolute,"r");
  try {
    const size = (await file.stat());
    if (!size.isFile() || size.size > remaining) throw new RangeError("Judge material exceeds bounds");
    const bytes = Buffer.alloc(remaining+1);
    let used = 0;
    while (used < bytes.length) {
      const {bytesRead} = await file.read(bytes,used,bytes.length-used,used);
      if (!bytesRead) break;
      used += bytesRead;
    }
    if (used > remaining) throw new RangeError("Judge material exceeds bounds");
    const source = new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes.subarray(0,used));
    return Object.freeze({id:path,text:source,digest:digest(source)});
  } finally { await file.close(); }
}

function assessment(response:unknown,request:JudgeRequest) {
  const raw = bindingData(response,"judge response");
  if (raw.status === "insufficient") return undefined;
  if (raw.status !== "accepted" && raw.status !== "rejected") throw new TypeError("Unknown judge response");
  if (!Array.isArray(raw.criteria) || raw.criteria.length !== request.criteria.length) throw new TypeError("Incomplete judge response");
  const expected = new Set(request.criteria.map(({id})=>id));
  const entries = Array.from(raw.criteria,(item:unknown)=>{
    const {id,reason,verdict,references} = bindingData(item,"judge criterion");
    if (typeof id !== "string" || !expected.delete(id) || !text(reason,4000) || (verdict !== "met" && verdict !== "unmet") ||
        !Array.isArray(references) || !references.length || references.length > 12) throw new TypeError("Invalid judge criterion");
    const citations = Array.from(references,(reference:unknown)=>{
      const {material,quote} = bindingData(reference,"judge citation");
      if (typeof material !== "string" || !text(quote,1500) || !request.materials.find((entry)=>entry.id === material)?.text.includes(quote)) {
        throw new TypeError("Judge citation does not refer to supplied material");
      }
      return {material,quote};
    });
    return {id,reason,verdict,references:citations};
  });
  if ((raw.status === "accepted") !== entries.every(({verdict})=>verdict === "met")) throw new TypeError("Judge status contradicts criterion outcomes");
  return {status:raw.status,criteria:entries};
}

/** A bounded qualitative assessment of a named .uv rubric, not a logical proof. */
export function llmJudge({provider,materials,maxBytes=64_000}: Readonly<{provider:JudgeProvider;materials:readonly string[];maxBytes?:number}>): Verifier {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 262_144 || !materials.length || materials.length > 32 || new Set(materials).size !== materials.length ||
      materials.some((path)=>/[\\:\x00-\x1f*?\[\]{}]/u.test(path) || path.split("/").some((part)=>!part || part === "." || part === ".."))) throw new TypeError("Invalid judge material selection or bounds");
  const ids = Object.freeze([...materials].sort()), identity = Object.freeze({...provider.identity});
  for (const field of [identity.id,identity.model,identity.version]) if (!text(field,200)) throw new TypeError("Invalid judge provider identity");
  return {
    descriptor:{id:"unvibe-llm-judge",version:"1",inputs:ids,settings:{...identity,maxBytes},capabilities:[
      {target:"specification",bases:["qualitative"]},{target:"source",bases:["qualitative"]}]},
    async verify({claim,projectRoot}):Promise<VerifierResult> {
      const criteria = criteriaFromClaim(claim.model.specification,claim.declarationId);
      if (!criteria) return {verdict:"inconclusive",basis:"none",reason:"No supported rubric at the selected claim"};
      const materials:JudgeMaterial[] = [];
      try {
        const root = await realpath(projectRoot);
        let remaining = maxBytes;
        for (const id of ids) {
          const captured = await material(root,id,remaining);
          remaining -= Buffer.byteLength(captured.text);
          materials.push(captured);
        }
      } catch { return {verdict:"inconclusive",basis:"none",reason:"Selected judge material unavailable or over budget"}; }
      const request = Object.freeze({claim:claim.declarationId,criteria,materials:Object.freeze(materials)});
      const response = await provider.judge(request);
      try {
        const judged = assessment(response,request);
        if (!judged) return {verdict:"inconclusive",basis:"none",reason:"Judge reported insufficient evidence"};
        return {verdict:judged.status === "accepted" ? "passed" : "refuted",basis:"qualitative",
          detail:{...judged,provider:identity,rubric:digest(JSON.stringify(criteria)),materials:materials.map(({id,digest})=>({id,digest}))}};
      } catch { return {verdict:"invalid",basis:"none",reason:"Judge response did not satisfy the assessment contract"}; }
    },
  };
}
