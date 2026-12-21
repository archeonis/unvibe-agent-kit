import { createHash, randomUUID } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { registerHooks } from "node:module";
import { isAbsolute, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export type ProjectModuleInput = readonly [path: string,digest: string];
const generationKey = "unvibe-module-generation";

/** Refresh the project-local graph, without reloading installed package instances. */
export async function withProjectModule<T>(root:string, absolute:string, use:(exports:Record<string,unknown>)=>T|Promise<T>) {
  const generation = randomUUID();
  const seen = new Map<string,string>();
  const entry = pathToFileURL(absolute);
  entry.searchParams.set(generationKey,generation);
  function tracked(url:URL) {
    if (url.protocol !== "file:") return undefined;
    const path = realpathSync(fileURLToPath(url));
    const name = relative(root,path);
    if (!name || name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name) || name.split(sep).includes("node_modules")) return undefined;
    return {path,name:name.split(sep).join("/")};
  }
  const hook = registerHooks({
    resolve(specifier,context,next) {
      const resolved = next(specifier,context);
      if (!context.parentURL || new URL(context.parentURL).searchParams.get(generationKey) !== generation) return resolved;
      const url = new URL(resolved.url);
      if (!tracked(url)) return resolved;
      url.searchParams.set(generationKey,generation);
      return {...resolved,url:url.href};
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
    const exports = await import(entry.href) as Record<string,unknown>;
    const value = await use(exports);
    const inputs:readonly ProjectModuleInput[] = Object.freeze([...seen].sort(([a],[b])=>a < b ? -1 : a > b ? 1 : 0)
      .map(([path,digest])=>Object.freeze([path,digest] as const)));
    return {value,inputs};
  } finally { hook.deregister(); }
}

export async function importProjectModule(root:string,absolute:string) {
  const {value:exports,inputs} = await withProjectModule(root,absolute,(exports)=>exports);
  return {exports,inputs};
}
