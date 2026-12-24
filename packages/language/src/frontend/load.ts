import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, isAbsolute, relative, resolve, sep, posix, win32 } from "node:path";
import { atStart, SpecificationError, SpecificationSyntaxError, type Document, type Import, type LoadedDocument, type Span, type Specification } from "../core/model.ts";
import { parseSpecification } from "./parse.ts";
import { resolveDocuments } from "./resolve.ts";
import { installedPackageImports, standardModules, type SourceRoot } from "./package-sources.ts";
import { isPackageSourcePath, isWithinSourceRoot } from "./package-manifest.ts";

const { normalize, dirname: posixDirname, join: posixJoin } = posix;

export type ParseFileOptions = Omit<LoadOptions, "projectRoot" | "specification" | "alternate"> & Readonly<{
  /** Import containment boundary; defaults to the entry file's directory. */
  projectRoot?: string;
}>;

/** Parse one entry and follow only its transitive imports. The file is relative to projectRoot, or to the working directory when omitted. */
export function parseSpecificationFile(file: string, options: ParseFileOptions = {}): Promise<Specification> {
  const { projectRoot, ...loadOptions } = options;
  const entry = resolve(projectRoot ?? process.cwd(), file);
  return loadSpecification({ ...loadOptions, projectRoot: projectRoot ?? dirname(entry), specification: entry });
}

export type LoadOptions = Readonly<{
  projectRoot: string;
  /** Multiple entries share an identity index, but each retains its own import closure. */
  specification: string | readonly string[];
  /** Explicit wildcard import mappings from decoded module names to project-relative paths. */
  moduleSources?: ReadonlyMap<string, string>;
  alternate?: { replaces: string; file: string };
  /** Replace the contents of existing files by canonical project-relative path. */
  sourceOverrides?: ReadonlyMap<string, string>;
  /** Trace attempted inputs, including the remaining imports of a readable file after one import fails. */
  onFile?: (path: string) => void | Promise<void>;
  /** Observe the canonical identity selected for each filesystem lookup. */
  onResolvedFile?: (requested: string, canonical: string) => void | Promise<void>;
  /** Observe the canonical file backing a reached package or standard source identity. */
  onExternalFile?: (id: string, absolute: string) => void | Promise<void>;
}>;

type LoadFailure = { error: unknown };

// A traced load still fails, but a parse error must not be masked by a missing import.
function preferSyntaxFailure(first: LoadFailure | undefined, error: unknown): LoadFailure {
  if (!first || (error instanceof SpecificationSyntaxError && !(first.error instanceof SpecificationSyntaxError))) return { error };
  return first;
}

