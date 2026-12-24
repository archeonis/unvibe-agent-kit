import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { Ajv2020, type ValidateFunction } from "ajv/dist/2020.js";
import { parseStrictJson } from "../core/strict-json.ts";
import { resolveFile } from "./concrete-manifest.ts";
import type { ModelWitness } from "@archeonis/unvibe-plugin-api";

type ModelManifest = {
  scope: {kind:"finite" | "depth"; maxSteps?:number; workLimit?:number;
    evaluationCarrier?:{declaration:string; provenance:string}};
  invariant?:string; witness?:string; replay?:string; requireProgress?:boolean;
  argumentCases?: {declaration:string; provenance:string};
  fairness?: {kind:"weak" | "strong"; action:string}[];
  stuttering?: "terminal" | "all";
};
export type ModelEvidence = {version:2; identity:string; step:number; proof:ModelWitness};

const ajv = new Ajv2020();
let validateManifest: ValidateFunction<ModelManifest> | undefined;
const int = {type:"integer",minimum:0,maximum:Number.MAX_SAFE_INTEGER};
const record = (properties: Record<string,object>, required = Object.keys(properties)) =>
  ({type:"object",properties,required,additionalProperties:false});
const array = (items: object) => ({type:"array",items});
const tag = (value:string)=>({const:value});
let validateEvidence: ValidateFunction<ModelEvidence> | undefined;
function parseEvidence(text:string) {
  const data = parseStrictJson(text);
  if (typeof data === "object" && data !== null && !("version" in data)) {
    throw new TypeError("Saved model evidence uses the retired format. Remove replay and run the obligation again");
  }
  const check = validateEvidence ??= ajv.compile<ModelEvidence>(record({
    version:{const:2},
    identity:{type:"string",pattern:"^[a-f0-9]{64}$"},
    step:int,
    proof:{oneOf:[
      record({kind:tag("closed"),states:array(int)}),
      record({kind:tag("reachable"),states:array(record({state:int,depth:int,parent:int},["state","depth"]))}),
      record({kind:tag("trace"),states:array({type:"string"}),transitions:array({anyOf:[int,{type:"null"}]}),loopStart:int},
        ["kind","states","transitions"]),
      record({kind:tag("relation"),pairs:{type:"string"}}),
    ]},
  }));
  if (!check(data)) throw new TypeError("Invalid saved model evidence");
  return data;
}

export function validatedModelOptions(value: unknown): ModelManifest {
  const check = validateManifest ??= ajv.compile<ModelManifest>(JSON.parse(readFileSync(new URL("../../schema/model.schema.json",import.meta.url),"utf8")));
  if (!check(value)) throw new TypeError(ajv.errorsText(check.errors));
  return value;
}

const digest = (data:Buffer)=>createHash("sha256").update(data).digest("hex");

export async function readModelManifest(root:string, entry:string, path:string) {
  const manifest = await resolveFile(root,dirname(resolve(root,entry)),path,"model manifest");
  const bytes = await readFile(resolve(root,manifest.file));
  let data: ModelManifest;
  try {
    const value = parseStrictJson(bytes.toString("utf8"),function(_key,value,context) {
      if (typeof value === "number" && (!context || !/^\d+$/u.test(context.source) || !Number.isSafeInteger(value))) {
        throw new TypeError("Expected an exact nonnegative JSON integer");
      }
      return value;
    });
    data = validatedModelOptions(value);
  } catch (error) {
    throw new TypeError(`${manifest.file}: invalid model manifest: ${error instanceof Error ? error.message : String(error)}`,{cause:error});
  }
  if (data.replay === undefined) return {data,manifest,digest:digest(bytes)};
  const replay = await readModelEvidence(root,dirname(resolve(root,manifest.requested)),data.replay);
  return {data,manifest,digest:digest(bytes),replay};
}

export async function readModelEvidence(root:string, base:string, path:string) {
  const file = await resolveFile(root,base,path,"model evidence");
  const saved = await readFile(resolve(root,file.file));
  let evidence: ModelEvidence;
  try { evidence = parseEvidence(saved.toString("utf8")); }
  catch (error) { throw new TypeError(`${file.file}: ${error instanceof Error ? error.message : String(error)}`,{cause:error}); }
  return {...file,digest:digest(saved),evidence};
}
