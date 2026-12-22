import { constants } from "node:fs";
import { copyFile, lstat, mkdir, mkdtemp, readFile, realpath, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, posix, relative, sep } from "node:path";
import { CollectionPoint, RecordPoint, listPoint, pointsEqual, recordPoint, setPoint, type Point } from "@archeonis/unvibe-language";
import { bounded, fixtureParts, invoke, populate, snapshot, type CliFixtureEntry, type CliStep, type CliTreeEntry } from "./cli-workspace.ts";
import { OracleError } from "./specification/point-oracle.ts";
import type { PointObserver } from "./observation.ts";
import type { VerifierRequest } from "./refinement/verifier-kernel.ts";

/**
 * A data-only protocol for observing a real command-line program. A binding states the fixture, the commands, and which values to read
 * back; it contains no functions. The expected values and the judgment come from the claim in the specification. The protocol is finite:
 * it has no loops, expressions or user code, only the substitutions and selectors listed here.
 */
export type JsonValue = string | number | boolean | null | readonly JsonValue[] | { readonly [key: string]: JsonValue };
export type Scalar = string | number | boolean | null;
/** A value taken from the case's arguments: `arg` is the n-th argument, `field` a named field of a record argument. */
export type Ref = Readonly<{ arg: number } | { field: readonly [number, string] }>;
/** `spread` expands a list argument into one command-line argument per item. */
export type ArgTemplate = string | Ref | Readonly<{ workspace: string }> | Readonly<{ spread: Ref }> |
  Readonly<{ flag: string | readonly string[]; when: Ref; equals: Scalar }>;
export type FixtureItem = Readonly<{ dir: string } | { file: string; text: string } | { json: string; value: JsonValue } |
  { copy: string; project: string }>;
export type SessionStep = Readonly<{ args: readonly ArgTemplate[]; cwd?: string }>;
export type JsonSelector = Readonly<{ file: string; path: readonly (string | number)[]; from?: "workspace" | "project";
  as?: "value" | "keys" | "strings"; absent?: Scalar }>;
export type Selector = Readonly<{ exit: number } | { stdout: number; as?: "string" | "int"; capture?: string } | { tree: { under?: string } } |
  { unchanged: { under?: string } } | { file: string; as: "exists" | "text" } | { json: JsonSelector } |
  { each: { list: JsonSelector; file: string; path: readonly (string | number)[]; absent?: Scalar } }>;
export type SessionResult = Selector | Readonly<{ record: Readonly<Record<string, Selector>> }>;
export type CliSessionOptions = Readonly<{
  id: string;
  version: string;
  runtime: "node" | "direct";
  inputs?: readonly string[];
  fixture?: readonly FixtureItem[];
  steps: readonly SessionStep[];
  result: SessionResult;
  timeoutMs?: number;
  maxOutputBytes?: number;
  maxTreeEntries?: number;
  maxTreeBytes?: number;
}>;

