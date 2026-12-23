import { readFile } from "node:fs/promises";
import { dirname, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { loadModel } from "@archeonis/unvibe-language";
import { confinedPath } from "./plugin-registry.ts";

const standardModules = new Map(Object.entries({
  StaticRules: "static-rules", Ast: "ast", Dependency: "dependency", Metrics: "metrics", Call: "call", Judge: "judge",
  Behavior:"behavior", Collection:"collection", Composition:"composition", Graph:"graph", Operation:"operation",
  Refinement:"refinement", Relation:"relation", Role:"role", Session:"session", Strings:"strings",
}).map(([name, file]) => [name, {
  id: `.unvibe-stdlib/${file}.uv`,
  path: fileURLToPath(import.meta.resolve(`@archeonis/unvibe-language/stdlib/${file}.uv`)),
}]));
const standardPaths = new Map([...standardModules.values()].map(({id,path})=>[id,path]));
export const behaviorSource = standardModules.get("Behavior")!.id;

export async function loadConcreteModel(root: string, entry: string) {
  const externalSources: Record<string, string> = Object.create(null);
  const localSources: Record<string, string> = Object.create(null);
  async function snapshot(id: string) {
    if (id.startsWith(".unvibe-stdlib/")) throw new TypeError("Reserved standard library namespace");
    const path = await confinedPath(root, id);
    localSources[id] = path;
    return { id, text: await readFile(path, "utf8") };
  }
  const initial = await snapshot(entry);
  async function standard(id: string) {
    const path = standardPaths.get(id);
    if (!path) return undefined;
    externalSources[id] = path;
    return {id,text:await readFile(path,"utf8")};
  }
  const loaded = await loadModel({
    roots: [initial],
    resolver: {
      byPath(from, path) {
        const id = posix.normalize(posix.join(dirname(from).split("\\").join("/"),path));
        return standardPaths.has(from) ? standard(id) : snapshot(id);
      },
      async byModule(name) {
        const selected = standardModules.get(name);
        if (!selected) return [];
        const source = await standard(selected.id);
        return source ? [source] : [];
      },
    },
  });
  if (loaded.status !== "loaded") throw new TypeError(loaded.diagnostics.map(({ reason, span }) => `${span.file}:${span.start.line}: ${reason}`).join("; "));
  return {model:loaded.model,initial,externalSources,localSources};
}
