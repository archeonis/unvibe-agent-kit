import type { SutConfiguration } from "./sut-configurations.ts";
import type { DerivedCandidate } from "../obligations/plan.ts";
import { createHash } from "node:crypto";
import { globSync } from "node:fs";
import { readFile, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { importProjectModule, type ProjectModuleInput, type ProjectModuleLookup } from "./project-module.ts";
import { isVerificationOutput } from "./verification-output.ts";
import { bindingData, requiredVerifierKeys } from "./binding-data.ts";
import { loadModel, selectDeclaration, type ResolvedModel } from "@archeonis/unvibe-language";
import type { RefinementBinding, SubjectReference } from "./binding.ts";

import { FileUnavailable, isUnavailablePath } from "./file-availability.ts";

export type PlannedSubject = Readonly<SubjectReference & { unavailable?:true; substitutedExport?:true; discoverInputs?:true; files: readonly string[]; lookups?: readonly ProjectModuleLookup[]; requested?:string }>;
import { evidenceBases, type EvidenceBasis } from "./verifier-kernel.ts";
import type { TraceCoverageAuthority, TraceSampling } from "./concrete-traces.ts";
import type { RefinementSelection } from "./select-verifier.ts";
export type PlannedVerifier = Readonly<{ id: string; key: string; required: boolean; requireBasis?: EvidenceBasis; selection?: RefinementSelection; scopeProofs?: readonly import("./verifier-kernel.ts").EvidenceValue[]; verifier: object }>;
export type IntentReference = Readonly<{ declarationId: string; role: "rule" | "refinement" | "subject" | "condition" }>;
export type PlannedObligation = Readonly<{
  sut?: SutConfiguration;
  intentReferences?: readonly IntentReference[];
  expectedFindings?: string;
  id: string; file: string; bindingDigest?: string; bindingInputs?: readonly ProjectModuleInput[]; bindingLookups?: readonly ProjectModuleLookup[]; key: string; kind: RefinementBinding["kind"];
  claim: Readonly<{ model: ResolvedModel; entry: string; declarationId: string; lookups?: readonly (readonly [string,string])[]; externalSources?: Readonly<Record<string,string>>; sourceOrigins?: Readonly<Record<string,string>> }>;
  subject?: PlannedSubject; subjectByteLimit?: number; trackObservedSources?: true; verifiers: readonly PlannedVerifier[];
}>;
export type VerificationPlanInventory = Readonly<{ projectRoot: string; obligations: readonly PlannedObligation[];
  derived?: readonly DerivedCandidate[] }>;
export type BindingPlanOptions = Readonly<{
  projectRoot?: string;
  bindingFiles?: readonly string[];
  traceCoverage?: TraceCoverageAuthority;
  requireTraceCoverage?: boolean;
  traceSampling?: TraceSampling;
  coverageReplay?: Readonly<{ obligation:string;path:string }>;
  modelReplay?: Readonly<{ obligation: string; path: string }>;
  modelCaseTarget?: string;
  /** Optional host module loader; returns the module's default export. */
  loadBindings?: (absolute: string, projectRelative: string) => Promise<unknown>;
}>;

const identifier = (value: unknown): value is string => typeof value === "string" && !!value && value === value.trim() && !/[\x00-\x1f]/u.test(value);
const bindingName = /\.refinement\.(ts|mts)$/u;
const ignored = (name: string) => name === "node_modules" || name === ".git";
const bindingDigest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");


function within(root: string, absolute: string): string {
  const name = relative(root,absolute);
  if (!name || name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name)) throw new TypeError(`Binding path escapes project: ${absolute}`);
  return name.split(sep).join("/");
}
async function canonicalFile(root: string, absolute: string) {
  within(root,absolute);
  const file = await realpath(absolute);
  const name = within(root,file);
  if (!(await stat(file)).isFile()) throw new FileUnavailable(`Expected a regular file: ${name}`);
  return name;
}
function pathReference(root: string, base: string, value: unknown): string {
  if (!identifier(value) || isAbsolute(value)) throw new TypeError("Expected a relative binding path");
  return within(root,resolve(base,value));
}
// Capture every selected edge, including identity mappings. A set of canonical
// files alone cannot distinguish paths that resolve to different members of it.
function subjectResolution() {
  const edges = new Map<string,string>();
  return {
    async canonical(root:string,absolute:string) {
      const requested = within(root,absolute), file = await canonicalFile(root,absolute);
      if (isVerificationOutput(file)) throw new TypeError("Subject cannot alias verification output");
      if (edges.has(requested) && edges.get(requested) !== file) throw new Error(`Subject lookup changed: ${requested}`);
      edges.set(requested,file);
      return file;
    },
    lookups:()=>Object.freeze([...edges].sort(([a],[b])=>a < b ? -1 : a > b ? 1 : 0).map((edge)=>Object.freeze(edge))),
  };
}

