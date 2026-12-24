import { randomUUID } from "node:crypto";
import { copyFile, lstat, mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  packageCacheRoot, packageDigest, packageDigestFile, packageLockFile, packageManifestFile,
  readCachedPackage, readPackageLock, readPackageManifest, resolvePackageGraph, sameDependencies, verifyPackageLock,
} from "@archeonis/unvibe-language/packages";
import { fetchPackage, packageSources, pushPackage } from "./package-registry.mjs";

async function cachedRelease(location, name, version, locked) {
  try {
    if (!(await lstat(location)).isDirectory()) throw new Error(`Invalid cache path for ${name}@${version}`);
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
  if (locked) {
    await readCachedPackage(name, locked);
    return locked;
  }
  const digest = (await readFile(join(location, packageDigestFile), "utf8")).trim();
  if (!packageDigest.test(digest)) throw new Error(`Invalid cached content digest for ${name}@${version}`);
  const { dependencies } = await readPackageManifest(location, true);
  const pkg = { version, digest, dependencies };
  await readCachedPackage(name, pkg);
  return pkg;
}

async function installRelease(name, version, locked) {
  const cache = packageCacheRoot();
  const parent = join(cache, name);
  await mkdir(parent, { recursive: true });
  if (await realpath(parent) !== join(await realpath(cache), name)) throw new Error(`Invalid cache directory for ${name}`);
  const path = join(parent, version);
  const cached = await cachedRelease(path, name, version, locked);
  if (cached) return cached;
  const temporary = await mkdtemp(join(parent, ".install-"));
  const destination = join(temporary, "package");
  try {
    const digest = await fetchPackage(name, version, locked?.digest, temporary, destination);
    const manifest = await readPackageManifest(destination, true);
    if (manifest.name !== name || manifest.version !== version) throw new Error(`Published manifest does not match ${name}@${version}`);
    const pkg = { version, digest, dependencies: manifest.dependencies };
    if (locked && !sameDependencies(pkg.dependencies, locked.dependencies)) {
      throw new Error(`Published dependencies do not match uv.lock for ${name}@${version}`);
    }
    await writeFile(join(destination, packageDigestFile), `${digest}\n`, { flag: "wx" });
    try { await rename(destination, path); }
    catch (error) {
      if (!["EEXIST", "ENOTEMPTY", "EPERM"].includes(error.code) || !await cachedRelease(path, name, version, pkg)) throw error;
    }
    return pkg;
  } finally { await rm(temporary, { recursive: true, force: true }); }
}

async function updateLock(root, lock) {
  const path = join(root, packageLockFile);
  const temporary = join(root, `.${packageLockFile}.${randomUUID()}`);
  try {
    await writeFile(temporary, `${JSON.stringify(lock, null, 2)}\n`, { flag: "wx" });
    await rename(temporary, path);
  } finally { await rm(temporary, { force: true }); }
}

async function install(root, locked) {
  const manifest = await readPackageManifest(root);
  if (!manifest) throw new Error(`Cannot find ${packageManifestFile} in ${root}`);
  const { dependencies } = manifest;
  const lock = locked ? await verifyPackageLock(root, dependencies) : await readPackageLock(root);
  const packages = await resolvePackageGraph(dependencies, (name, version) => {
    const previous = lock?.packages[name];
    return installRelease(name, version, previous?.version === version ? previous : undefined);
  });
  if (!locked) await updateLock(root, { format: 1, dependencies, packages: Object.fromEntries([...packages.keys()].sort().map((name) => [name, packages.get(name)])) });
  console.log(`Installed ${packages.size} spec package(s).`);
}

async function publish(root) {
  if (!(await lstat(join(root, packageManifestFile))).isFile() || !(await lstat(join(root, "spec"))).isDirectory()) {
    throw new Error("Package manifest and spec directory must be local, regular inputs");
  }
  const sources = await packageSources(root);
  const temporary = await mkdtemp(join(tmpdir(), "unvibe-publish-"));
  const stage = join(temporary, "source");
  try {
    await mkdir(stage);
    await copyFile(join(root, packageManifestFile), join(stage, packageManifestFile));
    const manifest = await readPackageManifest(stage, true);
    if (Object.keys(manifest.dependencies).length) {
      await verifyPackageLock(root, manifest.dependencies);
      await copyFile(join(root, packageLockFile), join(stage, packageLockFile));
    }
    const files = new Set(sources);
    for (const [module, path] of Object.entries(manifest.modules)) {
      if (!files.has(path)) throw new Error(`Indexed module ${module} is missing: ${path}`);
    }
    for (const path of sources) {
      const output = join(stage, path);
      await mkdir(dirname(output), { recursive: true });
      await copyFile(join(root, path), output);
    }
    const { validateProject } = await import("@archeonis/unvibe-language");
    const graph = await validateProject({ projectRoot: stage, entries: sources });
    const byPath = new Map(graph.files.map((file) => [file.path, file]));
    for (const path of sources) {
      if (byPath.get(path).ast.modules.length !== 1) throw new Error(`Package source must declare exactly one module: ${path}`);
    }
    for (const [module, path] of Object.entries(manifest.modules)) {
      if (byPath.get(path).ast.modules[0].name.name !== module) {
        throw new Error(`Indexed source ${path} does not declare module ${module}`);
      }
    }
    const { reference, digest } = await pushPackage(manifest.name, manifest.version, stage, sources, temporary);
    console.log(`Published ${reference} (${digest}).`);
  } finally { await rm(temporary, { recursive: true, force: true }); }
}

export async function packageCommand(command, args) {
  const { values } = parseArgs({ args, options: {
    root: { type: "string" },
    ...(command === "install" ? { locked: { type: "boolean" } } : {}),
  } });
  const root = resolve(values.root ?? process.cwd());
  if (command === "install") await install(root, values.locked);
  else await publish(root);
}
