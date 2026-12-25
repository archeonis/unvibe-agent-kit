import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Ajv2020, type ValidateFunction } from "ajv/dist/2020.js";
import { parseStrictJson } from "../core/strict-json.ts";
import { resolveFile } from "./file-availability.ts";
import type { ModelTrace, ModelWitness } from "@archeonis/unvibe-plugin-api";

export type ModelEvidence = Readonly<{identity:string;step:number} & (
  {version:2;proof:ModelWitness} | {version:3;proof:ModelTrace | Extract<ModelWitness,{kind:"assignment"}>}
)>;

const ajv = new Ajv2020();
const int = {type:"integer",minimum:0,maximum:Number.MAX_SAFE_INTEGER};
const record = (properties: Record<string,object>, required = Object.keys(properties)) =>
  ({type:"object",properties,required,additionalProperties:false});
const array = (items: object) => ({type:"array",items});
const tag = (value:string)=>({const:value});
const identity = {type:"string",pattern:"^[a-f0-9]{64}$"};
let validateEvidence: ValidateFunction<ModelEvidence> | undefined;
function parseEvidence(text:string) {
  const data = parseStrictJson(text);
  if (typeof data === "object" && data !== null && !("version" in data)) {
    throw new TypeError("Saved model evidence uses the retired format. Remove replay and run the obligation again");
  }
  const check = validateEvidence ??= ajv.compile<ModelEvidence>({oneOf:[record({
    version:{const:2},
    identity,
    step:int,
    proof:{oneOf:[
      record({kind:tag("closed"),states:array(int)}),
      record({kind:tag("reachable"),states:array(record({state:int,depth:int,parent:int},["state","depth"]))}),
      record({kind:tag("trace"),states:array({type:"string"}),transitions:array({anyOf:[int,{type:"null"}]}),loopStart:int},
        ["kind","states","transitions"]),
      record({kind:tag("relation"),pairs:{type:"string"}}),
    ]},
  }),record({
    version:{const:3},identity,step:int,
    proof:{oneOf:[
      record({kind:tag("trace"),states:array({type:"string"}),transitions:array({anyOf:[identity,{type:"null"}]}),loopStart:int},
        ["kind","states","transitions"]),
      record({kind:tag("assignment"),values:{type:"object",additionalProperties:{type:"string"}}}),
    ]},
  })]});
  if (!check(data)) throw new TypeError("Invalid saved model evidence");
  return data;
}

const digest = (data:Buffer)=>createHash("sha256").update(data).digest("hex");

export async function readModelEvidence(root:string, base:string, path:string) {
  const file = await resolveFile(root,base,path,"model evidence");
  const saved = await readFile(resolve(root,file.file));
  let evidence: ModelEvidence;
  try { evidence = parseEvidence(saved.toString("utf8")); }
  catch (error) { throw new TypeError(`${file.file}: ${error instanceof Error ? error.message : String(error)}`,{cause:error}); }
  return {...file,digest:digest(saved),evidence};
}
