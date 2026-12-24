import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { create, extract, list } from "tar";
import { isPackageSourcePath, packageDigest, packageManifestFile } from "@archeonis/unvibe-language/packages";

const run = promisify(execFile);
const artifactType = "application/vnd.unvibe.spec.v1";
const layerType = "application/vnd.unvibe.spec.layer.v1.tar+gzip";
const archiveName = "spec.tar.gz";
const imageManifest = "application/vnd.oci.image.manifest.v1+json";

function registry(name) {
  const host = process.env.UNVIBE_REGISTRY || "ghcr.io";
  if (!/^[a-z0-9.-]+(?::[0-9]+)?$/.test(host) || host.startsWith("-")) throw new Error("UNVIBE_REGISTRY must be a registry hostname with an optional port");
  const [owner, packageName] = name.split(".");
  return {
    repository: `${host}/${owner}/${packageName}`,
    flags: /^(?:localhost|127\.0\.0\.1):[0-9]+$/.test(host) ? ["--plain-http"] : [],
  };
}

async function oras(args, cwd) {
  try {
    return (await run("oras", args, { cwd, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 })).stdout;
  } catch (error) {
    if (error.code === "ENOENT") throw new Error("Install the ORAS CLI to access the Unvibe package registry", { cause: error });
    throw new Error(error.stderr?.trim() || error.message, { cause: error });
  }
}

async function descriptor(reference, flags) {
  const result = JSON.parse(await oras(["manifest", "fetch", "--descriptor", ...flags, reference]));
  if (!packageDigest.test(result.digest) || result.mediaType !== imageManifest) throw new Error(`Invalid OCI manifest descriptor for ${reference}`);
  return result;
}

function digest(bytes) {
  return `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
}

async function checkBlob(path, layer) {
  if ((await stat(path)).size !== layer.size) throw new Error("OCI package layer size mismatch");
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  if (`sha256:${hash.digest("hex")}` !== layer.digest) throw new Error("OCI package layer digest mismatch");
}

async function inspectArchive(archive) {
  const files = new Set();
  const directories = new Set();
  let invalid;
  await list({ file: archive, strict: true, onReadEntry(entry) {
    const path = entry.path;
    if (entry.type === "Directory") {
      const dir = path.replace(/\/$/, "");
      if (dir !== "spec" && !isPackageSourcePath(`${dir}/module.uv`)) invalid ??= path;
      directories.add(dir);
    } else if (entry.type !== "File" || (path !== packageManifestFile && !isPackageSourcePath(path)) || files.has(path)) {
      invalid ??= path;
    } else files.add(path);
  } });
  if (invalid !== undefined || [...directories].some((dir) => files.has(dir)) || !files.has(packageManifestFile)) {
    throw new Error(`Invalid package archive or unsafe path: ${JSON.stringify(invalid ?? packageManifestFile)}`);
  }
}

export async function fetchPackage(name, version, lockedDigest, temporary, destination) {
  const { repository, flags } = registry(name);
  const expected = lockedDigest ?? (await descriptor(`${repository}:${version}`, flags)).digest;
  const manifestFile = join(temporary, "manifest.json");
  await oras(["manifest", "fetch", ...flags, "--output", manifestFile, `${repository}@${expected}`]);
  const bytes = await readFile(manifestFile);
  if (digest(bytes) !== expected) throw new Error(`OCI manifest digest mismatch for ${name}@${version}`);
  const manifest = JSON.parse(bytes);
  const [layer] = manifest.layers ?? [];
  if (manifest.schemaVersion !== 2 || manifest.mediaType !== imageManifest || manifest.artifactType !== artifactType ||
      manifest.layers?.length !== 1 || layer?.mediaType !== layerType || !packageDigest.test(layer.digest) ||
      !Number.isSafeInteger(layer.size) || layer.size <= 0) throw new Error(`Invalid OCI spec package ${name}@${version}`);
  const archive = join(temporary, archiveName);
  await oras(["blob", "fetch", ...flags, "--output", archive, `${repository}@${layer.digest}`]);
  await checkBlob(archive, layer);
  await inspectArchive(archive);
  await mkdir(destination);
  await extract({ file: archive, cwd: destination, strict: true, preserveOwner: false, chmod: false, noMtime: true });
  return expected;
}

export async function packageSources(root) {
  const files = [];
  async function visit(path) {
    for (const entry of await readdir(join(root, path), { withFileTypes: true })) {
      const source = `${path}/${entry.name}`;
      if (entry.isSymbolicLink()) throw new Error(`Package sources cannot contain symbolic links: ${source}`);
      if (entry.isDirectory()) await visit(source);
      else if (entry.isFile() && entry.name.endsWith(".uv")) {
        if (!isPackageSourcePath(source)) throw new Error(`Invalid package source path: ${source}`);
        files.push(source);
      }
    }
  }
  await visit("spec");
  return files.sort();
}

export async function pushPackage(name, version, root, files, temporary) {
  const { repository, flags } = registry(name);
  const reference = `${repository}:${version}`;
  let existing;
  try { existing = await descriptor(reference, flags); }
  catch (error) {
    // ORAS distinguishes a missing reference from authorization and transport errors.
    if (!/\bnot found\s*$/i.test(error.message) || !error.message.includes(reference)) throw error;
  }
  if (existing) throw new Error(`Package ${name}@${version} already exists`);
  const archive = join(temporary, archiveName);
  await create({ cwd: root, file: archive, gzip: true, portable: true, noMtime: true, noDirRecurse: true, strict: true },
    [packageManifestFile, ...files]);
  await inspectArchive(archive);
  const result = JSON.parse(await oras(["push", ...flags, "--format", "json", "--artifact-type", artifactType,
    reference, `${archiveName}:${layerType}`], temporary));
  if (!packageDigest.test(result.digest)) throw new Error("Registry publication returned an invalid OCI digest");
  return { reference, digest: result.digest };
}
