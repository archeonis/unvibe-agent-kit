import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, mkdir, mkdtemp, open, opendir, readlink, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, sep } from "node:path";
import type { Point } from "@archeonis/unvibe-language";
import type { ExampleObserver } from "./examples.ts";
import type { EvidenceValue, VerifierRequest } from "./refinement/verifier-kernel.ts";

export type CliFixtureEntry = Readonly<{path:string;kind:"directory"} | {path:string;kind:"file";text:string}>;
export type CliTreeEntry = Readonly<{path:string;kind:"directory" | "other"} |
  {path:string;kind:"file";base64?:string} | {path:string;kind:"symlink";target:string}>;
export type CliInvocation = Readonly<{
  args:readonly string[];
  fixture?:readonly CliFixtureEntry[];
  tree?:"paths" | "contents";
}>;
export type CliRun = Readonly<{
  status:number;
  stdout:string;
  stderr:string;
  before?:readonly CliTreeEntry[];
  after?:readonly CliTreeEntry[];
}>;
export type CliObserverOptions = Readonly<{
  id:string;
  version:string;
  runtime:"node" | "direct";
  inputs?:readonly string[];
  settings?:EvidenceValue;
  timeoutMs?:number;
  maxOutputBytes?:number;
  maxTreeEntries?:number;
  maxTreeBytes?:number;
  observe(context:Readonly<{request:VerifierRequest;run(invocation:CliInvocation):Promise<CliRun>}>, args:readonly Point[]):Point | Promise<Point>;
}>;

function bounded(name:string,value:number,maximum:number):number {
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) throw new RangeError(`Invalid ${name}`);
  return value;
}

