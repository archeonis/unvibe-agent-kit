import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import { parseStrictJson } from "../core/strict-json.ts";

export type DeclarationValue = Readonly<{ declaration: string }>;
type Carrier = Readonly<{ abstractStates: readonly unknown[]; concreteStates: readonly unknown[];
  commands: readonly Readonly<{ tag: string; payload?: unknown }>[] }>;
type TraceScope = Readonly<{ kind: "traces"; maxSteps: number; evaluationCarrier?: readonly unknown[] }>;
export type TraceManifest = Readonly<{
  sut: Readonly<{ kind: "node"; artifact: string; symbol: string; inputs?: readonly string[]; readState: Readonly<{ method: string }>;
    poll?: Readonly<{method: string}>;
    commands: Readonly<Record<string, Readonly<{ method: string; args: "none" | "payload"; label?: DeclarationValue }>>> }>;
  carrier: Carrier | Pick<Carrier,"concreteStates"> | DeclarationValue;
  scope: TraceScope | DeclarationValue;
}>;
export type ObservationManifest = Readonly<{
  sut: Readonly<{ kind: "observer"; package?: string; observation: string; setup?: string }>;
  carrier: Readonly<Record<string,never>> | DeclarationValue;
  scope: Readonly<{kind:"each" | "dataset"; sources:string | DeclarationValue; expect?:DeclarationValue; message?:string}> | DeclarationValue;
}>;
export type OperationManifest = Readonly<{
  sut: Readonly<{kind:"function"; artifact:string; symbol:string; inputs?:readonly string[]; integers?:"bigint" | "number"}>;
  carrier: Readonly<{cases?:readonly (readonly unknown[])[]}> | DeclarationValue;
  scope: Readonly<{kind:"inputs"; runs?:number; seed?:number; maxLength?:number}> | DeclarationValue;
}>;
export type ConcreteManifest = TraceManifest | ObservationManifest | OperationManifest;
export function isTraceManifest(data: ConcreteManifest): data is TraceManifest { return data.sut.kind === "node"; }
export function isOperationManifest(data: ConcreteManifest): data is OperationManifest { return data.sut.kind === "function"; }
export function isObservationManifest(data: ConcreteManifest): data is ObservationManifest { return data.sut.kind === "observer"; }

function compileValidator() {
  const schema = JSON.parse(readFileSync(new URL("../../schema/concrete.schema.json",import.meta.url),"utf8"));
  return new Ajv2020().compile<ConcreteManifest>(schema);
}
let validate: ReturnType<typeof compileValidator> | undefined;
const escapePointer = (name: string) => name.replaceAll("~","~0").replaceAll("/","~1");

export function parseConcreteManifest(text: string): ConcreteManifest {
  const nonIntegerTokens = new WeakMap<object,Set<string>>();
  const data = parseStrictJson(text,function(key,value,context) {
    if (typeof value === "number" && (!context || !/^-?\d+$/u.test(context.source))) {
      const keys = nonIntegerTokens.get(this) ?? new Set<string>();
      keys.add(key);
      nonIntegerTokens.set(this,keys);
    }
    return value;
  });
  const check = validate ??= compileValidator();
  if (!check(data)) {
    const error = check.errors![0];
    const field = error.keyword === "additionalProperties" ? error.params.additionalProperty
      : error.keyword === "required" ? error.params.missingProperty : undefined;
    const path = field === undefined ? error.instancePath : `${error.instancePath}/${escapePointer(field)}`;
    throw new TypeError(`Invalid concrete manifest schema at ${path || "/"}: ${error.message}`);
  }
  function exactNumbers(value: unknown, path: string): void {
    if (typeof value === "number" && !Number.isSafeInteger(value)) throw new TypeError(`Unsafe JSON number at ${path}`);
    if (value !== null && typeof value === "object") {
      for (const [key,entry] of Object.entries(value)) {
        const pointer = `${path}/${escapePointer(key)}`;
        if (nonIntegerTokens.get(value)?.has(key)) throw new TypeError(`Unsafe JSON number at ${pointer}: use a plain integer or a .uv declaration`);
        exactNumbers(entry,pointer);
      }
    }
  }
  exactNumbers(data,"");
  return data;
}

function relativeFile(root: string, absolute: string, label: string): string {
  const name = relative(root,absolute);
  if (!name || name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name)) {
    throw new TypeError(`${label} escapes the project`);
  }
  return name.split(sep).join("/");
}
export async function resolveFile(root: string, base: string, path: string, label: string) {
  if (isAbsolute(path) || /[\\:\x00-\x1f]/u.test(path)) throw new TypeError(`Invalid ${label} path`);
  const absolute = resolve(base,path);
  const requested = relativeFile(root,absolute,label);
  const canonical = await realpath(absolute);
  const file = relativeFile(root,canonical,label);
  if (!(await stat(canonical)).isFile()) throw new TypeError(`${label} is not a regular file`);
  return { requested,file };
}

export async function readConcreteManifest(root: string, entry: string, path: string) {
  const manifest = await resolveFile(root,dirname(resolve(root,entry)),path,"concrete manifest");
  const bytes = await readFile(resolve(root,manifest.file));
  let data: ConcreteManifest;
  try { data = parseConcreteManifest(bytes.toString("utf8")); }
  catch (error) { throw new TypeError(`${manifest.file}: ${error instanceof Error ? error.message : String(error)}`,{cause:error}); }
  const base = dirname(resolve(root,manifest.requested));
  const artifact = isObservationManifest(data) ? undefined : await resolveFile(root,base,data.sut.artifact,"concrete artifact");
  const setup = isObservationManifest(data) && data.sut.setup ? await resolveFile(root,base,data.sut.setup,"observer setup") : undefined;
  return { ...manifest,data,artifact:artifact?.file,artifactRequested:artifact?.requested,setup,digest:createHash("sha256").update(bytes).digest("hex") };
}
