import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFile, readdir, realpath } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { observationApiVersion, type ObservationPlugin } from "@archeonis/unvibe-plugin-api";

export const digest = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const packageName = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/u;
const symbolName = /^[A-Za-z][A-Za-z0-9_]*$/u;
export const qualifiedName = /^[A-Za-z][A-Za-z0-9_]*\.[A-Za-z][A-Za-z0-9_]*$/u;

export function relativePath(path: unknown): path is string {
  return typeof path === "string" && !isAbsolute(path) && !/[\\:\x00-\x1f]/u.test(path)
    && path.split("/").every((part) => part && part !== "." && part !== "..");
}

export async function confinedPath(root: string, path: string): Promise<string> {
  if (!relativePath(path)) throw new TypeError(`Invalid project or package path: ${path}`);
  const actual = await realpath(resolve(root, path));
  if (!relativePath(relative(root, actual).split(sep).join("/"))) throw new TypeError(`Path escapes its selected root: ${path}`);
  return actual;
}

async function packageDigest(root: string): Promise<string> {
  const hash = createHash("sha256");
  async function visit(directory: string) {
    for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) await visit(path);
      else if (entry.isFile()) hash.update(JSON.stringify([relative(root, path).split(sep).join("/"), digest(await readFile(path))]));
      else throw new TypeError(`Unsupported entry in the installed plugin package: ${entry.name}`);
    }
  }
  await visit(root);
  return hash.digest("hex");
}

const loadedIdentities = new Map<string, string>();

type Capability = Readonly<{ id: string; type: string; plugin: string; identity: string; inputs: readonly string[]; load(): Promise<ObservationPlugin> }>;

export async function readPluginRegistry(projectRoot: string) {
  const configPath = await confinedPath(projectRoot, "unvibe.plugins.json");
  const configBytes = await readFile(configPath);
  const config = JSON.parse(configBytes.toString("utf8"));
  const names: unknown = config?.plugins;
  if (!Array.isArray(names) || !names.every((name) => typeof name === "string" && packageName.test(name)) || new Set(names).size !== names.length) {
    throw new TypeError("Expected distinct installed npm package names in unvibe.plugins.json plugins");
  }
  const require = createRequire(resolve(projectRoot, "unvibe.plugins.json"));
  const capabilities = new Map<string, Capability>();
  const modules = new Map<string, { id: string; path: string }>();
  for (const name of names as string[]) {
    const manifestPath = await realpath(require.resolve(`${name}/unvibe-plugin.json`));
    const root = dirname(manifestPath);
    const metadata = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    if (metadata.name !== name || typeof metadata.version !== "string" || manifest.apiVersion !== observationApiVersion) {
      throw new TypeError(`Incompatible observation API for ${name}; expected ${observationApiVersion}`);
    }
    const inputs: unknown = manifest.inputs ?? [];
    const tools: unknown = manifest.tools ?? [];
    if (!Array.isArray(inputs) || !inputs.every(relativePath) || !Array.isArray(tools) ||
        !tools.every((tool) => typeof tool === "string" && packageName.test(tool))) {
      throw new TypeError(`Invalid observation inputs or tools in ${name}`);
    }
    const toolIdentities = await Promise.all(tools.map(async (tool: string) => {
      let path: string;
      try { path = await realpath(require.resolve(`${tool}/package.json`)); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code === "MODULE_NOT_FOUND") return [tool, null];
        throw error;
      }
      return [tool, await packageDigest(dirname(path))];
    }));
    const identity = digest(JSON.stringify([name, metadata.version, await packageDigest(root), toolIdentities]));
    if (!relativePath(manifest.entry) || !manifest.entry.endsWith(".mjs") || !Array.isArray(manifest.observations)) {
      throw new TypeError(`Invalid observation manifest for ${name}`);
    }
    const entry = await confinedPath(root, manifest.entry);
    let loaded: Promise<ObservationPlugin> | undefined;
    function load(): Promise<ObservationPlugin> {
      const previous = loadedIdentities.get(entry);
      if (previous !== undefined && previous !== identity) throw new Error(`Observation plugin inputs changed; start a fresh process for ${name}`);
      loadedIdentities.set(entry, identity);
      const url = pathToFileURL(entry);
      url.searchParams.set("observation", identity);
      return loaded ??= import(url.href).then(({ default: plugin }) => {
        if (typeof plugin?.observe !== "function" && typeof plugin?.open !== "function") {
          throw new TypeError(`Plugin ${name} must export an observer or a session factory`);
        }
        return plugin;
      });
    }
    for (const { id, type } of manifest.observations) {
      if (typeof id !== "string" || !id || typeof type !== "string" || !qualifiedName.test(type) || capabilities.has(id)) {
        throw new TypeError(`Invalid or duplicate observation in ${name}: ${id}`);
      }
      capabilities.set(id, { id, type, plugin: name, identity, inputs, load });
    }
    for (const [module, path] of Object.entries(manifest.modules ?? {})) {
      if (!symbolName.test(module) || modules.has(module) || !relativePath(path) || !path.endsWith(".uv")) {
        throw new TypeError(`Invalid or duplicate specification module: ${module}`);
      }
      modules.set(module, { id: `.unvibe-observation-modules/${module}.uv`, path: await confinedPath(root, path) });
    }
  }
  return { capabilities, modules, configDigest: digest(configBytes) };
}