export async function expandSubjectFiles(root:string,path:string) {
  const candidates = globSync(path,{cwd:root,exclude:ignored}).map((file)=>file.split(sep).join("/")).filter((file)=>!isVerificationOutput(file));
  const resolution = subjectResolution();
  const selected: string[] = [];
  let disappeared = false;
  // Inspect all matches before reporting availability, so a directory or missing
  // match cannot mask a hard scope error on a different match.
  for (const candidate of candidates) {
    try { selected.push(await resolution.canonical(root,resolve(root,candidate))); }
    catch (error) {
      if (isUnavailablePath(error)) disappeared = true;
      else if (!(error instanceof FileUnavailable)) throw error;
    }
  }
  if (disappeared) throw new FileUnavailable(`A source match disappeared: ${path}`);
  return {file:path,files:Object.freeze([...new Set(selected)].sort()),lookups:resolution.lookups()};
}

export async function resolveSubjectExport(root:string,path:string,name:string,executable:boolean,discoverInputs = false) {
  const resolution = subjectResolution();
  const file = await resolution.canonical(root,resolve(root,path));
  const {resolveExport,resolveExecutableGraph} = await import("./subject-syntax.ts");
  let substitutedExport: true | undefined;
  const exportFiles = await resolveExport(root,file,name,executable,resolution.canonical,()=>{substitutedExport=true;});
  const files = discoverInputs ? await resolveExecutableGraph(root,file,resolution.canonical) : exportFiles;
  return {file,files,lookups:resolution.lookups(),substitutedExport};
}

async function resolveSubject(root: string, base: string, raw: unknown): Promise<PlannedSubject> {
  const value = bindingData(raw,"binding subject");
  const path = pathReference(root,base,value.path);
  if (value.kind === "source") {
    try {
      const {files,lookups} = await expandSubjectFiles(root,path);
      if (files.length) return Object.freeze({kind:"source",path,files,lookups});
    } catch (error) {
      if (!(error instanceof FileUnavailable) && !isUnavailablePath(error)) throw error;
    }
    return Object.freeze({kind:"source",path,files:Object.freeze([]),unavailable:true});
  }
  if ((value.kind !== "executable" && value.kind !== "declaration" && value.kind !== "pinned") || !identifier(value.export)) {
    throw new TypeError("Invalid binding export selector");
  }
  try {
    const {file,files,lookups,substitutedExport} = await resolveSubjectExport(root,path,value.export,value.kind !== "declaration");
    return Object.freeze({kind:value.kind,path:file,requested:path,export:value.export,files,lookups,...(substitutedExport ? {substitutedExport} : {})});
  } catch (error) {
    if (!(error instanceof FileUnavailable) && !isUnavailablePath(error)) throw error;
    return Object.freeze({kind:value.kind,path,requested:path,export:value.export,files:Object.freeze([]),unavailable:true});
  }
}

