import { observePoint } from "@archeonis/unvibe-plugin-api";
import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { isAbsolute, matchesGlob, relative, resolve, sep } from "node:path";
import { parseSync } from "oxc-parser";
import { projectGraph } from "archunit";
import { resolveStaticClaim } from "./refinement/static-claim.ts";
import type { Verifier, VerifierRequest, VerifierResult } from "./refinement/verifier-kernel.ts";

const adapterRequire = createRequire(import.meta.url);
const version = (adapterRequire("archunit/package.json") as {version:string}).version;
// Use the very compiler instance ArchUnitTS uses, not the workspace's TS version
// or a second guessed extension search order.
const compiler = createRequire(adapterRequire.resolve("archunit/package.json"))("typescript") as {
  version:string; ModuleKind:{ESNext:number}; ModuleResolutionKind:{Bundler:number};
  sys:{readFile(path:string):string|undefined};
  resolveModuleName(ref:string,from:string,options:object,host:unknown):{resolvedModule?:{resolvedFileName:string}};
};
const supported = /\.[cm]?[jt]sx?$/u;
const compilerOptions = {module:"ESNext",moduleResolution:"Bundler",allowJs:true,noLib:true,types:[]};
const identity = Object.freeze({id:"unvibe-archunit",version:`3:${version}:${compiler.version}`});
const pair = (from:string,to:string) => JSON.stringify([from,to]);

function local(root:string,absolute:string):string|undefined {
  const file=relative(root,absolute);
  return file && file !== ".." && !file.startsWith(`..${sep}`) && !isAbsolute(file) ? file.split(sep).join("/") : undefined;
}

