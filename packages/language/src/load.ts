import { readFile, realpath } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep, win32 } from "node:path";
import { atStart, SpecificationError, SpecificationSyntaxError, type LoadedDocument, type Span, type Specification } from "./model.ts";
import { parseSpecification } from "./parse.ts";
import { resolveDocuments } from "./resolve.ts";

export type LoadOptions = Readonly<{
  projectRoot: string;
  /** Multiple entries share an identity index, but each retains its own import closure. */
  specification: string | readonly string[];
  /** Explicit wildcard import mappings from decoded module names to project-relative paths. */
  moduleSources?: ReadonlyMap<string, string>;
  alternate?: { replaces: string; file: string };
  /** Trace attempted inputs, including the remaining imports of a readable file after one import fails. */
  onFile?: (path: string) => void | Promise<void>;
}>;

type LoadFailure = { error: unknown };

// A traced load still fails, but a parse error must not be masked by a missing import.
function preferSyntaxFailure(first: LoadFailure | undefined, error: unknown): LoadFailure {
  if (!first || (error instanceof SpecificationSyntaxError && !(first.error instanceof SpecificationSyntaxError))) return { error };
  return first;
}

export async function loadSpecification({ projectRoot, specification, moduleSources, alternate, onFile }: LoadOptions): Promise<Specification> {
  const roots = typeof specification === "string" ? [specification] : specification;
  const entrySpan = atStart(roots[0] ?? ".");
  if (!roots.length) throw new SpecificationError("Expected at least one specification entry", entrySpan);
  let root: string;
  try {
    root = await realpath(projectRoot);
  } catch (error) {
    throw new SpecificationError(`Cannot locate project root ${JSON.stringify(projectRoot)}`, entrySpan, { cause: error });
  }
  const files = new Map<string, LoadedDocument>();
  const rejected = new Map<string, unknown>();
  const deferredImports: { module: string; span: Span; link: (file: string) => void }[] = [];

  function withinRoot(absolute: string, span: Span): string {
    const path = relative(root, absolute);
    if (path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path)) {
      throw new SpecificationError("Specification path escapes project root", span);
    }
    return path.split(sep).join("/");
  }

  async function canonical(requested: string, span: Span): Promise<{ absolute: string; path: string }> {
    const requestedPath = withinRoot(requested, span);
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

  async function visit(requested: string, span: Span): Promise<string> {
    const requestedPath = withinRoot(requested, span);
    await onFile?.(requestedPath);
    const { absolute, path } = await canonical(requested, span);
    if (path !== requestedPath) await onFile?.(path);
    if (rejected.has(path)) throw rejected.get(path);
    if (files.has(path)) return path;
    try {
      let source: string;
      try {
        source = await readFile(replacement?.replaces === path ? replacement.file : absolute, "utf8");
      } catch (error) {
        throw new SpecificationError(`Cannot read specification ${JSON.stringify(path)}`, span, { cause: error });
      }
      const document = parseSpecification(source, path);
      const imports: LoadedDocument["imports"][number][] = [];
      // Register before descending so cyclic file discovery is harmless.
      files.set(path, { ...document, imports });
      let failure: LoadFailure | undefined;
      for (const [index, imported] of document.imports.entries()) {
        try {
          const mapped = "module" in imported;
          const sourcePath = mapped ? moduleSources?.get(imported.module) : imported.path;
          if (mapped && sourcePath === undefined) {
            deferredImports.push({ ...imported, link: (file) => { imports[index] = { ...imported, file }; } });
            continue;
          }
          if (!sourcePath || isAbsolute(sourcePath) || win32.isAbsolute(sourcePath) || /^[a-z][a-z\d+.-]*:/i.test(sourcePath)) {
            throw new SpecificationError("Import must be a relative file path", imported.span);
          }
          const file = await visit(resolve(mapped ? root : dirname(absolute), sourcePath), imported.span);
          if (mapped && !files.get(file)!.declarations.some(({ ownerId, name }) => ownerId === null && name === imported.module)) {
            throw new SpecificationError(`Mapped source ${JSON.stringify(file)} does not declare module ${JSON.stringify(imported.module)}`, imported.span);
          }
          imports[index] = { ...imported, file };
        } catch (error) {
          if (!onFile) throw error;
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
  for (const entry of roots) {
    try {
      entries.add(await visit(resolve(root, entry), atStart(entry)));
    } catch (error) {
      if (!onFile) throw error;
      failure = preferSyntaxFailure(failure, error);
    }
  }
  if (failure) throw failure.error;
  if (replacement && !files.has(replacement.replaces)) {
    throw new SpecificationError("Alternate must replace a file in the specification graph", entrySpan);
  }
  if (deferredImports.length) {
    // Resolve only against sources discovered by explicit roots and imports,
    // independent of source order. Never scan the filesystem for module names.
    const sources = new Map<string, string | null>();
    for (const { path, declarations } of files.values()) {
      for (const { ownerId, name } of declarations) {
        if (ownerId === null) sources.set(name, sources.has(name) ? null : path);
      }
    }
    for (const { module, span, link } of deferredImports) {
      const file = sources.get(module);
      if (file === undefined) throw new SpecificationError(`Unknown wildcard import module ${JSON.stringify(module)}`, span);
      if (file === null) throw new SpecificationError(`Ambiguous wildcard import module ${JSON.stringify(module)}`, span);
      link(file);
    }
  }
  return resolveDocuments([...entries], [...files.values()]);
}
