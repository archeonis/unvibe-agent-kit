import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFile, readdir, realpath } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { fastCheckSamplingProtocol, modelCheckClaims, pluginApiVersion, type ModelCheckCapability, type ModelCheckClaim,
  type ObservationCapability, type PluginManifest, type SamplingCapability, type SamplingFamily, type VerificationPlugin } from "@archeonis/unvibe-plugin-api";
import { parseStrictJson } from "../core/strict-json.ts";
import { isUnavailablePath } from "./file-availability.ts";

export const digest = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const packageName = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/u;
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

const loadedPackageIdentities = new Map<string, string>();
const loadedToolIdentities = new Map<string, string>();

type Registered = Readonly<{
  plugin: string; identity: string; inputs: readonly string[]; load(): Promise<VerificationPlugin>;
}>;
export type RegisteredObservation = ObservationCapability & Registered & { basis: NonNullable<ObservationCapability["basis"]> };
export type RegisteredModelCheck = ModelCheckCapability & Registered;
export type RegisteredSampling = SamplingCapability & Registered;
type Capability = RegisteredObservation | RegisteredModelCheck | RegisteredSampling;
const defaultSampler = "@archeonis/unvibe-plugin-fast-check";

async function readPluginPackage(projectRoot: string, name: string, setupPath?: string, fallback = false) {
  if (name === "@archeonis/unvibe-plugin-cli" || name === "@archeonis/unvibe-plugin-node") {
    throw new TypeError(`Retired observation package ${name}. Use a TypeScript refinement binding with examples or cliSession.`);
  }
  if (!packageName.test(name)) throw new TypeError("Expected an installed npm package name");
  if (setupPath && (!relativePath(setupPath) || !/\.[cm]?[jt]s$/u.test(setupPath))) {
    throw new TypeError("Expected a project-relative setup module");
  }
  const require = createRequire(resolve(projectRoot,"package.json"));
  const capabilities = new Map<string,Capability>();
  const manifestModule = `${name}/unvibe-plugin.json`;
  let resolvedManifest;
  try { resolvedManifest = require.resolve(manifestModule); }
  catch (error) {
    if (!fallback || !missingPlugin(error)) throw error;
    resolvedManifest = createRequire(import.meta.url).resolve(manifestModule);
  }
  const manifestPath = await realpath(resolvedManifest);
  const root = dirname(manifestPath);
  const metadata = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
  const manifest = parseStrictJson(await readFile(manifestPath, "utf8")) as Partial<PluginManifest> | null;
  if (metadata.name !== name || typeof metadata.version !== "string" || manifest?.apiVersion !== pluginApiVersion) {
    throw new TypeError(`Incompatible plugin API for ${name}; expected ${pluginApiVersion}`);
  }
  if (!relativePath(manifest.entry) || !manifest.entry.endsWith(".mjs") || !Array.isArray(manifest.capabilities) ||
      !manifest.capabilities.length || Object.keys(manifest).some((key) => !["apiVersion", "entry", "capabilities", "inputs", "tools"].includes(key))) {
    throw new TypeError(`Invalid plugin manifest for ${name}`);
  }
  const inputs: unknown = manifest.inputs ?? [];
  const tools: unknown = manifest.tools ?? [];
  if (!Array.isArray(inputs) || !inputs.every(relativePath) || !Array.isArray(tools) ||
      !tools.every((tool) => typeof tool === "string" && packageName.test(tool))) {
    throw new TypeError(`Invalid plugin inputs or tools in ${name}`);
  }
  const toolIdentities = await Promise.all(tools.map(async (tool: string) => {
    let path: string;
    const resolver = Object.hasOwn(metadata.dependencies ?? {}, tool) ? createRequire(manifestPath) : require;
    try { path = await realpath(resolver.resolve(`${tool}/package.json`)); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "MODULE_NOT_FOUND") return [tool, null];
      throw error;
    }
    return [tool, await packageDigest(dirname(path))];
  }));
  const setupFile = setupPath ? await confinedPath(projectRoot, setupPath) : undefined;
  const setupDigest = setupFile ? digest(await readFile(setupFile)) : null;
  const packageIdentity = digest(JSON.stringify([name, metadata.version, await packageDigest(root)]));
  const toolIdentity = digest(JSON.stringify(toolIdentities));
  const identity = digest(JSON.stringify([packageIdentity, toolIdentity, setupDigest]));
  const entry = await confinedPath(root, manifest.entry);
  let loaded: Promise<VerificationPlugin> | undefined;
  function load(): Promise<VerificationPlugin> {
    const previous = loadedPackageIdentities.get(entry);
    if (previous !== undefined && previous !== packageIdentity) throw new Error(`Plugin inputs changed; start a fresh process for ${name}`);
    const toolKey = JSON.stringify([projectRoot, entry]);
    const previousTools = loadedToolIdentities.get(toolKey);
    if (previousTools !== undefined && previousTools !== toolIdentity) throw new Error(`Plugin tools changed; start a fresh process for ${name}`);
    loadedPackageIdentities.set(entry, packageIdentity);
    loadedToolIdentities.set(toolKey, toolIdentity);
    const url = pathToFileURL(entry);
    url.searchParams.set("unvibe-plugin", packageIdentity);
    return loaded ??= import(url.href).then(async (module) => {
      let plugin = module.default;
      if (setupFile) {
        if (typeof module.createPlugin !== "function") throw new TypeError(`Plugin ${name} does not accept a setup module`);
        const setupUrl = pathToFileURL(setupFile);
        setupUrl.searchParams.set("unvibe-plugin", identity);
        plugin = await module.createPlugin((await import(setupUrl.href)).default);
      }
      if (typeof plugin?.run !== "function") {
        throw new TypeError(`Plugin ${name} must export a run function`);
      }
      return plugin;
    });
  }
  const registered = { plugin: name, identity, inputs: setupPath ? [...inputs, setupPath] : inputs, load };
  for (const item of manifest.capabilities) {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id.trim() || capabilities.has(item.id)) {
      throw new TypeError(`Invalid or duplicate capability in ${name}`);
    }
    const { id, kind } = item;
    if (kind === "observation") {
      const { type, argumentType, subjectByteLimit, basis = "static" } = item;
      if (typeof type !== "string" || !qualifiedName.test(type) ||
          argumentType !== undefined && (typeof argumentType !== "string" || !qualifiedName.test(argumentType)) ||
          subjectByteLimit !== undefined && (!Number.isSafeInteger(subjectByteLimit) || subjectByteLimit < 1 || subjectByteLimit > 16_777_216) ||
          !["static", "empirical", "qualitative"].includes(basis)) throw new TypeError(`Invalid observation capability ${id} in ${name}`);
      capabilities.set(id, { ...registered, kind, id, type, argumentType, subjectByteLimit, basis });
    } else if (kind === "model-check") {
      const { claims, scopes, claimScopes } = item;
      if (!Array.isArray(claims) || !claims.length || new Set(claims).size !== claims.length ||
          !claims.every((claim) => modelCheckClaims.includes(claim)) ||
          !Array.isArray(scopes) || !scopes.length || new Set(scopes).size !== scopes.length ||
          !scopes.every((scope) => scope === "finite" || scope === "depth") ||
          claimScopes !== undefined && (claimScopes === null || typeof claimScopes !== "object" || Array.isArray(claimScopes) ||
            Object.entries(claimScopes).some(([claim, allowed]) => !claims.includes(claim) || !Array.isArray(allowed) ||
              !allowed.length || new Set(allowed).size !== allowed.length || !allowed.every((scope) => scopes.includes(scope))))) {
        throw new TypeError(`Invalid model-check capability ${id} in ${name}`);
      }
      capabilities.set(id, { ...registered, kind, id, claims, scopes, claimScopes });
    } else if (kind === "sampling") {
      const { protocol, families } = item;
      if (protocol !== fastCheckSamplingProtocol || !Array.isArray(families) || !families.length ||
          new Set(families).size !== families.length || !families.every((family) => family === "pbt" || family === "mbt")) {
        throw new TypeError(`Invalid sampling capability ${id} in ${name}`);
      }
      capabilities.set(id, { ...registered, kind, id, protocol, families });
    } else throw new TypeError(`Unknown capability kind in ${name}: ${kind}`);
  }
  return capabilities;
}

