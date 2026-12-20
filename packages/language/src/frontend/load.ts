import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep, win32 } from "node:path";
import { atStart, SpecificationError, SpecificationSyntaxError, type LoadedDocument, type Span, type Specification } from "../core/model.ts";
import { parseLegacySpecification } from "./parse-legacy.ts";
import { parseSpecification } from "./parse.ts";
import { resolveDocuments } from "./resolve.ts";

const loadedSnapshots = new WeakMap<Specification, Specification>();

// Keep the bytes' linked interpretation separate from the public object used
// by integrations. The latter is readonly in TypeScript, not in JavaScript.
export function loadedSourceSnapshot(spec: Specification): Specification | undefined {
  return loadedSnapshots.get(spec);
}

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

// The linked model is a graph of plain records and arrays. Copy by identity
// so shared syntax stays shared, without recursing through grammar wrappers.
function snapshotSpecification(spec: Specification): Specification {
  const copies = new WeakMap<object, object>();
  const pending: [object, object][] = [];
  function copy(source: object): object {
    const existing = copies.get(source);
    if (existing) return existing;
    const target = Array.isArray(source) ? new Array(source.length) : {};
    copies.set(source, target);
    pending.push([source, target]);
    return target;
  }
  const root = copy(spec);
  while (pending.length) {
    const [source, target] = pending.pop()!;
    for (const [name, value] of Object.entries(source)) {
      Object.defineProperty(target, name, { enumerable: true,
        value: value !== null && typeof value === "object" ? copy(value) : value });
    }
    Object.freeze(target);
  }
  return root as Specification;
}

type LoadFailure = { error: unknown };

// A traced load still fails, but a parse error must not be masked by a missing import.
function preferSyntaxFailure(first: LoadFailure | undefined, error: unknown): LoadFailure {
  if (!first || (error instanceof SpecificationSyntaxError && !(first.error instanceof SpecificationSyntaxError))) return { error };
  return first;
}

export function loadSpecification(options: LoadOptions): Promise<Specification> {
  return load(options, "v7");
}

/** Load a v8 candidate graph and link its visible declarations. Does not elaborate descriptors. */
export function loadV8Specification(options: LoadOptions): Promise<Specification & { revision: "v8" }>;
export function loadV8Specification(options: LoadOptions): Promise<Specification> {
  return load(options, "v8");
}

async function load({ projectRoot, specification, moduleSources, alternate, onFile }: LoadOptions, revision: "v7" | "v8"): Promise<Specification> {
  const extension = revision === "v8" ? ".uv8" : ".uv";
  const parse = revision === "v8" ? parseSpecification : parseLegacySpecification;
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

  function withinRoot(absolute: string, span: Span): string {
    const path = relative(root, absolute);
    if (path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path)) {
      throw new SpecificationError("Specification path escapes project root", span);
    }
    return path.split(sep).join("/");
  }

  async function canonical(requested: string, span: Span): Promise<{ absolute: string; path: string }> {
    const requestedPath = withinRoot(requested, span);
    if (!requestedPath.endsWith(extension)) throw new SpecificationError(`Specification paths must use the ${extension} extension`, span);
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
      const document = parse(source, path);
      const imports: LoadedDocument["imports"][number][] = [];
      // Register before descending so cyclic file discovery is harmless.
      const sourceDigest = createHash("sha256").update(source, "utf8").digest("hex");
      files.set(path, { ...document, imports, sourceDigest });
      let failure: LoadFailure | undefined;
      for (const imported of document.imports) {
        try {
          const mapped = "module" in imported;
          const sourcePath = mapped ? moduleSources?.get(imported.module) : imported.path;
          if (mapped && sourcePath === undefined) {
            throw new SpecificationError(`Unknown wildcard import module ${JSON.stringify(imported.module)}; add an explicit module-source mapping`, imported.span);
          }
          if (!sourcePath || isAbsolute(sourcePath) || win32.isAbsolute(sourcePath) || /^[a-z][a-z\d+.-]*:/i.test(sourcePath)) {
            throw new SpecificationError("Import must be a relative file path", imported.span);
          }
          const file = await visit(resolve(mapped ? root : dirname(absolute), sourcePath), imported.span);
          if (mapped && !files.get(file)!.declarations.some(({ ownerId, name }) => ownerId === null && name === imported.module)) {
            throw new SpecificationError(`Mapped source ${JSON.stringify(file)} does not declare module ${JSON.stringify(imported.module)}`, imported.span);
          }
          imports.push({ ...imported, file });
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
  const spec = resolveDocuments([...entries], [...files.values()], revision);
  loadedSnapshots.set(spec, snapshotSpecification(spec));
  return spec;
}