const maxSteps = 32;
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function only(value: unknown, what: string, required: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  if (!isObject(value)) throw new TypeError(`${what} must be an object`);
  const keys = Object.keys(value);
  if (keys.some((key) => ![...required, ...optional].includes(key)) || required.some((key) => !keys.includes(key))) {
    throw new TypeError(`${what} must have exactly the keys ${required.join(", ")}${optional.length ? ` and optionally ${optional.join(", ")}` : ""}`);
  }
  return value;
}
const text = (value: unknown, what: string): string => {
  if (typeof value !== "string" || !value) throw new TypeError(`${what} must be a nonempty string`);
  return value;
};
const integer = (value: unknown, what: string): number => {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw new TypeError(`${what} must be a nonnegative integer`);
  return value as number;
};
const scalar = (value: unknown, what: string): Scalar => {
  if (value === null || typeof value === "string" || typeof value === "boolean" || (typeof value === "number" && Number.isSafeInteger(value))) return value;
  throw new TypeError(`${what} must be a string, a safe integer, a boolean or null`);
};
function checkPath(path: unknown, what: string): void {
  if (typeof path !== "string") throw new TypeError(`${what} must be a relative path`);
  fixtureParts(path);
}
function checkRef(value: unknown, what: string): void {
  if (isObject(value) && "arg" in value) integer(only(value, what, ["arg"]).arg, `${what}.arg`);
  else {
    const field = only(value, what, ["field"]).field;
    if (!Array.isArray(field) || field.length !== 2) throw new TypeError(`${what}.field must be [argument index, field name]`);
    integer(field[0], `${what}.field[0]`);
    text(field[1], `${what}.field[1]`);
  }
}
function checkJsonPath(path: unknown, what: string): void {
  if (!Array.isArray(path) || path.length > 16 || path.some((part) => typeof part !== "string" && !Number.isSafeInteger(part))) throw new TypeError(`${what} must be a short path of names and indexes`);
}
function checkJsonSelector(value: unknown, what: string): void {
  const selector = only(value, what, ["file", "path"], ["from", "as", "absent"]);
  checkPath(selector.file, `${what}.file`);
  checkJsonPath(selector.path, `${what}.path`);
  if (selector.from !== undefined && selector.from !== "workspace" && selector.from !== "project") throw new TypeError(`${what}.from must be workspace or project`);
  if (selector.as !== undefined && !["value", "keys", "strings"].includes(selector.as as string)) throw new TypeError(`${what}.as is not supported`);
  if (selector.absent !== undefined) scalar(selector.absent, `${what}.absent`);
}
function checkSelector(value: unknown, what: string, stepCount: number): void {
  if (!isObject(value)) throw new TypeError(`${what} must be an object`);
  const keys = Object.keys(value);
  const kind = ["stdout", "file"].find((name) => keys.includes(name)) ?? keys[0];
  if (kind !== "stdout" && kind !== "file" && keys.length !== 1) throw new TypeError(`${what} must select one kind of value`);
  const step = (index: unknown, name: string) => { if (integer(index, name) >= stepCount) throw new TypeError(`${name} names a step that does not exist`); };
  switch (kind) {
    case "exit": step(value.exit, `${what}.exit`); return;
    case "stdout": {
      const selector = only(value, what, ["stdout"], ["as", "capture"]);
      step(selector.stdout, `${what}.stdout`);
      if (selector.as !== undefined && selector.as !== "string" && selector.as !== "int") throw new TypeError(`${what}.as must be string or int`);
      if (selector.capture !== undefined) {
        if (typeof selector.capture !== "string" || selector.capture.length > 200 || selector.as !== undefined) throw new TypeError(`${what}.capture must be a short pattern and cannot combine with as`);
        new RegExp(selector.capture, "gu");
      }
      return;
    }
    case "tree": case "unchanged": {
      const options = only(value[kind], `${what}.${kind}`, [], ["under"]);
      if (options.under !== undefined) checkPath(options.under, `${what}.${kind}.under`);
      return;
    }
    case "file": {
      const selector = only(value, what, ["file", "as"]);
      checkPath(selector.file, `${what}.file`);
      if (selector.as !== "exists" && selector.as !== "text") throw new TypeError(`${what}.as must be exists or text`);
      return;
    }
    case "json": checkJsonSelector(value.json, `${what}.json`); return;
    case "each": {
      const each = only(value.each, `${what}.each`, ["list", "file", "path"], ["absent"]);
      checkJsonSelector(each.list, `${what}.each.list`);
      if ((each.list as { from?: unknown }).from === "project") throw new TypeError(`${what}.each.list must read the workspace`);
      checkPath(each.file, `${what}.each.file`);
      checkJsonPath(each.path, `${what}.each.path`);
      if (each.absent !== undefined) scalar(each.absent, `${what}.each.absent`);
      return;
    }
    default: throw new TypeError(`${what} is not a supported selector`);
  }
}
function validate(options: CliSessionOptions): void {
  only(options, "A CLI session", ["id", "version", "runtime", "steps", "result"], ["inputs", "fixture", "timeoutMs", "maxOutputBytes", "maxTreeEntries", "maxTreeBytes"]);
  text(options.id, "id"); text(options.version, "version");
  if (options.runtime !== "node" && options.runtime !== "direct") throw new TypeError("runtime must be node or direct");
  if (!Array.isArray(options.steps) || !options.steps.length || options.steps.length > maxSteps) throw new TypeError(`A session has 1 to ${maxSteps} steps`);
  for (const [index, step] of options.steps.entries()) {
    const item = only(step, `steps[${index}]`, ["args"], ["cwd"]);
    if (!Array.isArray(item.args) || item.args.length > 64) throw new TypeError(`steps[${index}].args must be a short list`);
    if (item.cwd !== undefined) checkPath(item.cwd, `steps[${index}].cwd`);
    for (const [position, arg] of (item.args as readonly unknown[]).entries()) {
      const what = `steps[${index}].args[${position}]`;
      if (typeof arg === "string") continue;
      if (isObject(arg) && "workspace" in arg) checkPath(only(arg, what, ["workspace"]).workspace, what);
      else if (isObject(arg) && "spread" in arg) checkRef(only(arg, what, ["spread"]).spread, `${what}.spread`);
      else if (isObject(arg) && "flag" in arg) {
        const flag = only(arg, what, ["flag", "when", "equals"]);
        if (typeof flag.flag !== "string" && !(Array.isArray(flag.flag) && flag.flag.every((part) => typeof part === "string"))) throw new TypeError(`${what}.flag must be text`);
        checkRef(flag.when, `${what}.when`);
        scalar(flag.equals, `${what}.equals`);
      } else checkRef(arg, what);
    }
  }
  for (const [index, item] of (options.fixture ?? []).entries()) {
    const what = `fixture[${index}]`;
    if (!isObject(item)) throw new TypeError(`${what} must be an object`);
    if ("dir" in item) checkPath(only(item, what, ["dir"]).dir, what);
    else if ("file" in item) { checkPath(only(item, what, ["file", "text"]).file, what); if (typeof item.text !== "string") throw new TypeError(`${what}.text must be text`); }
    else if ("json" in item) { checkPath(only(item, what, ["json", "value"]).json, what); JSON.stringify(item.value); }
    else { checkPath(only(item, what, ["copy", "project"]).copy, what); checkPath(item.project, `${what}.project`); }
  }
  const result = options.result as unknown;
  if (isObject(result) && "record" in result) {
    const record = only(result, "result", ["record"]).record;
    if (!isObject(record) || !Object.keys(record).length) throw new TypeError("A record result needs at least one field");
    for (const [name, selector] of Object.entries(record)) checkSelector(selector, `result.record.${name}`, options.steps.length);
  } else checkSelector(result, "result", options.steps.length);
  bounded("CLI timeout", options.timeoutMs ?? 15_000, 300_000);
  bounded("CLI output limit", options.maxOutputBytes ?? 1024 * 1024, 16 * 1024 * 1024);
  bounded("CLI tree entry limit", options.maxTreeEntries ?? 4096, 100_000);
  bounded("CLI tree byte limit", options.maxTreeBytes ?? 4 * 1024 * 1024, 64 * 1024 * 1024);
}

