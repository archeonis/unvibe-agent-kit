import { resolve } from "node:path";
import { loadModel } from "@archeonis/unvibe-language";

export const behaviorSource = ".unvibe-stdlib/behavior.uv";

export async function loadConcreteModel(root: string, entry: string) {
  const externalSources: Record<string, string> = Object.create(null);
  const localSources: Record<string, string> = Object.create(null);
  const loaded = await loadModel({
    projectRoot: root,
    specification: entry,
    onResolvedFile(_requested, canonical) { localSources[canonical] = resolve(root, canonical); },
    onExternalFile(id, absolute) { externalSources[id] = absolute; },
  });
  if (loaded.status !== "loaded") throw new TypeError(loaded.diagnostics.map(({ reason, span }) => `${span.file}:${span.start.line}: ${reason}`).join("; "));
  return { model: loaded.model, externalSources, localSources };
}
