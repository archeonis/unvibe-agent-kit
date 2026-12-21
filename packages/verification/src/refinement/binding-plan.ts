import { globSync } from "node:fs";
import { readFile, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { loadModel, selectDeclaration, type ResolvedModel } from "@archeonis/unvibe-language";
import type { RefinementBinding, SubjectReference } from "./binding.ts";

export type PlannedSubject = Readonly<SubjectReference & { files: readonly string[] }>;
export type PlannedVerifier = Readonly<{ id: string; key: string; required: boolean; verifier: object }>;
export type PlannedObligation = Readonly<{
  id: string; file: string; key: string; kind: RefinementBinding["kind"];
  claim: Readonly<{ model: ResolvedModel; entry: string; declarationId: string }>;
  subject?: PlannedSubject; verifiers: readonly PlannedVerifier[];
}>;
export type VerificationPlanInventory = Readonly<{ projectRoot: string; obligations: readonly PlannedObligation[] }>;
export type BindingPlanOptions = Readonly<{
  projectRoot?: string;
  bindingFiles?: readonly string[];
  /** Optional host module loader; returns the module's default export. */
  loadBindings?: (absolute: string, projectRelative: string) => Promise<unknown>;
}>;

const record = (value: unknown): value is Record<string,unknown> => !!value && typeof value === "object" &&
  [null,Object.prototype].includes(Object.getPrototypeOf(value));
const identifier = (value: unknown): value is string => typeof value === "string" && !!value && value === value.trim() && !/[\x00-\x1f]/u.test(value);
const bindingName = /\.refinement\.(ts|mts)$/u;
const ignored = (name: string) => name === "node_modules" || name === ".git";
const defaultLoader = async (absolute: string) => (await import(pathToFileURL(absolute).href)).default as unknown;

function within(root: string, absolute: string): string {
  const name = relative(root,absolute);
  if (!name || name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name)) throw new TypeError(`Binding path escapes project: ${absolute}`);
  return name.split(sep).join("/");
}
async function canonicalFile(root: string, absolute: string) {
  within(root,absolute);
  const file = await realpath(absolute);
  const name = within(root,file);
  if (!(await stat(file)).isFile()) throw new TypeError(`Expected a regular file: ${name}`);
  return name;
}
function pathReference(root: string, base: string, value: unknown): string {
  if (!identifier(value) || isAbsolute(value)) throw new TypeError("Expected a relative binding path");
  return within(root,resolve(base,value));
}
async function resolveSubject(root: string, base: string, value: unknown): Promise<PlannedSubject> {
  if (!record(value)) throw new TypeError("Invalid binding subject");
  const path = pathReference(root,base,value.path);
  if (value.kind === "source") {
    const candidates = globSync(path,{cwd:root,exclude:ignored});
    const files = [...new Set(await Promise.all(candidates.map((file)=>canonicalFile(root,resolve(root,file)))))].sort();
    if (!files.length) throw new TypeError(`No files match subject ${path}`);
    return Object.freeze({kind:"source",path,files:Object.freeze(files)});
  }
  if ((value.kind !== "executable" && value.kind !== "declaration" && value.kind !== "pinned") || !identifier(value.export)) {
    throw new TypeError("Invalid binding export selector");
  }
  const file = await canonicalFile(root,resolve(root,path));
  const {requireLocalExport} = await import("./subject-syntax.ts");
  requireLocalExport(file,await readFile(resolve(root,file),"utf8"),value.export,value.kind !== "declaration");
  return Object.freeze({kind:value.kind,path:file,export:value.export,files:Object.freeze([file])});
}

/** Resolve trusted definitions without running verifiers or importing subjects. */
export async function buildVerificationPlan(options: BindingPlanOptions = {}): Promise<VerificationPlanInventory> {
  const projectRoot = await realpath(options.projectRoot ?? process.cwd());
  const listed = options.bindingFiles ?? globSync(["refinements/**/*.refinement.ts","refinements/**/*.refinement.mts"],{cwd:projectRoot,exclude:ignored});
  const files = await Promise.all(listed.map(async (path) => {
    if (!bindingName.test(path)) throw new TypeError(`Invalid binding module name: ${path}`);
    const file = await canonicalFile(projectRoot,resolve(projectRoot,path));
    if (!bindingName.test(file)) throw new TypeError(`Invalid canonical binding module name: ${file}`);
    return file;
  }));
  if (new Set(files).size !== files.length) throw new TypeError("Duplicate binding module");
  const models = new Map<string,ResolvedModel>();
  const obligations: PlannedObligation[] = [];
  for (const file of files.sort()) {
    const absolute = resolve(projectRoot,file), base = dirname(absolute);
    const bindings = await (options.loadBindings ?? defaultLoader)(absolute,file);
    if (!record(bindings)) throw new TypeError(`Expected named bindings in ${file}`);
    for (const key of Object.keys(bindings).sort()) {
      const binding = bindings[key];
      if (!identifier(key) || !record(binding) || !record(binding.claim) || !identifier(binding.claim.name) ||
          !record(binding.options) || (binding.kind !== "specification" && binding.kind !== "implementation")) throw new TypeError(`Invalid refinement binding ${file}:${key}`);
      if (binding.kind === "specification" && binding.subject !== undefined) throw new TypeError("Specification-only binding cannot select a subject");
      const path = pathReference(projectRoot,base,binding.claim.entry);
      const entry = await canonicalFile(projectRoot,resolve(projectRoot,path));
      let model = models.get(entry);
      if (!model) {
        const result = await loadModel({projectRoot,specification:entry});
        if (result.status !== "loaded") throw new TypeError(`Invalid specification ${entry}: ${result.diagnostics.map(({reason})=>reason).join("; ")}`);
        models.set(entry,model = result.model);
      }
      const selection = selectDeclaration(model.specification,binding.claim.name);
      const idParts = [file,key,selection.target.id];
      const subject = binding.kind === "implementation" ? await resolveSubject(projectRoot,base,binding.subject) : undefined;
      const configured = binding.options.verifiers === undefined ? {} : binding.options.verifiers;
      if (!record(configured)) throw new TypeError(`Invalid verifier map for ${key}`);
      const keys = Object.keys(configured).sort();
      const required = binding.options.require === undefined ? keys : binding.options.require;
      if (!Array.isArray(required) || required.some((name)=>!keys.includes(name)) || new Set(required).size !== required.length) {
        throw new TypeError(`Invalid required verifier keys for ${key}`);
      }
      const verifiers = keys.map((name): PlannedVerifier=>{
        const verifier = configured[name];
        if (!identifier(name) || !verifier || typeof verifier !== "object") throw new TypeError(`Invalid verifier for ${key}:${name}`);
        return Object.freeze({id:JSON.stringify([...idParts,name]),key:name,required:required.includes(name),verifier});
      });
      obligations.push(Object.freeze({id:JSON.stringify(idParts),file,key,kind:binding.kind,
        claim:Object.freeze({model,entry:selection.entry,declarationId:selection.target.id}),subject,verifiers:Object.freeze(verifiers)}));
    }
  }
  return Object.freeze({projectRoot,obligations:Object.freeze(obligations)});
}
