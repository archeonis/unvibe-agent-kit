import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readdir, realpath } from "node:fs/promises";
import { isAbsolute, join, relative } from "node:path";
import { promisify } from "node:util";

export const version = "4.19.0";
export const releaseArchive = "6fe3ce97a58f44e2b3567d455b994eacec5bfe9ae7774f2a573444480ba813fe";
const executableHash = "92c3d35b5bfaa5e0fea413a775d504cf46cd95e1345df61c2274f76779e7e023";
const runtimeHash = "f3f32097243f00ee83ace99f79431f3ce9e122989365c6543e5ea26c2950d330";
const versionLine = "Lean (version 4.19.0, x86_64-unknown-linux-gnu, commit 6caaee842e94, Release)";
const run = promisify(execFile);

async function hashFile(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

export async function inspectToolchain(configured) {
  if (typeof configured !== "string" || !isAbsolute(configured) || process.platform !== "linux" || process.arch !== "x64") return;
  const root = await realpath(configured);
  const executable = join(root,"bin/lean");
  if (await realpath(executable) !== executable) return;
  const binary = await hashFile(executable);
  if (binary !== executableHash) return;
  const library = join(root,"lib/lean");
  if (await realpath(library) !== library) return;
  const files = [];
  for (const entry of await readdir(library,{withFileTypes:true,recursive:true})) {
    if (!/\.(?:olean|so)$/u.test(entry.name)) continue;
    if (!entry.isFile()) return;
    const path = join(entry.parentPath,entry.name);
    files.push(relative(library,path));
  }
  files.sort();
  const hash = createHash("sha256");
  const batchSize = 8;
  for (let offset=0; offset<files.length; offset+=batchSize) {
    const batch = files.slice(offset,offset+batchSize);
    const entries = await Promise.all(batch.map(async file => [file,await hashFile(join(library,file))]));
    for (const entry of entries) hash.update(JSON.stringify(entry)+"\n");
  }
  const runtime = hash.digest("hex");
  return {root,executable,binary,runtime};
}

export async function runLean(toolchain,args,cwd,signal,timeout = 25_000) {
  return run(toolchain.executable,args,{cwd,signal,timeout,maxBuffer:256_000,
    env:{HOME:cwd,LANG:"C",PATH:"/usr/bin:/bin",LEAN_SYSROOT:toolchain.root}});
}

export function compileLean(toolchain,args,cwd) {
  return runLean(toolchain,args,cwd,undefined,60_000);
}

export async function pinnedToolchain(configured) {
  const inspected = await inspectToolchain(configured);
  if (!inspected || inspected.runtime !== runtimeHash) return;
  const {stdout} = await runLean(inspected,["--version"],inspected.root);
  if (stdout.trim() !== versionLine) return;
  return inspected;
}