/** Resolve trusted definitions without running verifiers or importing subjects. */
export async function buildVerificationPlan(options: BindingPlanOptions = {},
  { includeDerived = true }: { includeDerived?: boolean } = {}): Promise<VerificationPlanInventory> {
  const projectRoot = await realpath(options.projectRoot ?? process.cwd());
  const listed = options.bindingFiles ?? globSync(["refinements/**/*.refinement.ts","refinements/**/*.refinement.mts"],{cwd:projectRoot,exclude:ignored});
  const files = await Promise.all(listed.map(async (path) => {
    if (!bindingName.test(path)) throw new TypeError(`Invalid binding module name: ${path}`);
    const file = await canonicalFile(projectRoot,resolve(projectRoot,path));
    if (!bindingName.test(file)) throw new TypeError(`Invalid canonical binding module name: ${file}`);
    return {requested:relative(projectRoot,resolve(projectRoot,path)).split(sep).join("/"),file};
  }));
  if (new Set(files.map(({file})=>file)).size !== files.length) throw new TypeError("Duplicate binding module");
  const models = new Map<string,{model:ResolvedModel;externalSources:Readonly<Record<string,string>>;lookups:readonly (readonly [string,string])[]}>();
  const obligations: PlannedObligation[] = [];
  for (const {file,requested} of files.sort((a,b)=>a.file < b.file ? -1 : a.file > b.file ? 1 : 0)) {
    const absolute = resolve(projectRoot,file), base = dirname(absolute);
    const digest = bindingDigest(await readFile(absolute));
    const module = options.loadBindings ? undefined : await importProjectModule(projectRoot,absolute);
    const loaded = options.loadBindings ? await options.loadBindings(absolute,file) : module?.exports.default;
    if (module && module.inputs.find(([name])=>name === file)?.[1] !== digest) {
      throw new Error(`Loaded binding bytes differ from plan input: ${file}`);
    }
    const bindingInputs = module && Object.freeze(module.inputs.filter(([name])=>name !== file));
    // A direct path is also a resolution edge: it may become a symlink later.
    const bindingLookups = Object.freeze([
      Object.freeze([requested,file] as const),...(module?.lookups ?? []),
    ]);
    if (bindingDigest(await readFile(absolute)) !== digest) throw new Error(`Binding changed during plan construction: ${file}`);
    const bindings = bindingData(loaded,`binding module ${file}`);
    for (const key of Object.keys(bindings).sort()) {
      const binding = bindingData(bindings[key],`binding ${file}:${key}`);
      const claim = bindingData(binding.claim,`claim ${file}:${key}`);
      const settings = bindingData(binding.options,`options ${file}:${key}`);
      if (!identifier(key) || !identifier(claim.name) || (binding.kind !== "specification" && binding.kind !== "implementation")) {
        throw new TypeError(`Invalid refinement binding ${file}:${key}`);
      }
      if (binding.kind === "specification" && binding.subject !== undefined) throw new TypeError("Specification-only binding cannot select a subject");
      const path = pathReference(projectRoot,base,claim.entry);
      const entry = await canonicalFile(projectRoot,resolve(projectRoot,path));
      let linked = models.get(entry);
      if (!linked) {
        const lookups = new Map<string,string>();
        const externalSources: Record<string, string> = Object.create(null);
        const result = await loadModel({projectRoot,specification:entry,onExternalFile(id,absolute) { externalSources[id] = absolute; },onResolvedFile(requested,canonical) {
          if (lookups.has(requested) && lookups.get(requested) !== canonical) throw new Error(`Specification lookup changed: ${requested}`);
          lookups.set(requested,canonical);
        }});
        if (result.status !== "loaded") throw new TypeError(`Invalid specification ${entry}: ${result.diagnostics.map(({reason})=>reason).join("; ")}`);
        linked = {model:result.model,externalSources:Object.freeze(externalSources),lookups:Object.freeze([...lookups].sort(([a],[b])=>a < b ? -1 : a > b ? 1 : 0).map((lookup)=>Object.freeze(lookup)))};
        models.set(entry,linked);
      }
      const {model,externalSources,lookups} = linked;
      const selection = selectDeclaration(model.specification,claim.name);
      const idParts = [file,key,selection.target.id];
      const subject = binding.kind === "implementation" ? await resolveSubject(projectRoot,base,binding.subject) : undefined;
      const configured = settings.verifiers === undefined ? {} : bindingData(settings.verifiers,`verifier map ${key}`);
      const keys = Object.keys(configured).sort();
      const required = settings.require === undefined ? keys : requiredVerifierKeys(settings.require);
      const requiredKeys = new Set(required);
      if (requiredKeys.size !== required.length || required.some((name)=>!Object.hasOwn(configured,name))) {
        throw new TypeError(`Invalid required verifier keys for ${key}`);
      }
      const basis = settings.requireBasis === undefined ? Object.create(null) as Record<string,unknown> : bindingData(settings.requireBasis,"required evidence basis");
      for (const [name,value] of Object.entries(basis)) {
        if (!requiredKeys.has(name) || !evidenceBases.includes(value as EvidenceBasis)) throw new TypeError(`Invalid required evidence basis for ${key}:${name}`);
      }
      const verifiers = keys.map((name): PlannedVerifier=>{
        const verifier = configured[name];
        if (!identifier(name) || !verifier || typeof verifier !== "object") throw new TypeError(`Invalid verifier for ${key}:${name}`);
        return Object.freeze({id:JSON.stringify([...idParts,name]),key:name,required:requiredKeys.has(name),requireBasis:basis[name] as EvidenceBasis | undefined,verifier});
      });
      obligations.push(Object.freeze({id:JSON.stringify(idParts),file,bindingDigest:digest,bindingInputs,bindingLookups,key,kind:binding.kind,
        claim:Object.freeze({model,externalSources,entry:selection.entry,declarationId:selection.target.id,lookups:Object.freeze([Object.freeze([path,entry] as const),...lookups])}),subject,verifiers:Object.freeze(verifiers)}));
    }
  }
  let derived: readonly DerivedCandidate[] | undefined;
  if (options.bindingFiles === undefined) {
    const { buildConcreteObligations } = await import("./concrete-plan.ts");
    obligations.push(...await buildConcreteObligations(projectRoot,options));
    if (includeDerived) {
      const { planDerivedObligations } = await import("../obligations/plan.ts");
      const planned = await planDerivedObligations(projectRoot);
      if (planned) {
        derived = planned.candidates;
        obligations.push(...planned.obligations);
      }
    }
  }
  return Object.freeze({projectRoot,obligations:Object.freeze(obligations),...(derived ? {derived} : {})});
}