function collectSelectors(result: SessionResult): readonly Selector[] {
  return "record" in result ? Object.values(result.record) : [result as Selector];
}

function refPoint(ref: Ref, args: readonly Point[]): Point {
  if ("arg" in ref) {
    const point = args[ref.arg];
    if (point === undefined) throw new OracleError(`The case has no argument ${ref.arg}`);
    return point;
  }
  const [index, name] = ref.field;
  const record = args[index];
  if (!(record instanceof RecordPoint) || !Object.hasOwn(record.fields, name)) throw new OracleError(`Argument ${index} has no field ${name}`);
  return record.fields[name];
}
function argumentText(point: Point): string {
  if (typeof point === "string") return point;
  if (typeof point === "bigint" || typeof point === "boolean") return String(point);
  throw new OracleError("Only strings, integers and booleans can be command-line arguments");
}
const scalarPoint = (value: Scalar): Point => typeof value === "number" ? BigInt(value) : value;

function resolveArgs(templates: readonly ArgTemplate[], args: readonly Point[], workspace: string): string[] {
  return templates.flatMap((template): string[] => {
    if (typeof template === "string") return [template];
    if ("workspace" in template) return [join(workspace, ...fixtureParts(template.workspace))];
    if ("spread" in template) {
      const list = refPoint(template.spread, args);
      if (!(list instanceof CollectionPoint) || list.sort !== "List" || list.items.length > 64) throw new OracleError("A spread argument must be a short list");
      return list.items.map(argumentText);
    }
    if ("flag" in template) return pointsEqual(refPoint(template.when, args), scalarPoint(template.equals)) ? [...(typeof template.flag === "string" ? [template.flag] : template.flag)] : [];
    return [argumentText(refPoint(template, args))];
  });
}

