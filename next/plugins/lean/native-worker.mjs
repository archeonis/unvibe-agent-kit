import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { open, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import { releaseArchive, version } from "./toolchain.mjs";

const digestPattern = /^[a-f0-9]{64}$/u;
const maxExecutableBytes = 256 * 1024 * 1024;
export const nativeWorkerFilename = "unvibe-lean-worker";

async function readBoundedFile(path, limit, exactSize) {
    const handle = await open(path,constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
        const info = await handle.stat();
        if (!info.isFile() || info.size === 0 || info.size > limit ||
            (exactSize !== undefined && info.size !== exactSize)) {
            throw new Error("Invalid native Lean artifact file");
        }
        const bytes = Buffer.alloc(info.size);
        let offset = 0;
        while (offset < bytes.length) {
            const {bytesRead} = await handle.read(bytes,offset,bytes.length-offset,offset);
            if (bytesRead === 0) throw new Error("Incomplete native Lean artifact file");
            offset += bytesRead;
        }
        return bytes;
    } finally {
        await handle.close();
    }
}

export async function materializeNativeWorker({manifestPath,manifestSha256},directory,identity) {
    if (typeof manifestPath !== "string" || !isAbsolute(manifestPath) ||
        typeof manifestSha256 !== "string" || !digestPattern.test(manifestSha256)) {
        throw new Error("A native Lean worker requires an absolute manifest path and a trusted SHA-256");
    }
    const manifestBytes = await readBoundedFile(manifestPath,64 * 1024);
    if (createHash("sha256").update(manifestBytes).digest("hex") !== manifestSha256) {
        throw new Error("Unrecognized native Lean manifest");
    }
    const manifest = JSON.parse(manifestBytes.toString("utf8"));
    if (manifest?.schema !== 1 || manifest.platform !== process.platform ||
        manifest.architecture !== process.arch || manifest.leanVersion !== version ||
        manifest.leanArchiveSha256 !== releaseArchive || manifest.protocol !== identity.protocol ||
        manifest.leanBinarySha256 !== identity.binary || manifest.leanRuntimeSha256 !== identity.runtime ||
        manifest.scalarSha256 !== identity.correspondence || manifest.workerSourceSha256 !== identity.transport ||
        !Number.isSafeInteger(manifest.workerBytes) || manifest.workerBytes <= 0 ||
        manifest.workerBytes > maxExecutableBytes || typeof manifest.workerSha256 !== "string" ||
        !digestPattern.test(manifest.workerSha256)) {
        throw new Error("Native Lean manifest does not describe the configured semantic worker");
    }
    const bytes = await readBoundedFile(join(dirname(manifestPath),nativeWorkerFilename),
        maxExecutableBytes,manifest.workerBytes);
    if (createHash("sha256").update(bytes).digest("hex") !== manifest.workerSha256) {
        throw new Error("Unrecognized native Lean worker binary");
    }
    const executable = join(directory,nativeWorkerFilename);
    await writeFile(executable,bytes,{mode:0o700,flag:"wx"});
    return {executable,manifestSha256,workerSha256:manifest.workerSha256};
}
