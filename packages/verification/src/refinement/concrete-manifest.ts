import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import { parseStrictJson } from "../core/strict-json.ts";

type DeclarationValue = Readonly<{ declaration: string }>;
type Carrier = Readonly<{ abstractStates: readonly unknown[]; concreteStates: readonly unknown[];
  commands: readonly Readonly<{ tag: string; payload?: unknown }>[] }>;
type TraceScope = Readonly<{ kind: "traces"; maxSteps: number }>;
export type ConcreteManifest = Readonly<{
  sut: Readonly<{ kind: "node"; artifact: string; symbol: string; readState: Readonly<{ method: string }>;
    commands: Readonly<Record<string, Readonly<{ method: string; args: "none" | "payload" }>>> }>;
  carrier: Carrier | DeclarationValue;
  scope: TraceScope | DeclarationValue;
}>;

function compileValidator() {
  const schema = JSON.parse(readFileSync(new URL("../../schema/concrete.schema.json",import.meta.url),"utf8"));
  return new Ajv2020().compile<ConcreteManifest>(schema);
}
let validate: ReturnType<typeof compileValidator> | undefined;
const escapePointer = (name: string) => name.replaceAll("~","~0").replaceAll("/","~1");

export function parseConcreteManifest(text: string): ConcreteManifest {
  const data = parseStrictJson(text);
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
      for (const [key,entry] of Object.entries(value)) exactNumbers(entry,`${path}/${escapePointer(key)}`);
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
async function resolveFile(root: string, base: string, path: string, label: string) {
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
  const artifact = await resolveFile(root,dirname(resolve(root,manifest.requested)),data.sut.artifact,"concrete artifact");
  return { ...manifest,data,artifact:artifact.file,artifactRequested:artifact.requested,digest:createHash("sha256").update(bytes).digest("hex") };
}