/** Load canonical source and resolve its declarations and module contracts. */
export async function loadSpecification({ projectRoot, specification, moduleSources, alternate, sourceOverrides, onFile, onResolvedFile, onExternalFile }: LoadOptions): Promise<Specification> {
  const roots = typeof specification === "string" ? [specification] : specification;
  const entrySpan = atStart(roots[0] ?? ".");
  if (!roots.length) throw new SpecificationError("Expected at least one specification entry", entrySpan);
  let root: string;
  try {
    root = await realpath(projectRoot);
  } catch (error) {
    throw new SpecificationError(`Cannot locate project root ${JSON.stringify(projectRoot)}`, entrySpan, { cause: error });
  }
  function withinRoot(absolute: string, span: Span): string {
    const path = relative(root, absolute);
    if (!isWithinSourceRoot(root, absolute)) {
      throw new SpecificationError("Specification path escapes project root", span);
    }
    return path.split(sep).join("/");
  }

  async function canonical(requested: string, span: Span): Promise<{ absolute: string; path: string }> {
    const requestedPath = withinRoot(requested, span);
    if (!requestedPath.endsWith(".uv")) throw new SpecificationError("Specification paths must use the .uv extension", span);
    let absolute: string;
    try {
      absolute = await realpath(requested);
    } catch (error) {
      throw new SpecificationError(`Cannot locate specification ${JSON.stringify(requestedPath)}`, span, { cause: error });
    }
    return { absolute, path: withinRoot(absolute, span) };
  }

  const replacement = alternate && {
    replaces: (await canonical(resolve(root, alternate.replaces), entrySpan)).path,
    file: (await canonical(resolve(root, alternate.file), entrySpan)).absolute,
  };

  const project: SourceRoot = { absolute: root, prefix: "", kind: "project" };
  const standard: SourceRoot = {
    absolute: await realpath(fileURLToPath(new URL("../../stdlib/", import.meta.url))),
    prefix: ".unvibe-stdlib/", kind: "stdlib",
  };
  const packageImports = await installedPackageImports(project);
  const locations = new Map<string, { root: SourceRoot; absolute: string }>();
  async function requestedSource(owner: SourceRoot, requested: string, span: Span): Promise<SourceInput> {
    let path: string, absolute: string;
    if (owner.kind === "project") {
      const requestedPath = withinRoot(requested, span);
      await onFile?.(requestedPath);
      ({ absolute, path } = await canonical(requested, span));
      if (path.startsWith(".unvibe-stdlib/") || path.startsWith(".unvibe-packages/")) {
        throw new SpecificationError("Reserved source namespace", span);
      }
      if (path !== requestedPath) await onFile?.(path);
      await onResolvedFile?.(requestedPath, path);
    } else {
      const requestedPath = relative(owner.absolute, requested).split(sep).join("/");
      if (!requestedPath.endsWith(".uv") || !isWithinSourceRoot(owner.absolute, requested)) {
        throw new SpecificationError("Specification path escapes its package or is not a .uv file", span);
      }
      await onFile?.(owner.prefix + requestedPath);
      try { absolute = await realpath(requested); }
      catch (error) { throw new SpecificationError(`Cannot locate specification ${JSON.stringify(owner.prefix + requestedPath)}`, span, { cause: error }); }
      if (!isWithinSourceRoot(owner.absolute, absolute)) throw new SpecificationError("Specification path escapes its package", span);
      const canonicalPath = relative(owner.absolute, absolute).split(sep).join("/");
      if (owner.kind === "package" && !isPackageSourcePath(canonicalPath)) {
        throw new SpecificationError("Package specifications must be under spec/", span);
      }
      path = owner.prefix + canonicalPath;
      if (path !== owner.prefix + requestedPath) await onFile?.(path);
      await onExternalFile?.(path, absolute);
    }
    locations.set(path, { root: owner, absolute });
    return { id: path, singleModule: owner.kind === "package", async text() {
      try {
        const override = owner.kind === "project" ? sourceOverrides?.get(path) : undefined;
        if (override !== undefined) {
          if (!(await stat(absolute)).isFile()) throw new Error("Editor buffers require a regular file");
          return override;
        }
        return await readFile(replacement?.replaces === path ? replacement.file : absolute, "utf8");
      } catch (error) { throw new SpecificationError(`Cannot read specification ${JSON.stringify(path)}`, span, { cause: error }); }
    } };
  }
  async function standardSource(module: string, span: Span) {
    const file = standardModules.get(module);
    if (file) return requestedSource(standard, resolve(standard.absolute, file), span);
  }
  const graph = await loadGraph(roots, (entry) => requestedSource(project, resolve(root, entry), atStart(entry)), async (id, imported) => {
    const { root: owner, absolute } = locations.get(id)!;
    if ("path" in imported) {
      requireRelativeImport(imported.path, imported.span);
      return requestedSource(owner, resolve(dirname(absolute), imported.path), imported.span);
    }
    const mapped = owner.kind === "project" ? moduleSources?.get(imported.module) : undefined;
    if (mapped !== undefined) {
      requireRelativeImport(mapped, imported.span);
      return requestedSource(project, resolve(root, mapped), imported.span);
    }
    const candidates = await packageImports(owner, imported.module, imported.span);
    if (standardModules.has(imported.module)) candidates.push({ root: standard, path: standardModules.get(imported.module)! });
    if (candidates.length > 1) {
      const names = candidates.map(({ root }) => root.name ?? (root.kind === "stdlib" ? "standard library" : "project"));
      throw new SpecificationError(`Ambiguous module ${imported.module}: ${names.join(", ")}`, imported.span);
    }
    if (!candidates.length) throw new SpecificationError(`Unknown wildcard import module ${JSON.stringify(imported.module)}; add an explicit module-source mapping`, imported.span);
    const [target] = candidates;
    return requestedSource(target.root, resolve(target.root.absolute, target.path), imported.span);
  }, !!onFile, standardSource);
  if (replacement && !graph.files.some(({ path }) => path === replacement.replaces)) {
    throw new SpecificationError("Alternate must replace a file in the specification graph", entrySpan);
  }
  return graph;
}

