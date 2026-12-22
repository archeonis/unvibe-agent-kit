import { execFile } from "node:child_process";
import { lstat, mkdir, open, opendir, readlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export type CliFixtureEntry = Readonly<{path:string;kind:"directory"} | {path:string;kind:"file";text:string}>;
export type CliTreeEntry = Readonly<{path:string;kind:"directory" | "other"} |
  {path:string;kind:"file";base64?:string} | {path:string;kind:"symlink";target:string}>;
export type CliStep = Readonly<{status:number;stdout:string;stderr:string}>;

export function bounded(name:string,value:number,maximum:number):number {
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) throw new RangeError(`Invalid ${name}`);
  return value;
}

export function fixtureParts(path:string):string[] {
  const parts=path.split("/");
  if (parts.length > 64 || parts.some(part=>!part || /[\\:\x00-\x1f<>"|?*]|[. ]$/u.test(part) ||
    /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/iu.test(part))) throw new TypeError(`Invalid fixture path: ${path}`);
  return parts;
}

export async function populate(root:string, entries:readonly CliFixtureEntry[], maxEntries:number, maxBytes:number):Promise<void> {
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

export async function snapshot(root:string, contents:boolean, maxEntries:number,maxBytes:number):Promise<readonly CliTreeEntry[]> {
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

export function invoke(file:string,args:readonly string[],cwd:string,timeout:number,maxBuffer:number):Promise<CliStep> {
  return new Promise((accept,reject)=>{
    execFile(file,args,{cwd,timeout,maxBuffer,encoding:"utf8",shell:false,windowsHide:true,killSignal:"SIGKILL"},(error,stdout,stderr)=>{
      if (!error) return accept({status:0,stdout,stderr});
      if (typeof error.code === "number" && !error.signal && !error.killed) return accept({status:error.code,stdout,stderr});
      reject(new Error("CLI did not exit normally",{cause:error}));
    });
  });
}

