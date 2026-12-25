import { atStart, SpecificationError, type Span } from "../core/model.ts";
import { packageLockFile, readCachedPackage, readPackageManifest, verifyPackageLock } from "./package-manifest.ts";

export const standardModules = new Map(Object.entries({
  Ast: "ast.uv", Behavior: "behavior.uv", Call: "call.uv", Collection: "collection.uv", Coverage: "coverage.uv",
  Composition: "composition.uv", Dependency: "dependency.uv", Graph: "graph.uv", Judge: "judge.uv",
  Metrics: "metrics.uv", Operation: "operation.uv", Refinement: "refinement.uv", Relation: "relation.uv",
  Role: "role.uv", Session: "session.uv", StaticRules: "static-rules.uv", Strings: "strings.uv",
}));

export type SourceRoot = Readonly<{
  absolute: string;
  prefix: string;
  kind: "project" | "stdlib" | "package";
  name?: string;
}>;

export async function installedPackageImports(project: SourceRoot) {
  const manifest = await readPackageManifest(project.absolute);
  const dependencies = manifest?.dependencies ?? {};
  const lock = Object.keys(dependencies).length ? await verifyPackageLock(project.absolute, dependencies) : undefined;
  const opened = new Map<string, ReturnType<typeof open>>();
  const imports = new Map<string, Map<string, Array<{ root: SourceRoot; path: string }>>>();
  async function open(name: string) {
    const locked = lock!.packages[name];
    try {
      const { root, manifest } = await readCachedPackage(name, locked);
      const owner: SourceRoot = { absolute: root, prefix: `.unvibe-packages/${name}/${locked.version}/`, kind: "package", name };
      return { owner, manifest };
    } catch (error) {
      throw new SpecificationError((error as Error).message, atStart(packageLockFile), { cause: error });
    }
  }
  function packageByName(name: string) {
    let cached = opened.get(name);
    if (!cached) { cached = open(name); opened.set(name, cached); }
    return cached;
  }
  return async (requester: SourceRoot, name: string, span: Span) => {
    if (requester.kind === "stdlib") return [];
    let index = imports.get(requester.prefix);
    if (!index) {
      index = new Map();
      function add(root: SourceRoot, modules: Readonly<Record<string, string>>) {
        for (const [module, path] of Object.entries(modules)) {
          const candidates = index!.get(module) ?? [];
          candidates.push({ root, path });
          index!.set(module, candidates);
        }
      }
      try {
        const own = requester.name ? (await packageByName(requester.name)).manifest : manifest;
        if (own) {
          add(requester, own.modules);
          for (const dependency of Object.keys(own.dependencies)) {
            const selected = await packageByName(dependency);
            add(selected.owner, selected.manifest.modules);
          }
        }
      } catch (error) {
        throw new SpecificationError((error as Error).message, span, { cause: error });
      }
      imports.set(requester.prefix, index);
    }
    return [...(index.get(name) ?? [])];
  };
}