export type SourceSnapshot = Readonly<{ id: string; text: string; digest?: string }>;
export type SourceResolver = Readonly<{
  byPath(from: string, path: string): Promise<SourceSnapshot | undefined>;
  byModule(module: string): Promise<readonly SourceSnapshot[]>;
}>;
export class SourceUnavailableError extends SpecificationError {}

type SourceInput = SourceSnapshot | { id: string; singleModule?: boolean; text: () => Promise<string> };
function requireRelativeImport(path: string, span: Span): void {
  if (!path || isAbsolute(path) || win32.isAbsolute(path) || /^[a-z][a-z\d+.-]*:/i.test(path)) throw new SpecificationError("Import must be a relative file path", span);
}
function snapshot(source: SourceSnapshot, span: Span): SourceSnapshot {
  requireRelativeImport(source.id, span);
  if (!source.id.endsWith(".uv")) throw new SpecificationError("Specification paths must use the .uv extension", span);
  if (normalize(source.id) !== source.id || source.id.startsWith("../") || source.id.includes("\\") || source.id.includes("\0")) {
    throw new SpecificationError("Source identity must be a canonical project-relative .uv path", span);
  }
  if (typeof source.text !== "string") throw new SpecificationError("Source snapshot text must be a string", span);
  return { id: source.id, text: source.text, digest: source.digest };
}

/** Resolve snapshots through the same parser and linker as the filesystem loader. */
export async function loadSpecificationFromSources(roots: readonly SourceSnapshot[], resolver: SourceResolver): Promise<Specification> {
  return loadGraph(roots.map((root) => snapshot(root, atStart(root.id))), async (root) => root, async (id, imported) => {
    if ("module" in imported) {
      const sources = await resolver.byModule(imported.module);
      if (!sources.length) throw new SourceUnavailableError(`No source for module ${JSON.stringify(imported.module)}`, imported.span);
      if (sources.length !== 1) throw new SpecificationError(`Ambiguous sources for module ${JSON.stringify(imported.module)}`, imported.span);
      return snapshot(sources[0], imported.span);
    }
    requireRelativeImport(imported.path, imported.span);
    const normalized = normalize(posixJoin(posixDirname(id), imported.path));
    if (normalized === ".." || normalized.startsWith("../") || imported.path.includes("\\") || imported.path.includes("\0")) {
      throw new SpecificationError("Specification path escapes project root", imported.span);
    }
    if (!normalized.endsWith(".uv")) throw new SpecificationError("Specification paths must use the .uv extension", imported.span);
    const source = await resolver.byPath(id, imported.path);
    if (!source) throw new SourceUnavailableError(`No source for ${JSON.stringify(imported.path)}`, imported.span);
    return snapshot(source, imported.span);
  });
}

