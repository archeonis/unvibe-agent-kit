import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { registerHooks } from "node:module";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export type ProjectModuleInput = readonly [path: string,digest: string];
export type ProjectModuleLookup = readonly [requested:string,canonical:string];
const generationKey = "unvibe-module-generation";
const activeGeneration = new AsyncLocalStorage<string>();

function explicitFileUrl(specifier:string,parent:URL):URL|undefined {
  if (/^file:/iu.test(specifier) || /^\.\.?\//u.test(specifier) || specifier.startsWith("/")) return new URL(specifier,parent);
  if (isAbsolute(specifier)) return pathToFileURL(specifier);
  return undefined;
}

/** Refresh the project-local graph, without reloading installed package instances. */
export async function withProjectModule<T>(root:string, absolute:string, use:(exports:Record<string,unknown>)=>T|Promise<T>, policy?:{
  resolve(requested:string,canonical:string):void;
  load(path:string,source:string,format:string|null|undefined):void;
}) {
  const suppliedRoot = resolve(root);
  root = realpathSync(suppliedRoot);
  const generation = randomUUID();
  const seen = new Map<string,string>();
  const lookups = new Map<string,string>();
  const entry = pathToFileURL(realpathSync(absolute));
  entry.searchParams.set(generationKey,generation);
  function local(path:string,base = root) {
    const name = relative(base,path);
    if (!name || name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name) || name.split(sep).includes("node_modules")) return undefined;
    return name.split(sep).join("/");
  }
  function tracked(url:URL) {
    if (url.protocol !== "file:") return undefined;
    const path = realpathSync(fileURLToPath(url)), name = local(path);
    return name ? {path,name} : undefined;
  }
  let rejected: unknown;
  function enforce(work:()=>void) {
    try { work(); } catch (error) { rejected ??= error; throw error; }
  }
  const hook = registerHooks({
    resolve(specifier,context,next) {
      if (activeGeneration.getStore() !== generation || !context.parentURL) return next(specifier,context);
      const parent = new URL(context.parentURL);
      if (parent.protocol !== "file:" || !local(fileURLToPath(parent))) return next(specifier,context);
      const requested = explicitFileUrl(specifier,parent);
      const requestedPath = requested && fileURLToPath(requested);
      const name = requestedPath && (local(requestedPath) ?? local(requestedPath,suppliedRoot));
      if (!requested || !name) {
        if (policy && (specifier === "node:module" || specifier === "module")) enforce(()=>policy.resolve(specifier,specifier));
        const resolved = next(specifier,context);
        const url = new URL(resolved.url);
        if (url.searchParams.get(generationKey) !== generation && tracked(url)) {
          throw new Error(`Unsupported project-local module reference: ${specifier}`);
        }
        return resolved;
      }
      // Resolve the filesystem edge before Node can reuse a cached symlink target.
      if (policy) enforce(()=>policy.resolve(name,tracked(requested)?.name ?? ""));
      const file = tracked(requested);
      if (!file) throw new Error(`Local project module resolves outside project: ${name}`);
      if (lookups.has(name) && lookups.get(name) !== file.name) throw new Error(`Module lookup changed: ${name}`);
      lookups.set(name,file.name);
      const url = pathToFileURL(file.path);
      url.search = requested.search;
      url.hash = requested.hash;
      url.searchParams.set(generationKey,generation);
      return next(url.href,context);
    },
    load(url,context,next) {
      const identified = new URL(url);
      if (identified.searchParams.get(generationKey) !== generation) return next(url,context);
      const file = tracked(identified);
      if (!file) return next(url,context);
      const hash = () => createHash("sha256").update(readFileSync(file.path)).digest("hex");
      const before = hash(), result = next(url,context);
      if (policy) enforce(()=>policy.load(file.name,readFileSync(file.path,"utf8"),result.format));
      if (hash() !== before || (seen.has(file.name) && seen.get(file.name) !== before)) throw new Error(`Module changed during loading: ${file.name}`);
      seen.set(file.name,before);
      return result;
    },
  });
  try {
    const value = await activeGeneration.run(generation,async()=>use(await import(entry.href) as Record<string,unknown>));
    const inputs:readonly ProjectModuleInput[] = Object.freeze([...seen].sort(([a],[b])=>a < b ? -1 : a > b ? 1 : 0)
      .map(([path,digest])=>Object.freeze([path,digest] as const)));
    const resolutions:readonly ProjectModuleLookup[] = Object.freeze([...lookups].sort(([a],[b])=>a < b ? -1 : a > b ? 1 : 0)
      .map((lookup)=>Object.freeze(lookup)));
    return {value,inputs,lookups:resolutions};
  } finally {
    hook.deregister();
    if (rejected) throw rejected;
  }
}

export async function importProjectModule(root:string,absolute:string) {
  const {value:exports,inputs,lookups} = await withProjectModule(root,absolute,(exports)=>exports);
  return {exports,inputs,lookups};
}