function missingPlugin(error: unknown) {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code === "MODULE_NOT_FOUND" || code === "ERR_PACKAGE_PATH_NOT_EXPORTED";
}

type PluginRegistration = Readonly<{ package: string; setup?: string }>;

async function projectPlugins(root: string): Promise<readonly PluginRegistration[]> {
  let manifest: { unvibe?: { plugins?: unknown } } | null;
  try { manifest = parseStrictJson(await readFile(await confinedPath(root, "package.json"), "utf8")) as typeof manifest; }
  catch (error) {
    if (isUnavailablePath(error)) return [];
    throw error;
  }
  const plugins: unknown = manifest?.unvibe?.plugins;
  if (plugins === undefined) return [];
  if (!Array.isArray(plugins)) throw new TypeError("Expected unvibe.plugins to be an array in package.json");
  const names = new Set<string>();
  return plugins.map((entry) => {
    const registration = typeof entry === "string" ? { package: entry } : entry;
    if (!registration || typeof registration !== "object" || typeof registration.package !== "string" ||
        !packageName.test(registration.package) || names.has(registration.package) ||
        registration.setup !== undefined && typeof registration.setup !== "string" ||
        Object.keys(registration).some((key) => key !== "package" && key !== "setup")) {
      throw new TypeError("Invalid or duplicate unvibe.plugins registration in package.json");
    }
    names.add(registration.package);
    return { package: registration.package, setup: registration.setup };
  });
}

