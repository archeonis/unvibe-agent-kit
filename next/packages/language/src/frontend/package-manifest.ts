import { lstat, readFile, realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { atStart, SpecificationError } from "../core/model.ts";

export const packageManifestFile = "unvibe.json";
export const packageLockFile = "uv.lock";
export const packageDigestFile = ".oci-digest";

export type PackageDependencies = Readonly<Record<string, string>>;
export type PackageManifest = Readonly<{
  name?: string;
  version?: string;
  dependencies: PackageDependencies;
  modules: Readonly<Record<string, string>>;
}>;
export type LockedPackage = Readonly<{
  version: string;
  digest: string;
  dependencies: PackageDependencies;
}>;
export type PackageLock = Readonly<{
  format: 1;
  dependencies: PackageDependencies;
  packages: Readonly<Record<string, LockedPackage>>;
}>;

const packageName = /^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$/;
const deviceName = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])\./;
const version = /^(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)$/;
export const packageDigest = /^sha256:[0-9a-f]{64}$/;
const moduleName = /^[A-Za-z_][A-Za-z_0-9\u2080-\u2089]*$/;

export function isPackageName(name: string): boolean {
  return packageName.test(name) && !deviceName.test(name);
}

export function isPackageSourcePath(path: string): boolean {
  return path.startsWith("spec/") && path.endsWith(".uv") && path.split("/").every((part) =>
    part !== "." && part !== ".." && !!part && !/[\\:\x00-\x1f]/.test(part));
}

