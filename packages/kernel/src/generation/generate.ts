import { readFile, realpath } from "node:fs/promises";
import { resolve } from "node:path";
import { loadModel, validateProject, type AstRefinement, type Specification, type ValidationOptions } from "@archeonis/unvibe-language";
import type { Artifact, GenerationDiagnostic } from "@archeonis/unvibe-plugin-api";
import { parseStrictJson } from "../core/strict-json.ts";
import { renderSutContract } from "../refinement/generate-sut.ts";
import { confinedPath, pluginRegistry, relativePath } from "../refinement/plugin-registry.ts";
import { applyFiles, planFiles } from "./files.ts";

type Target = Readonly<{ generator: string; plugin?: string; output: string; options?: Record<string, unknown> }>;
export type GenerateOptions = ValidationOptions & Readonly<{
  only?: string;
  mode?: "write" | "dry-run" | "check";
}>;

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function outputPath(value: unknown): value is string {
  return relativePath(value) && value.split("/").every((part) =>
    part.toLowerCase() !== ".git" && !/[<>?*"|]|[. ]$/u.test(part) &&
    !/^(?:con|nul|aux|prn|com[0-9]|lpt[0-9])(?:\.|$)/iu.test(part));
}

async function targets(root: string): Promise<Target[]> {
  const manifest: unknown = parseStrictJson(await readFile(await confinedPath(root, "package.json"), "utf8"));
  const value = record(manifest) && record(manifest.unvibe) ? manifest.unvibe.generate : undefined;
  if (!Array.isArray(value) || !value.length) throw new TypeError("Expected a nonempty unvibe.generate array in package.json");
  return value.map((target: unknown) => {
    if (!record(target) || typeof target.generator !== "string" || !target.generator.trim() ||
        (target.output !== "." && !outputPath(target.output)) ||
        (target.plugin !== undefined && typeof target.plugin !== "string") ||
        (target.options !== undefined && !record(target.options)) ||
        Object.keys(target).some((key) => !["generator", "output", "options", "plugin"].includes(key))) {
      throw new TypeError("Invalid unvibe.generate target");
    }
    return { generator: target.generator, output: target.output, plugin: target.plugin, options: target.options };
  });
}

function immutable<T extends object>(root: T): T {
  const pending: object[] = [root];
  const seen = new Set<object>();
  while (pending.length) {
    const node = pending.pop()!;
    if (seen.has(node)) continue;
    seen.add(node);
    for (const child of Object.values(node)) if (child && typeof child === "object") pending.push(child);
    Object.freeze(node);
  }
  return root;
}

function sourceIdentity(specification: Specification) {
  return JSON.stringify(specification.files.map(({path, sourceDigest}) => [path, sourceDigest]).sort());
}

export async function listGenerators(projectRoot = process.cwd()) {
  const root = await realpath(resolve(projectRoot));
  return (await pluginRegistry(root).generators()).map(({plugin, id}) => ({plugin, id}));
}

export async function generate({ projectRoot = process.cwd(), entries, moduleSources, only, mode = "write" }: GenerateOptions = {}) {
  const root = await realpath(resolve(projectRoot));
  const selected = (await targets(root)).filter(({generator}) => only === undefined || generator === only);
  if (!selected.length) throw new TypeError(`No configured generation target for ${only}`);
  const registry = await pluginRegistry(root).generators();
  const specification = immutable(await validateProject({projectRoot: root, entries, moduleSources}));
  const entryPaths = new Set(specification.entries);
  const modules = Object.freeze(specification.files.filter(({path}) => entryPaths.has(path)).flatMap(({ast}) => ast.modules));
  const refinements = new Map<string, AstRefinement>(modules.flatMap(({refinements}) => (refinements ?? []).map((refinement) => [refinement.id, refinement])));
  let formed: ReturnType<typeof loadModel> | undefined;
  const host = Object.freeze({
    async sutContract(refinementId: string) {
      const refinement = refinements.get(refinementId);
      if (!refinement) throw new TypeError(`Unknown selected refinement ${refinementId}`);
      const result = await (formed ??= loadModel({projectRoot: root, specification: specification.entries, moduleSources}));
      if (result.status !== "loaded") throw new TypeError(result.diagnostics.map(({reason}) => reason).join("; "));
      if (sourceIdentity(result.model.specification) !== sourceIdentity(specification)) throw new Error("Specification changed during generation");
      return renderSutContract(result.model, refinement);
    },
  });
  const artifacts: (Artifact & {content: Buffer})[] = [];
  const diagnostics: GenerationDiagnostic[] = [];
  for (const target of selected) {
    const candidates = registry.filter(({id, plugin}) => id === target.generator && (!target.plugin || plugin === target.plugin));
    if (candidates.length !== 1) throw new TypeError(`${candidates.length ? "Ambiguous" : "Unknown"} generator ${target.generator}`);
    const plugin = await candidates[0].load();
    const result = await plugin.generate(Object.freeze({ specification, modules, options: immutable(target.options ?? {}), host }));
    if (!result || !Array.isArray(result.artifacts) ||
        (result.diagnostics !== undefined && !Array.isArray(result.diagnostics))) {
      throw new TypeError(`Invalid generation result from ${target.generator}`);
    }
    for (const diagnostic of result.diagnostics ?? []) {
      if (!diagnostic || typeof diagnostic.message !== "string" || !["warning", "error"].includes(diagnostic.severity)) {
        throw new TypeError(`Invalid generation diagnostic from ${target.generator}`);
      }
      diagnostics.push(diagnostic);
    }
    for (const artifact of result.artifacts) {
      if (!artifact || !outputPath(artifact.path) || !["overwrite", "create-once"].includes(artifact.mode) ||
          (typeof artifact.content !== "string" && !(artifact.content instanceof Uint8Array))) {
        throw new TypeError(`Invalid generation artifact path, content or mode from ${target.generator}`);
      }
      artifacts.push({
        path: target.output === "." ? artifact.path : `${target.output}/${artifact.path}`,
        content: Buffer.from(artifact.content as Uint8Array),
        mode: artifact.mode,
      });
    }
  }
  const errors = diagnostics.filter(({severity}) => severity === "error");
  if (errors.length) throw new Error(errors.map(({message, span}) => span ? `${span.file}:${span.start.line}:${span.start.column}: ${message}` : message).join("\n"));
  const plan = await planFiles(root, artifacts);
  if (mode === "write") await applyFiles(root, plan);
  return {
    diagnostics,
    stale: plan.some(({action}) => action === "create" || action === "replace"),
    files: plan.map(({path, mode, action}) => ({path, mode, action})),
  };
}