/** Manifest discovery is shared by all claims and never imports the plugin entry. */
export function pluginRegistry(root: string) {
  const inspected = new Map<string, ReturnType<typeof readPluginPackage>>();
  let registrations: ReturnType<typeof projectPlugins> | undefined;
  function read(name: string, setup?: string, fallback = false) {
    const key = JSON.stringify([name, setup, fallback]);
    const pending = inspected.get(key) ?? readPluginPackage(root, name, setup, fallback);
    inspected.set(key, pending);
    return pending;
  }
  async function* configured() {
    for (const { package: name, setup } of await (registrations ??= projectPlugins(root))) {
      yield (await read(name, setup)).values();
    }
  }
  return {
    async observation(id: string, name?: string, setup?: string): Promise<RegisteredObservation | undefined> {
      if (name) {
        try {
          const capability = (await read(name, setup)).get(id);
          return capability?.kind === "observation" ? capability : undefined;
        } catch (error) {
          if (!missingPlugin(error)) throw error;
          return;
        }
      }
      for await (const capabilities of configured()) for (const capability of capabilities) {
        if (capability.kind === "observation" && capability.id === id) return capability;
      }
    },
    async observationByType(type: string, requiresArgument: boolean): Promise<{capability?:RegisteredObservation;ambiguous?:true}> {
      let selected: RegisteredObservation | undefined;
      for await (const capabilities of configured()) for (const capability of capabilities) {
        if (capability.kind !== "observation" || capability.type !== type || Boolean(capability.argumentType) !== requiresArgument) continue;
        if (selected) return {ambiguous:true};
        selected = capability;
      }
      return {capability:selected};
    },
    async sampling(family: SamplingFamily): Promise<RegisteredSampling | undefined> {
      const matches = (capability: Capability): capability is RegisteredSampling =>
        capability.kind === "sampling" && capability.families.includes(family);
      for await (const capabilities of configured()) for (const capability of capabilities) {
        if (matches(capability)) return capability;
      }
      try { return [...(await read(defaultSampler, undefined, true)).values()].find(matches); }
      catch (error) { if (!missingPlugin(error)) throw error; }
    },
    async modelCheck(claim: ModelCheckClaim, scope: "finite" | "depth"): Promise<RegisteredModelCheck | undefined> {
      for await (const capabilities of configured()) for (const capability of capabilities) {
        if (capability.kind === "model-check" && capability.claims.includes(claim) && (capability.claimScopes?.[claim] ?? capability.scopes).includes(scope)) return capability;
      }
    },
  };
}

export type PluginRegistry = ReturnType<typeof pluginRegistry>;
