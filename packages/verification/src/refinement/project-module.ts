import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { registerHooks } from "node:module";
import { isAbsolute, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export type ProjectModuleInput = readonly [path: string,digest: string];
export type ProjectModuleLookup = readonly [requested:string,canonical:string];
const generationKey = "unvibe-module-generation";
const activeGeneration = new AsyncLocalStorage<string>();

/** Refresh the project-local graph, without reloading installed package instances. */
export async function withProjectModule<T>(root:string, absolute:string, use:(exports:Record<string,unknown>)=>T|Promise<T>) {
  root = realpathSync(root);
  const generation = randomUUID();
  const seen = new Map<string,string>();
  const lookups = new Map<string,string>();
  const entry = pathToFileURL(realpathSync(absolute));
  entry.searchParams.set(generationKey,generation);
  function local(path:string) {
    const name = relative(root,path);
    if (!name || name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name) || name.split(sep).includes("node_modules")) return undefined;
    return name.split(sep).join("/");
  }
  function tracked(url:URL) {
    if (url.protocol !== "file:") return undefined;
    const path = realpathSync(fileURLToPath(url)), name = local(path);
    return name ? {path,name} : undefined;
  }
  const hook = registerHooks({
    resolve(specifier,context,next) {
      if (activeGeneration.getStore() !== generation || !context.parentURL || !/^\.\.?\//u.test(specifier)) return next(specifier,context);
      const parent = new URL(context.parentURL);
      if (parent.protocol !== "file:" || !local(fileURLToPath(parent))) return next(specifier,context);
      const requested = new URL(specifier,parent);
      const name = local(fileURLToPath(requested));
      if (!name) return next(specifier,context);
      // Resolve the filesystem edge before Node can reuse a cached symlink target.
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
  } finally { hook.deregister(); }
}

export async function importProjectModule(root:string,absolute:string) {
  const {value:exports,inputs,lookups} = await withProjectModule(root,absolute,(exports)=>exports);
  return {exports,inputs,lookups};
}