async function loadGraph<T extends string | SourceSnapshot>(roots: readonly T[], rootSource: (root: T) => Promise<SourceInput>,
  importSource: (id: string, imported: Import) => Promise<SourceInput>, tracing = false,
  implicitSource?: (module: string, span: Span) => Promise<SourceInput | undefined>): Promise<Specification> {
  const start = (root: T | undefined) => atStart(typeof root === "string" ? root : root?.id ?? ".");
  if (!roots.length) throw new SpecificationError("Expected at least one specification entry", start(undefined));
  const files = new Map<string, LoadedDocument & { imports: LoadedDocument["imports"][number][] }>();
  const rejected = new Map<string, unknown>();
  async function visit(source: SourceInput, span: Span): Promise<string> {
    const path = source.id;
    if (rejected.has(path)) throw rejected.get(path);
    const existing = files.get(path);
    if (existing && typeof source.text !== "string") return path;
    try {
      const text = typeof source.text === "string" ? source.text : await source.text();
      const hash = createHash("sha256");
      // In-memory sources can contain lone UTF-16 surrogates. Preserve them
      // without changing byte digests for well-formed UTF-8 source text.
      if (/[\uD800-\uDFFF]/u.test(text)) hash.update(Buffer.from([0xff])).update(text, "utf16le");
      else hash.update(text, "utf8");
      const sourceDigest = hash.digest("hex");
      if (("digest" in source && source.digest !== undefined && source.digest !== sourceDigest) || (existing && existing.sourceDigest !== sourceDigest)) {
        throw new SpecificationError(`Conflicting content for source ${JSON.stringify(path)}`, span);
      }
      if (existing) return path;
      const document = parseSpecification(text, path);
      if ("singleModule" in source && source.singleModule && document.ast.modules.length !== 1) {
        throw new SpecificationError("A package source must declare exactly one module", atStart(path));
      }
      const imports: LoadedDocument["imports"][number][] = [];
      files.set(path, { ...document, imports, sourceDigest, sourceText: text });
      let failure: LoadFailure | undefined;
      for (const imported of document.imports) {
        try {
          const file = await visit(await importSource(path, imported), imported.span);
          if ("module" in imported && !files.get(file)!.declarations.some(({ ownerId, name }) => ownerId === null && name === imported.module)) {
            throw new SpecificationError(`Mapped source ${JSON.stringify(file)} does not declare module ${JSON.stringify(imported.module)}`, imported.span);
          }
          imports.push({ ...imported, file });
        } catch (error) {
          if (!tracing) throw error;
          failure = preferSyntaxFailure(failure, error);
        }
      }
      if (failure) throw failure.error;
      return path;
    } catch (error) {
      rejected.set(path, error);
      throw error;
    }
  }
  const entries = new Set<string>();
  let failure: LoadFailure | undefined;
  for (const root of roots) {
    try { entries.add(await visit(await rootSource(root), start(root))); }
    catch (error) {
      if (!tracing) throw error;
      failure = preferSyntaxFailure(failure, error);
    }
  }
  if (failure) throw failure.error;
  if (implicitSource) {
    for (const document of files.values()) {
      for (const { module, span } of requiredModules(document)) {
        if (!standardModules.has(module) || hasModuleInClosure(document.path, module, files)) continue;
        const source = await implicitSource(module, span);
        if (!source) continue;
        const file = await visit(source, span);
        if (!files.get(file)!.ast.modules.some(({ name }) => name.name === module)) {
          throw new SpecificationError(`Standard source does not declare module ${module}`, span);
        }
        document.imports.push({ module, span, file });
      }
    }
  }
  return resolveDocuments([...entries], [...files.values()]);
}

function* requiredModules(document: Document) {
  for (const module of document.ast.modules) for (const clause of module.clauses) {
    if (clause.kind !== "requires") continue;
    for (const selector of clause.selectors) yield { module: selector.module.name, span: selector.span };
  }
}

function hasModuleInClosure(id: string, name: string, files: ReadonlyMap<string, LoadedDocument>): boolean {
  const pending = [id];
  const visited = new Set<string>();
  while (pending.length) {
    const path = pending.pop()!;
    if (visited.has(path)) continue;
    visited.add(path);
    const file = files.get(path)!;
    if (file.ast.modules.some((module) => module.name.name === name)) return true;
    for (const imported of file.imports) pending.push(imported.file);
  }
  return false;
}