function fixtureParts(path:string):string[] {
  const parts=path.split("/");
  if (parts.length > 64 || parts.some(part=>!part || /[\\:\x00-\x1f<>"|?*]|[. ]$/u.test(part) ||
    /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/iu.test(part))) throw new TypeError(`Invalid fixture path: ${path}`);
  return parts;
}

async function populate(root:string, entries:readonly CliFixtureEntry[], maxEntries:number, maxBytes:number):Promise<void> {
  const seen=new Set<string>();
  const paths=new Set<string>();
  let bytes=0;
  for (const entry of entries) {
    const parts=fixtureParts(entry.path);
    if (seen.has(entry.path)) throw new TypeError(`Duplicate fixture path: ${entry.path}`);
    seen.add(entry.path);
    const folderCount=entry.kind === "directory" ? parts.length : parts.length-1;
    paths.add(entry.path);
    for (let i=1;i<=folderCount;i++) paths.add(parts.slice(0,i).join("/"));
    if (paths.size > maxEntries) throw new RangeError("CLI fixture exceeds its entry limit");
    const path=join(root,...parts);
    if (entry.kind === "directory") await mkdir(path,{recursive:true});
    else if (entry.kind === "file") {
      bytes+=Buffer.byteLength(entry.text);
      if (bytes > maxBytes) throw new RangeError("CLI fixture exceeds its byte limit");
      await mkdir(dirname(path),{recursive:true});
      await writeFile(path,entry.text,{flag:"wx"});
    } else throw new TypeError("Invalid fixture entry");
  }
}

async function snapshot(root:string, contents:boolean, maxEntries:number,maxBytes:number):Promise<readonly CliTreeEntry[]> {
  const entries:CliTreeEntry[]=[];
  let bytes=0;
  async function visit(directory:string,prefix:string):Promise<void> {
    for await (const entry of await opendir(directory)) {
      if (entries.length >= maxEntries) throw new RangeError("CLI observation exceeds its entry limit");
      const path=prefix+entry.name;
      const absolute=join(directory,entry.name);
      const info=await lstat(absolute);
      if (info.isDirectory()) {
        entries.push({path,kind:"directory"});
        await visit(absolute,`${path}/`);
      } else if (info.isSymbolicLink()) {
        const target=await readlink(absolute);
        entries.push({path,kind:"symlink",target});
      } else if (info.isFile() && contents) {
        bytes+=info.size;
        if (bytes > maxBytes) throw new RangeError("CLI observation exceeds its byte limit");
        const handle=await open(absolute,"r");
        try {
          const buffer=Buffer.alloc(info.size+1);
          const {bytesRead}=await handle.read(buffer,0,buffer.length,0);
          if (bytesRead !== info.size) throw new Error("CLI observation changed while being read");
          entries.push({path,kind:"file",base64:buffer.subarray(0,bytesRead).toString("base64")});
        } finally { await handle.close(); }
      } else entries.push({path,kind:info.isFile() ? "file" : "other"});
    }
  }
  await visit(root,"");
  return entries.sort((a,b)=>a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
}

function invoke(file:string,args:readonly string[],cwd:string,timeout:number,maxBuffer:number):Promise<Pick<CliRun,"status"|"stdout"|"stderr">> {
  return new Promise((accept,reject)=>{
    execFile(file,args,{cwd,timeout,maxBuffer,encoding:"utf8",shell:false,windowsHide:true,killSignal:"SIGKILL"},(error,stdout,stderr)=>{
      if (!error) return accept({status:0,stdout,stderr});
      if (typeof error.code === "number" && !error.signal && !error.killed) return accept({status:error.code,stdout,stderr});
      reject(new Error("CLI did not exit normally",{cause:error}));
    });
  });
}

/** Expose a tracked, single-file CLI as a reusable observer. The CLI and projection are trusted code. */
export function cliObserver({id,version,runtime,inputs,settings,observe,timeoutMs=15_000,maxOutputBytes=1024*1024,
    maxTreeEntries=4096,maxTreeBytes=4*1024*1024}:CliObserverOptions):ExampleObserver {
  if (!id.trim() || !version.trim()) throw new TypeError("CLI observer requires an identity and version");
  if (runtime !== "node" && runtime !== "direct") throw new TypeError("Expected a supported CLI runtime");
  bounded("CLI timeout",timeoutMs,300_000);
  bounded("CLI output limit",maxOutputBytes,16*1024*1024);
  bounded("CLI tree entry limit",maxTreeEntries,100_000);
  bounded("CLI tree byte limit",maxTreeBytes,64*1024*1024);
  return {
    id:`unvibe-cli/${id}`,version:`1:${runtime === "node" ? process.version : process.platform}:${version}`,target:"source",inputs,
    settings:{runtime,timeoutMs,maxOutputBytes,maxTreeEntries,maxTreeBytes,observer:settings ?? null,
      projectionSha256:createHash("sha256").update(String(observe)).digest("hex")},
    async observe(request,args) {
      if (request.subject?.kind !== "source" || request.subject.files.length !== 1) throw new Error("CLI observer requires exactly one tracked source file");
      const root=await realpath(request.projectRoot);
      const selected=await realpath(join(root,request.subject.files[0]));
      const local=relative(root,selected);
      if (!local || local === ".." || local.startsWith(`..${sep}`) || isAbsolute(local) || !(await lstat(selected)).isFile()) {
        throw new Error("Selected CLI is not a regular file in the project");
      }
      const run=async ({args,fixture=[],tree}:CliInvocation):Promise<CliRun>=>{
        if (tree !== undefined && tree !== "paths" && tree !== "contents") throw new TypeError("Invalid CLI tree observation mode");
        const cwd=await mkdtemp(join(tmpdir(),"uv-cli-observation-"));
        try {
          await populate(cwd,fixture,maxTreeEntries,maxTreeBytes);
          const read=()=>snapshot(cwd,tree === "contents",maxTreeEntries,maxTreeBytes);
          const before=tree ? await read() : undefined;
          const result=await invoke(runtime === "node" ? process.execPath : selected,runtime === "node" ? [selected,...args] : args,cwd,timeoutMs,maxOutputBytes);
          return tree ? {...result,before,after:await read()} : result;
        } finally { await rm(cwd,{recursive:true,force:true}); }
      };
      return observe(Object.freeze({request,run}),args);
    },
  };
}