async function destination(root:string,source:string,specifier:string):Promise<string|undefined> {
  const host={...compiler.sys,readFile(path:string) {
    // Resolution may inspect package metadata, but never read it outside the project.
    let canonical:string;
    try { canonical=realpathSync(path); }
    catch (error) {
      if (["ENOENT","ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) return undefined;
      throw error;
    }
    return local(root,canonical) ? compiler.sys.readFile(canonical) : undefined;
  }};
  const result = compiler.resolveModuleName(specifier,resolve(root,source),{...compilerOptions,
    module:compiler.ModuleKind.ESNext,moduleResolution:compiler.ModuleResolutionKind.Bundler},host).resolvedModule;
  if (!result) return undefined;
  const file=local(root,await realpath(result.resolvedFileName));
  // An alias to the importing file cannot use a synthetic self-edge as evidence.
  return file === source && local(root,result.resolvedFileName) !== source ? undefined : file;
}

type ModuleRequest = Readonly<{reference:string;target:string;reexport:boolean;start:number;end:number}>;
type ObservedSource = Readonly<{text:string;requests:readonly ModuleRequest[]}>;
type Observation = Readonly<{
  files:readonly string[];
  edges:readonly (readonly [source:string,target:string])[];
  forbidden:string;
  sources:ReadonlyMap<string,ObservedSource>;
  digests:readonly (readonly [string,string])[];
}>;

/** Resolve only imports required by this rule, on the full project filesystem. */
async function observe(request:VerifierRequest):Promise<Observation|string> {
  const claim = resolveStaticClaim(request), {projectRoot,subject} = request;
  if (claim?.kind !== "forbid-dependency" || subject?.kind !== "source") return "Unsupported architecture claim";
  const root=await realpath(projectRoot), files=new Set(subject.files), edges=new Map<string,readonly [string,string]>();
  const sources=new Map<string,ObservedSource>();
  const digests:[string,string][]=[];
  if (![...files].some((file)=>matchesGlob(file,claim.from))) return "No selected source matches the claim";
  for (const file of [...files].sort()) {
    if (!supported.test(file)) return `Unsupported source: ${file}`;
    const absolute = await realpath(resolve(root,file));
    if (local(root,absolute) !== file) return `Changed source identity: ${file}`;
    const bytes=await readFile(absolute), text=bytes.toString("utf8"), parsed=parseSync(file,text);
    digests.push([file,createHash("sha256").update(bytes).digest("hex")]);
    if (parsed.errors.length || parsed.module.dynamicImports.length || parsed.program.body.some((node)=>node.type === "TSImportEqualsDeclaration")) {
      return `Only static ECMAScript imports and re-exports are supported: ${file}`;
    }
    if (!matchesGlob(file,claim.from)) continue;
    // Read the module request from declarations, not exported bindings: an
    // empty export-from declaration still requests a module at runtime.
    const requests:ModuleRequest[]=[];
    for (const node of parsed.program.body) {
      if ((node.type !== "ImportDeclaration" && node.type !== "ExportNamedDeclaration" && node.type !== "ExportAllDeclaration") || !node.source) continue;
      const {value:ref,start,end}=node.source;
      if (!/^\.\.?\//u.test(ref)) return `Non-relative import is outside the supported claim fragment: ${file}`;
      const target=await destination(root,file,ref);
      if (!target || !files.has(target)) return `Dependency missing from selected source set: ${file} → ${ref}`;
      edges.set(pair(file,target),[file,target]);
      requests.push({reference:ref,target,reexport:node.type !== "ImportDeclaration",start,end});
    }
    sources.set(file,{text,requests});
  }
  return {files:[...files].sort(),edges:[...edges.values()],forbidden:claim.forbidden,sources,digests};
}

function snapshot(result:Observation|string) {
  return typeof result === "string" ? result : {files:result.digests,resolutions:[...result.sources].map(([file,{requests}])=>
    [file,requests.map(({reference,target})=>[reference,target])])};
}

/** Use ArchUnitTS as the dependency observer for a supported .uv claim. */
export function archunit():Verifier {
  const observer = { observe };
  return {
    descriptor:{...identity,inputs:[],capabilities:[{target:"source",bases:["static"]}]},
    async snapshotInputs(request) {
      const result=await observePoint(observer, request);
      return snapshot(result);
    },
    async verify(request):Promise<VerifierResult> {
      const observed=await observePoint(observer, request);
      request.confirmInputs?.(snapshot(observed));
      if (typeof observed === "string") return {verdict:"inconclusive",basis:"none",reason:observed};
      const {files,edges,forbidden,sources}=observed;
      const staged=new Map(files.map((file,index)=>[file,`source-${index}${file.match(/(?:\.d)?\.[cm]?[jt]sx?$/u)![0]}`]));
      const original=new Map([...staged].map(([file,name])=>[name,file]));
      // Give each file a neutral identity and rewrite only its resolved module
      // literals. ArchUnitTS extracts imports but not re-exports, so append an
      // equivalent side-effect import for every re-export in the private copy.
      const work=await mkdtemp(resolve(tmpdir(),"uv-archunit-"));
      try {
        for (const [file,name] of staged) {
          const source=sources.get(file);
          let text=source?.text ?? "export {};\n";
          const reexports=new Set<string>();
          for (const request of [...(source?.requests ?? [])].reverse()) {
            const literal=JSON.stringify(`./${staged.get(request.target)!}`);
            text=text.slice(0,request.start)+literal+text.slice(request.end);
            if (request.reexport) reexports.add(literal);
          }
          if (reexports.size) text+="\n"+[...reexports].map((literal)=>`import ${literal};`).join("\n")+"\n";
          await writeFile(resolve(work,name),text);
        }
        const config=resolve(work,"tsconfig.json");
        await writeFile(config,JSON.stringify({compilerOptions,files:[...staged.values()]}));
        const graph=await projectGraph(config).withCheckOptions({clearCache:true}).includeSelfDependencies().snapshot();
        const seen=new Set(graph.nodes.map(({label})=>original.get(label)));
        const actual=new Map<string,readonly [string,string]>();
        for (const {source,target,external,count} of graph.edges) {
          if (external || (source === target && count === 1)) continue;
          const from=original.get(source), to=original.get(target);
          if (from && to) actual.set(pair(from,to),[from,to]);
        }
        if (files.some((file)=>!seen.has(file)) || edges.length !== actual.size || edges.some(([from,to])=>!actual.has(pair(from,to)))) {
          return {verdict:"inconclusive",basis:"none",reason:"ArchUnitTS graph did not match resolved project files and dependency edges"};
        }
        const violations=[...actual.values()].filter(([,target])=>matchesGlob(target,forbidden));
        return {verdict:violations.length ? "refuted" : "passed",basis:"static",detail:{files,adapter:identity,toolVersion:version,compilerVersion:compiler.version,violations}};
      } finally { await rm(work,{recursive:true,force:true}); }
    },
  };
}
