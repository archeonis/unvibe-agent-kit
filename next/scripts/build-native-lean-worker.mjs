import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { constants, createReadStream } from "node:fs";
import { copyFile, mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { nativeWorkerFilename } from "../plugins/lean/native-worker.mjs";
import { compileLean, pinnedToolchain, releaseArchive, version } from "../plugins/lean/toolchain.mjs";
import { scalarProtocol } from "../plugins/lean/worker.mjs";

const run = promisify(execFile);
const [archive, destination] = process.argv.slice(2);
assert(archive && destination && process.argv.length === 4,
    "Usage: node next/scripts/build-native-lean-worker.mjs <pinned Lean archive> <new output directory>");
assert(process.platform === "linux" && process.arch === "x64","The pinned Lean archive targets Linux x64");

async function digest(path) {
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(path)) hash.update(chunk);
    return hash.digest("hex");
}

const directory = await mkdtemp(join(tmpdir(),"unvibe-build-lean-"));
const output = resolve(destination);
try {
    const localArchive = join(directory,"lean.tar.zst");
    await copyFile(archive,localArchive,constants.COPYFILE_EXCL);
    assert.equal(await digest(localArchive),releaseArchive,"Unrecognized Lean toolchain archive");
    await run("tar",["--use-compress-program=zstd","-xf",localArchive,"-C",directory],{timeout:180_000});
    const root = join(directory,`lean-${version}-linux`);
    const toolchain = await pinnedToolchain(root);
    assert(toolchain,"Unrecognized extracted Lean toolchain");
    const sources = fileURLToPath(new URL("../plugins/lean/",import.meta.url));
    const scalar = join(directory,"Scalar.lean");
    const worker = join(directory,"Worker.lean");
    await copyFile(join(sources,"Scalar.lean"),scalar);
    await copyFile(join(sources,"Worker.lean"),worker);
    const env = {HOME:directory,LANG:"C",PATH:`${join(root,"bin")}:/usr/bin:/bin`,
        LEAN_SYSROOT:root,LEAN_PATH:directory};
    await compileLean(toolchain,["--root="+directory,"-o",join(directory,"Scalar.olean"),
        "-c",join(directory,"Scalar.c"),scalar],directory);
    await run(toolchain.executable,["--root="+directory,"-c",join(directory,"Worker.c"),worker],
        {cwd:directory,env,timeout:25_000});
    const executable = join(directory,nativeWorkerFilename);
    await run(join(root,"bin","leanc"),["-O2",`-ffile-prefix-map=${directory}=/unvibe-build`,
        "-o",executable,join(directory,"Scalar.c"),join(directory,"Worker.c")],
        {cwd:directory,env,timeout:180_000});
    const smoke = run(executable,[],{cwd:directory,env,timeout:10_000});
    smoke.child.stdin.end(JSON.stringify({protocol:scalarProtocol,id:"smoke",key:"smoke",
        judgment:"point",expression:["literal",["int","7"]]})+"\n");
    assert.deepEqual(JSON.parse((await smoke).stdout),{protocol:scalarProtocol,id:"smoke",cached:false,
        result:{kind:"point",value:["int","7"]}});

    const manifest = {schema:1,platform:process.platform,architecture:process.arch,leanVersion:version,
        leanArchiveSha256:releaseArchive,protocol:scalarProtocol,leanBinarySha256:toolchain.binary,
        leanRuntimeSha256:toolchain.runtime,scalarSha256:await digest(scalar),
        workerSourceSha256:await digest(worker),workerBytes:(await stat(executable)).size,
        workerSha256:await digest(executable)};
    await mkdir(output,{mode:0o700});
    try {
        await copyFile(executable,join(output,nativeWorkerFilename),constants.COPYFILE_EXCL);
        const path = join(output,"manifest.json");
        await writeFile(path,JSON.stringify(manifest,null,2)+"\n",{flag:"wx",mode:0o600});
        console.log(await digest(path));
    } catch (error) {
        await rm(output,{force:true,recursive:true});
        throw error;
    }
} finally {
    await rm(directory,{force:true,recursive:true});
}
