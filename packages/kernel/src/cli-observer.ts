import { createHash } from "node:crypto";
import { lstat, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, sep } from "node:path";
import type { Point } from "@archeonis/unvibe-language";
import type { ExampleObserver } from "./examples.ts";
import { bounded, invoke, populate, snapshot, type CliFixtureEntry, type CliTreeEntry } from "./cli-workspace.ts";
import type { EvidenceValue, VerifierRequest } from "./refinement/verifier-kernel.ts";

export type { CliFixtureEntry, CliTreeEntry } from "./cli-workspace.ts";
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