type Context = Readonly<{ steps: readonly CliStep[]; before: readonly CliTreeEntry[] | undefined; after: readonly CliTreeEntry[] | undefined;
  workspace: string; project: string }>;

function jsonAt(value: unknown, path: readonly (string | number)[]): unknown {
  return path.reduce<unknown>((current, part) => current !== null && typeof current === "object" && Object.hasOwn(current, part) ? (current as Record<string | number, unknown>)[part] : undefined, value);
}
function jsonPoint(value: unknown, as: "value" | "keys" | "strings", what: string): Point {
  if (as === "keys") {
    if (!isObject(value)) throw new OracleError(`${what} is not an object`);
    return setPoint(Object.keys(value));
  }
  if (as === "strings") {
    if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) throw new OracleError(`${what} is not a list of strings`);
    return listPoint(value as string[]);
  }
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isSafeInteger(value)) return BigInt(value);
  throw new OracleError(`${what} is not a string, an integer, a boolean or null`);
}
const missing = (error: unknown) => ["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "");
const within = (root: string, target: string) => { const local = relative(root, target); return !!local && local !== ".." && !local.startsWith(`..${sep}`) && !isAbsolute(local); };
/** Resolve a path below `root` through symbolic links. A missing path is `undefined`; one that resolves outside `root` is an observation error. */
async function resolveInside(root: string, path: string, what: string): Promise<string | undefined> {
  const parts = fixtureParts(path);
  let target: string;
  try { target = await realpath(join(root, ...parts)); }
  catch (error) { if (missing(error)) return undefined; throw new OracleError(`${what} cannot be resolved`, { cause: error }); }
  if (!within(root, target)) throw new OracleError(`${what} resolves outside its root: ${path}`);
  return target;
}
async function insideProject(project: string, path: string): Promise<string> {
  const target = await resolveInside(project, path, "Project path");
  if (target === undefined) throw new OracleError(`Project path does not exist: ${path}`);
  return target;
}
async function readJson(context: Context, selector: JsonSelector, file = selector.file): Promise<{ value: unknown } | undefined> {
  const root = selector.from === "project" ? context.project : context.workspace;
  const path = await resolveInside(root, file, file);
  if (path === undefined) return undefined;
  try { return { value: JSON.parse(await readFile(path, "utf8")) }; }
  catch (error) {
    if (missing(error)) return undefined;
    throw new OracleError(`${file} is not readable JSON`, { cause: error });
  }
}
const underPath = (under: string | undefined) => under === undefined ? "." : fixtureParts(under).join("/");
const entryText = (path: string, kind: CliTreeEntry["kind"]) => kind === "directory" || kind === "file" ? path : `${path} (${kind})`;

async function evaluate(selector: Selector, context: Context): Promise<Point> {
  if ("exit" in selector) return BigInt(context.steps[selector.exit].status);
  if ("stdout" in selector) {
    const { stdout } = context.steps[selector.stdout];
    if (selector.capture !== undefined) return setPoint([...stdout.matchAll(new RegExp(selector.capture, "gu"))].flatMap((match) => match[1] === undefined ? [] : [match[1]]));
    if (selector.as === "int") {
      if (!/^\s*-?\d+\s*$/u.test(stdout)) throw new OracleError("Standard output is not an integer");
      return BigInt(stdout.trim());
    }
    return stdout.trim();
  }
  if ("tree" in selector) {
    const under = underPath(selector.tree.under);
    return setPoint((context.after ?? []).flatMap((entry) => {
      const local = under === "." ? entry.path : posix.relative(under, entry.path);
      return local === "" ? [] : [entryText(local, entry.kind)];
    }));
  }
  if ("unchanged" in selector) {
    const under = underPath(selector.unchanged.under);
    const within = (entries: readonly CliTreeEntry[] | undefined) => JSON.stringify((entries ?? []).filter(({ path }) => under === "." || path === under || path.startsWith(`${under}/`)));
    return within(context.before) === within(context.after);
  }
  if ("file" in selector) {
    if (selector.as === "exists") return lstat(join(context.workspace, ...fixtureParts(selector.file))).then(() => true, (error) => { if (missing(error)) return false; throw error; });
    const path = await resolveInside(context.workspace, selector.file, selector.file);
    if (path === undefined) throw new OracleError(`${selector.file} does not exist`);
    try { return await readFile(path, "utf8"); }
    catch (error) { throw new OracleError(`${selector.file} could not be read`, { cause: error }); }
  }
  if ("json" in selector) {
    const found = await readJson(context, selector.json);
    const value = found === undefined ? undefined : jsonAt(found.value, selector.json.path);
    if (value === undefined) {
      if (selector.json.absent === undefined) throw new OracleError(`${selector.json.file} has no value at the selected path`);
      return scalarPoint(selector.json.absent);
    }
    return jsonPoint(value, selector.json.as ?? "value", selector.json.file);
  }
  const { list, file, path, absent } = selector.each;
  const found = await readJson(context, list);
  const entries = found === undefined ? undefined : jsonAt(found.value, list.path);
  if (!Array.isArray(entries) || entries.some((item) => typeof item !== "string")) throw new OracleError(`${list.file} has no list of directories at the selected path`);
  return listPoint(await Promise.all((entries as string[]).map(async (directory) => {
    const entry = await readJson(context, { file: `${directory}/${file}`, path, from: list.from }, `${directory}/${file}`);
    const value = entry === undefined ? undefined : jsonAt(entry.value, path);
    if (value === undefined) {
      if (absent === undefined) throw new OracleError(`${directory}/${file} has no value at the selected path`);
      return scalarPoint(absent);
    }
    return jsonPoint(value, "value", `${directory}/${file}`);
  })));
}

async function materialize(workspace: string, project: string, fixture: readonly FixtureItem[], limits: { entries: number; bytes: number }): Promise<void> {
  const files: CliFixtureEntry[] = [];
  const copies: Extract<FixtureItem, { copy: string }>[] = [];
  for (const item of fixture) {
    if ("dir" in item) files.push({ path: item.dir, kind: "directory" });
    else if ("file" in item) files.push({ path: item.file, kind: "file", text: item.text });
    else if ("json" in item) files.push({ path: item.json, kind: "file", text: `${JSON.stringify(item.value, null, 2)}\n` });
    else copies.push(item);
  }
  await populate(workspace, files, limits.entries, limits.bytes);
  const entries = new Set<string>();
  const countEntries = (path: string, directory: boolean) => {
    const parts = fixtureParts(path);
    for (let index = 1; index <= (directory ? parts.length : parts.length - 1); index += 1) entries.add(parts.slice(0, index).join("/"));
    if (!directory) entries.add(path);
    if (entries.size > limits.entries) throw new RangeError("CLI fixture exceeds its entry limit");
  };
  for (const entry of files) countEntries(entry.path, entry.kind === "directory");
  let bytes = files.reduce((sum, entry) => sum + (entry.kind === "file" ? Buffer.byteLength(entry.text) : 0), 0);
  for (const item of copies) {
    const from = await insideProject(project, item.project);
    const info = await stat(from);
    if (!info.isFile()) throw new Error(`Copied project path is not a regular file: ${item.project}`);
    countEntries(item.copy, false);
    bytes += info.size;
    if (bytes > limits.bytes) throw new RangeError("CLI fixture exceeds its byte limit");
    const target = join(workspace, ...fixtureParts(item.copy));
    await mkdir(dirname(target), { recursive: true });
    await copyFile(from, target, constants.COPYFILE_EXCL);
  }
}

/**
 * Observe a tracked command-line program, described only by data. Each case gets a fresh temporary workspace holding the fixture; the steps
 * run in it in order; the selectors read values back before the workspace is removed. Argument templates take values from the case's
 * arguments. A start failure, signal, timeout or exceeded limit is a fault. A selector that cannot be read is an unavailable observation.
 * A temporary directory is not a sandbox: the program runs with the current environment and access, so use it only for trusted subjects.
 */
export function cliSession(options: CliSessionOptions): PointObserver {
  validate(options);
  const { id, version, runtime, fixture = [], steps, result, inputs, timeoutMs = 15_000, maxOutputBytes = 1024 * 1024, maxTreeEntries = 4096, maxTreeBytes = 4 * 1024 * 1024 } = options;
  const selectors = collectSelectors(result);
  const needsBytes = selectors.some((selector) => "unchanged" in selector);
  const needsTree = needsBytes || selectors.some((selector) => "tree" in selector);
  const projectPaths = [...fixture.flatMap((item) => "copy" in item ? [item.project] : []),
    ...selectors.flatMap((selector) => "json" in selector && selector.json.from === "project" ? [selector.json.file] : [])];
  const trackedInputs = [...new Set([...(inputs ?? []), ...projectPaths])];
  const protocol = JSON.parse(JSON.stringify({ fixture, steps, result, limits: { timeoutMs, maxOutputBytes, maxTreeEntries, maxTreeBytes } }));
  return {
    id: `unvibe-cli-session/${id}`, version: `1:${runtime === "node" ? process.version : process.platform}:${version}`, target: "source", inputs: trackedInputs.length ? trackedInputs : undefined,
    settings: { runtime, protocol },
    async observe(request: VerifierRequest, args) {
      if (request.subject?.kind !== "source" || request.subject.files.length !== 1) throw new Error("A CLI session needs exactly one tracked source file");
      const project = await realpath(request.projectRoot);
      const selected = await realpath(join(project, request.subject.files[0]));
      const local = relative(project, selected);
      if (!local || local === ".." || local.startsWith(`..${sep}`) || isAbsolute(local) || !(await lstat(selected)).isFile()) throw new Error("Selected CLI is not a regular file in the project");
      const workspace = await realpath(await mkdtemp(join(tmpdir(), "uv-cli-session-")));
      try {
        await materialize(workspace, project, fixture, { entries: maxTreeEntries, bytes: maxTreeBytes });
        const read = () => snapshot(workspace, needsBytes, maxTreeEntries, maxTreeBytes);
        const before = needsTree ? await read() : undefined;
        const done: CliStep[] = [];
        const deadline = Date.now() + timeoutMs;
        for (const step of steps) {
          const resolved = resolveArgs(step.args, args, workspace);
          const cwd = step.cwd === undefined ? workspace : await resolveInside(workspace, step.cwd, "Step directory");
          if (cwd === undefined) throw new Error(`Step directory does not exist: ${step.cwd}`);
          const remaining = deadline - Date.now();
          if (remaining < 1) throw new Error("CLI session exceeded its time limit");
          done.push(await invoke(runtime === "node" ? process.execPath : selected, runtime === "node" ? [selected, ...resolved] : resolved, cwd, remaining, maxOutputBytes));
        }
        const after = needsTree ? await read() : undefined;
        const context: Context = { steps: done, before, after, workspace, project };
        if ("record" in result) {
          return recordPoint(Object.fromEntries(await Promise.all(Object.entries(result.record).map(async ([name, selector]) => [name, await evaluate(selector, context)] as const))));
        }
        return await evaluate(result as Selector, context);
      } finally { await rm(workspace, { recursive: true, force: true }); }
    },
  };
}
