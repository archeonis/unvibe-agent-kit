import { readFile } from "node:fs/promises";
import { dirname, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { loadModel } from "@archeonis/unvibe-language";
import { confinedPath } from "./plugin-registry.ts";

const standardModules = new Map(Object.entries({
  StaticRules: "static-rules", Ast: "ast", Dependency: "dependency", Metrics: "metrics", Call: "call", Cli: "cli", NodeTest: "node-test", Judge: "judge",
}).map(([name, file]) => [name, {
  id: `.unvibe-observation-modules/${name}.uv`,
  path: fileURLToPath(import.meta.resolve(`@archeonis/unvibe-language/stdlib/${file}.uv`)),
}]));

export async function loadConcreteModel(root: string, entry: string) {
  const externalSources: Record<string, string> = Object.create(null);
  const localSources: Record<string, string> = Object.create(null);
  async function snapshot(id: string) {
    if (id.startsWith(".unvibe-observation-modules/")) throw new TypeError("Reserved observation module namespace");
    const path = await confinedPath(root, id);
    localSources[id] = path;
    return { id, text: await readFile(path, "utf8") };
  }
  const initial = await snapshot(entry);
  const loaded = await loadModel({
    roots: [initial],
    resolver: {
      byPath: (from, path) => snapshot(posix.normalize(posix.join(dirname(from).split("\\").join("/"), path))),
      async byModule(name) {
        const selected = standardModules.get(name);
        if (!selected) return [];
        externalSources[selected.id] = selected.path;
        return [{ id: selected.id, text: await readFile(selected.path, "utf8") }];
      },
    },
  });
  if (loaded.status !== "loaded") throw new TypeError(loaded.diagnostics.map(({ reason, span }) => `${span.file}:${span.start.line}: ${reason}`).join("; "));
  return {model:loaded.model,initial,externalSources,localSources};
}
