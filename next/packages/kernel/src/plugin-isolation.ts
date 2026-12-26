import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { chmod, copyFile, cp, lstat, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { BackendCall, BackendReply } from "./plugin-backend.js";

export type DockerPolicy = Readonly<{host: string; image: string}>;

function docker(args: readonly string[], input: string, signal?: AbortSignal): Promise<string> {
    return new Promise((resolve,reject) => {
        const child = execFile("docker",args,{signal,timeout:signal ? undefined : 5000,maxBuffer:1024*1024,
            env:{PATH:process.env.PATH}},(error,stdout) => error ? reject(error) : resolve(stdout));
        child.stdin?.on("error",()=>{});
        child.stdin?.end(input);
    });
}

function reply(value: unknown): BackendReply | undefined {
    if (!value || typeof value !== "object" || !("kind" in value)) return;
    if (value.kind === "candidate" && "value" in value) return {kind:"candidate",value:value.value};
    if (value.kind !== "open" || !("code" in value)) return;
    if (value.code === "missing-backend" || value.code === "manifest-export-mismatch"
        || value.code === "backend-failed" || value.code === "cancelled") return {kind:"open",code:value.code};
}

async function readableCopy(source: string, destination: string): Promise<void> {
    await cp(source,destination,{recursive:true,verbatimSymlinks:true,filter:async path=>{
        const info = await lstat(path);
        if (info.isFile() || info.isDirectory() || info.isSymbolicLink()) return true;
        throw new Error("Unsupported plugin package entry");
    }});
    for (const path of [destination,...(await readdir(destination,{recursive:true})).map(file=>join(destination,file))]) {
        const info = await lstat(path);
        if (!info.isSymbolicLink()) await chmod(path,info.isDirectory() ? 0o755 : (info.mode & 0o111) ? 0o555 : 0o444);
    }
}

export async function runIsolated(policy: DockerPolicy, directory: string, backendPath: string,
    call: BackendCall, signal: AbortSignal): Promise<BackendReply | undefined> {
    if (!/^unix:\/\/[\w/.-]+$/u.test(policy.host) || !/^[\w./:-]+@sha256:[a-f0-9]{64}$/u.test(policy.image)) return;
    const worker = fileURLToPath(new URL("./plugin-backend.js",import.meta.url));
    const input = JSON.stringify({...call,entry:"/unvibe-plugin/"+backendPath});
    if (Buffer.byteLength(input)>8*1024*1024) return;
    const config = await mkdtemp(join(tmpdir(),"unvibe-docker-"));
    const name = "unvibe-plugin-"+randomUUID();
    const stagedWorker = join(config,"worker.mjs");
    const stagedPackage = join(config,"package");
    const connection = ["--config",config,"--host",policy.host];
    let started = false;
    let completed = false;
    try {
        if (config.includes(",")) return;
        await copyFile(worker,stagedWorker);
        await chmod(stagedWorker,0o444);
        await readableCopy(directory,stagedPackage);
        signal.throwIfAborted();
        started = true;
        const output = await docker([...connection,"run","--pull=never","--rm","--interactive","--name",name,
            "--network=none","--ipc=none","--read-only","--cap-drop=ALL","--security-opt=no-new-privileges",
            "--user=65534:65534","--pids-limit=64","--memory=256m","--cpus=1",
            "--ulimit=nproc=64:64","--ulimit=cpu=30:30","--ulimit=core=0:0",
            "--mount",`type=bind,source=${stagedPackage},target=/unvibe-plugin,readonly`,
            "--mount",`type=bind,source=${stagedWorker},target=/unvibe-worker.mjs,readonly`,
            "--entrypoint=/usr/local/bin/node",policy.image,"--max-old-space-size=96","/unvibe-worker.mjs"],input,signal);
        completed = true;
        return reply(JSON.parse(output));
    } catch {
        return signal.aborted ? {kind:"open",code:"cancelled"} : undefined;
    } finally {
        if (started && !completed) await docker([...connection,"rm","--force",name],"").catch(()=>undefined);
        await rm(config,{recursive:true,force:true});
    }
}