function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} must be an object`);
  return value as Record<string, unknown>;
}

function entries(value: unknown, label: string): [string, unknown][] {
  return Object.entries(object(value, label)).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}

function dependencies(value: unknown): PackageDependencies {
  return Object.fromEntries(entries(value, "dependencies").map(([name, value]) => {
    if (!isPackageName(name) || typeof value !== "string" || !version.test(value)) {
      throw new Error(`Invalid dependency ${JSON.stringify(name)}: use owner.package and an exact X.Y.Z version`);
    }
    return [name, value];
  }));
}

export function sameDependencies(a: PackageDependencies, b: PackageDependencies): boolean {
  return Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([name, version]) => b[name] === version);
}

async function readJson(root: string, file: string, optional: boolean): Promise<unknown> {
  let text: string;
  try { text = await readFile(join(root, file), "utf8"); }
  catch (error) {
    if (optional && (error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new SpecificationError(`Cannot read ${file}`, atStart(file), { cause: error });
  }
  try { return JSON.parse(text); }
  catch (error) { throw new SpecificationError(`Invalid JSON in ${file}`, atStart(file), { cause: error }); }
}

export async function readPackageManifest(root: string, published: true): Promise<PackageManifest & { name: string; version: string }>;
export async function readPackageManifest(root: string, published?: false): Promise<PackageManifest | undefined>;
export async function readPackageManifest(root: string, published = false): Promise<PackageManifest | undefined> {
  const input = await readJson(root, packageManifestFile, !published);
  if (input === undefined) return undefined;
  try {
    const data = object(input, packageManifestFile);
    const { name, version: release } = data;
    if (published || name !== undefined || release !== undefined || data.modules !== undefined) {
      if (typeof name !== "string" || !isPackageName(name)) throw new Error("name must use owner.package");
      if (typeof release !== "string" || !version.test(release)) throw new Error("version must use X.Y.Z");
    }
    const moduleEntries = entries(data.modules === undefined ? {} : data.modules, "modules");
    const paths = new Set();
    const modules = Object.fromEntries(moduleEntries.map(([name, path]) => {
      if (!moduleName.test(name) || typeof path !== "string" || !isPackageSourcePath(path)) {
        throw new Error(`Invalid module index entry ${JSON.stringify(name)}: expected a .uv path under spec/`);
      }
      if (paths.has(path)) throw new Error(`Module index names share the source ${path}`);
      paths.add(path);
      return [name, path];
    }));
    if (published && !moduleEntries.length) throw new Error("A published package must index at least one module");
    return { name: name as string | undefined, version: release as string | undefined, modules,
      dependencies: dependencies(data.dependencies === undefined ? {} : data.dependencies) };
  } catch (error) {
    throw new SpecificationError((error as Error).message, atStart(packageManifestFile), { cause: error });
  }
}

export async function readPackageLock(root: string): Promise<PackageLock | undefined> {
  const parsed = await readJson(root, packageLockFile, true);
  if (parsed === undefined) return undefined;
  try {
    const data = object(parsed, packageLockFile);
    if (data.format !== 1) throw new Error("Unsupported lock format");
    const packages = Object.fromEntries(entries(data.packages, "packages").map(([name, entry]) => {
      const row = object(entry, name);
      if (!isPackageName(name) || typeof row.version !== "string" || !version.test(row.version) ||
          typeof row.digest !== "string" || !packageDigest.test(row.digest)) throw new Error(`Invalid lock entry for ${name}`);
      return [name, { version: row.version, digest: row.digest, dependencies: dependencies(row.dependencies) }];
    }));
    return { format: 1, dependencies: dependencies(data.dependencies), packages };
  } catch (error) {
    throw new SpecificationError(`${(error as Error).message}. Run unvibe install`, atStart(packageLockFile), { cause: error });
  }
}

/** Resolve one exact version per package, retaining both request paths for conflicts. */
export async function resolvePackageGraph<T extends { dependencies: PackageDependencies }>(roots: PackageDependencies,
  load: (name: string, version: string) => Promise<T>): Promise<Map<string, T>> {
  const requests = new Map<string, { version: string; chain: string[] }>();
  const packages = new Map<string, T>();
  async function visit(name: string, version: string, chain: string[], ancestors: Set<string>): Promise<void> {
    const path = [...chain, `${name}@${version}`];
    const previous = requests.get(name);
    if (previous && previous.version !== version) {
      throw new Error(`Conflicting versions for ${name}: ${previous.chain.join(" -> ")} and ${path.join(" -> ")}`);
    }
    if (ancestors.has(name)) throw new Error(`Package dependency cycle: ${path.join(" -> ")}`);
    if (previous) return;
    requests.set(name, { version, chain: path });
    const data = await load(name, version);
    packages.set(name, data);
    const active = new Set(ancestors).add(name);
    for (const [dependency, release] of Object.entries(data.dependencies)) await visit(dependency, release, path, active);
  }
  for (const [name, version] of Object.entries(roots)) await visit(name, version, [], new Set());
  return packages;
}

export function packageCacheRoot(): string {
  return resolve(process.env.UNVIBE_CACHE_DIR || join(homedir(), ".unvibe", "cache"));
}

export async function verifyPackageLock(root: string, dependencies: PackageDependencies): Promise<PackageLock> {
  try {
    const lock = await readPackageLock(root);
    if (!lock || !sameDependencies(dependencies, lock.dependencies)) throw new Error("Missing or stale package lock");
    const graph = await resolvePackageGraph(dependencies, async (name, version) => {
      const pkg = lock.packages[name];
      if (!pkg || pkg.version !== version) throw new Error(`Missing locked package ${name}@${version}`);
      return pkg;
    });
    if (graph.size !== Object.keys(lock.packages).length) throw new Error("Lock contains packages outside the dependency graph");
    return lock;
  } catch (error) {
    if (error instanceof SpecificationError) throw error;
    throw new SpecificationError(`${(error as Error).message}. Run unvibe install`, atStart(packageLockFile), { cause: error });
  }
}

export function isWithinSourceRoot(root: string, absolute: string): boolean {
  const path = relative(root, absolute);
  return path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path);
}

export async function readCachedPackage(name: string, pkg: LockedPackage): Promise<{ root: string; manifest: PackageManifest }> {
  try {
    const cache = packageCacheRoot();
    const location = join(cache, name, pkg.version);
    if (!(await lstat(location)).isDirectory()) throw new Error("Package version is not a directory");
    const root = await realpath(location);
    if (root !== join(await realpath(cache), name, pkg.version)) throw new Error("Package path redirects outside its cache location");
    const digest = await readFile(join(root, packageDigestFile), "utf8");
    if (digest.trim() !== pkg.digest) throw new Error("Cached package has a different content digest");
    const manifest = await readPackageManifest(root, true);
    if (manifest.name !== name || manifest.version !== pkg.version || !sameDependencies(manifest.dependencies, pkg.dependencies)) {
      throw new Error("Cached manifest does not match the lock");
    }
    return { root, manifest };
  } catch (error) {
    throw new Error(`Cannot use cached package ${name}@${pkg.version}: ${(error as Error).message}. Run unvibe install`, { cause: error });
  }
}
