import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, readlinkSync, realpathSync, statSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { CollectionPoint, RecordPoint, listPoint, pointsEqual, recordPoint, setPoint, type Point } from "@archeonis/unvibe-language";
import { argumentText, checkRef, only, refPoint, scalar, scalarPoint, text, type Ref, type Scalar } from "./case-template.ts";
import { canonicalFile, launcherOf, oxlintVerifier, supportedVersion } from "./bindings/oxlint.ts";
import type { PointObserver } from "./observation.ts";
import type { Verifier, VerifierRequest, VerifierResult } from "./refinement/verifier-kernel.ts";
import { namedPoint, pointToJson, type JsonData } from "./specification/named-point.ts";
import { OracleError } from "./specification/point-oracle.ts";

/**
 * A value in a rule option. Plain JSON is taken literally. `{ $point: "Module.name" }` takes the value of a parameterless `point`
 * declaration of the specification, so a policy value is edited in the `.uv` file and nowhere else. `{ $case: "field" }` takes a field
 * of the case record under test.
 */
export type OptionTemplate = JsonData | Readonly<{ $point: string }> | Readonly<{ $case: string }> |
  readonly OptionTemplate[] | { readonly [key: string]: OptionTemplate };
/** The one data mapping from stable requirement IDs, which the specification names, to the tool's rule and its options. */
export type LintRequirements = Readonly<Record<string, Readonly<{ rule: string; options?: OptionTemplate }>>>;
export type LintToolOptions = Readonly<{
  /** Stable identity of this adapter instance in verification state. */
  id: string;
  /** Absolute path of the project's Oxlint executable. */
  executable: string;
  /** Project-relative entry files of JS plugins that the rules need. The plugin sources are the implementation under test or its policy. */
  plugins?: readonly string[];
  requirements: LintRequirements;
  /** Further tracked inputs. The directory of each plugin entry is tracked by default; list sources outside it that a plugin imports. */
  inputs?: readonly string[];
  /** Time limit of each Oxlint invocation in milliseconds. Default 30000. */
  timeoutMs?: number;
  /** Bump when the adapter's mapping or the project's use of it changes in a way its text does not show. */
  version?: string;
}>;

const pluginExtensions = "{ts,tsx,js,mjs,cjs,mts,cts,json}";
const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const tag = (value: unknown, key: "$point" | "$case"): string | undefined =>
  record(value) && Object.keys(value).length === 1 && typeof value[key] === "string" && (value[key] as string).trim() ? (value[key] as string) : undefined;

function validateTemplate(value: unknown, what: string): void {
  if (value === null || ["string", "boolean"].includes(typeof value) || (typeof value === "number" && Number.isSafeInteger(value))) return;
  if (Array.isArray(value)) { value.forEach((item, index) => validateTemplate(item, `${what}[${index}]`)); return; }
  if (record(value)) {
    if (tag(value, "$point") || tag(value, "$case")) return;
    if (Object.keys(value).some((key) => key.startsWith("$"))) throw new TypeError(`${what} uses an unsupported $ key`);
    for (const [key, item] of Object.entries(value)) validateTemplate(item, `${what}.${key}`);
    return;
  }
  throw new TypeError(`${what} must be JSON data, $point or $case`);
}

function validate(options: LintToolOptions): void {
  if (!options || typeof options !== "object") throw new TypeError("Lint options are required");
  if (typeof options.id !== "string" || !options.id.trim()) throw new TypeError("A lint adapter needs an id");
  if (typeof options.executable !== "string" || !isAbsolute(options.executable)) throw new TypeError("Supply the absolute path to the project's Oxlint executable");
  for (const plugin of options.plugins ?? []) {
    if (typeof plugin !== "string" || !plugin || isAbsolute(plugin) || plugin.split("/").some((part) => !part || part === "." || part === "..") || /[*?[\]{}!()\\\0-\x1f]/u.test(plugin)) {
      throw new TypeError(`Invalid plugin path: ${String(plugin)}`);
    }
  }
  if (options.timeoutMs !== undefined && (!Number.isSafeInteger(options.timeoutMs) || options.timeoutMs < 1 || options.timeoutMs > 300_000)) throw new TypeError("Invalid timeoutMs");
  if (new Set(options.plugins ?? []).size !== (options.plugins ?? []).length) throw new TypeError("Duplicate plugin path");
  const entries = Object.entries(options.requirements ?? {});
  if (!entries.length) throw new TypeError("Map at least one requirement to a rule");
  for (const [id, entry] of entries) {
    if (!id.trim() || !record(entry) || typeof entry.rule !== "string" || !entry.rule.trim() || Object.keys(entry).some((key) => key !== "rule" && key !== "options")) throw new TypeError(`Invalid mapping for requirement ${id}`);
    if (entry.options !== undefined) validateTemplate(entry.options, `${id}.options`);
  }
}

function resolveTemplate(value: unknown, request: Pick<VerifierRequest, "claim">, fields: Readonly<Record<string, Point>> | undefined): JsonData {
  const point = tag(value, "$point");
  if (point !== undefined) return pointToJson(namedPoint(request, point), point);
  const field = tag(value, "$case");
  if (field !== undefined) {
    if (!fields || !Object.hasOwn(fields, field)) throw new OracleError(`The case has no field ${field} for an option`);
    return pointToJson(fields[field], field);
  }
  if (Array.isArray(value)) return value.map((item) => resolveTemplate(item, request, fields));
  if (record(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveTemplate(item, request, fields)]));
  return value as JsonData;
}

/** Location-independent identity of the tool: its launcher, and the package that the launcher belongs to together with its `@oxlint` bindings. */
type Launcher = Readonly<{ mode: number; digest: string; packageDigest: string | null }> | null;
const maxToolFiles = 2000, maxToolBytes = 128 * 1024 * 1024;

function treeDigest(directories: readonly string[], into: ReturnType<typeof createHash>, budget: { files: number; bytes: number }): void {
  for (const directory of directories) {
    const walk = (current: string, prefix: string): void => {
      for (const entry of readdirSync(current, { withFileTypes: true }).sort((x, y) => x.name < y.name ? -1 : x.name > y.name ? 1 : 0)) {
        if (entry.name === "node_modules" && prefix !== "") continue;
        const path = resolve(current, entry.name), name = `${prefix}${entry.name}`;
        if (entry.isDirectory()) { into.update(`d:${name}\0`); walk(path, `${name}/`); continue; }
        if (entry.isSymbolicLink()) { into.update(`l:${name}:${readlinkSync(path)}\0`); continue; }
        if (!entry.isFile()) continue;
        const size = statSync(path).size;
        budget.files += 1; budget.bytes += size;
        if (budget.files > maxToolFiles || budget.bytes > maxToolBytes) throw new OracleError("The Oxlint package is too large to identify");
        into.update(`f:${name}:${size}:`).update(readFileSync(path)).update("\0");
      }
    };
    into.update(`root:${basename(directory)}\0`);
    walk(directory, "");
  }
}

/**
 * The executable's identity, with no machine-specific path: the launcher's digest and mode and, when the launcher lies in an installed package,
 * a digest of that package and of the sibling `@oxlint` scope that holds its native binding. A launcher is often a small stub, so hashing it
 * alone would not notice a changed implementation behind it.
 */
function toolIdentity(executable: string): Launcher {
  try {
    const path = realpathSync(executable), info = statSync(path);
    if (!info.isFile()) return null;
    let directory = dirname(path), packageDirectory: string | undefined;
    while (directory !== dirname(directory)) {
      if (existsSync(resolve(directory, "package.json"))) { packageDirectory = directory; break; }
      directory = dirname(directory);
    }
    let packageDigest: string | null = null;
    if (packageDirectory) {
      const scope = resolve(dirname(packageDirectory), "@oxlint");
      const hash = createHash("sha256");
      treeDigest([packageDirectory, ...(existsSync(scope) ? [scope] : [])], hash, { files: 0, bytes: 0 });
      packageDigest = hash.digest("hex");
    }
    return { mode: info.mode & 0o777, digest: createHash("sha256").update(readFileSync(path)).digest("hex"), packageDigest };
  } catch (error) {
    if (["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) return null;
    throw error;
  }
}
const loadedLauncher = toolIdentity;

type Staged = Readonly<{ path: string; bytes: Buffer }>;
type Run = Readonly<{ diagnostics: readonly Readonly<{ file: string; rule: string; message: string; line: number }>[]; plugins: readonly (readonly [string, string])[] }>;

async function pluginFiles(root: string, plugins: readonly string[]): Promise<readonly (readonly [string, string, string])[]> {
  return Promise.all(plugins.map(async (plugin) => {
    const path = await canonicalFile(root, plugin);
    return [plugin, path, digest(await readFile(path))] as const;
  }));
}

/**
 * The one lint run of this module. It stages the selected sources, generates a configuration that enables exactly the selected rules at error
 * level with exactly the stated options and loads the stated plugins, and lets the shared Oxlint core confirm the tool version, the effective
 * rules and options, the exact file selection, inline overrides, parse errors and the diagnostics before any result is accepted.
 */
async function lint(tool: LintToolOptions, loaded: Launcher, projectRoot: string, files: readonly Staged[], rules: ReadonlyMap<string, JsonData | undefined>): Promise<Run> {
  const root = await realpath(projectRoot);
  const plugins = await pluginFiles(root, tool.plugins ?? []);
  const selected = await launcherOf(tool.executable);
  if (!selected) throw new OracleError("Oxlint executable is unavailable");
  if (JSON.stringify(toolIdentity(tool.executable)) !== JSON.stringify(loaded)) throw new OracleError("Oxlint executable changed since the binding was loaded");
  const work = await mkdtemp(resolve(tmpdir(), "uv-oxlint-policy-"));
  try {
    const config = ".unvibe-lint.json";
    await writeFile(resolve(work, config), JSON.stringify({ categories: { correctness: "off" },
      ...(plugins.length ? { jsPlugins: plugins.map(([, path]) => path) } : {}),
      rules: Object.fromEntries([...rules].map(([rule, options]) => [rule, options === undefined ? "error" : ["error", options]])) }), { flag: "wx" });
    for (const { path, bytes } of files) {
      const target = resolve(work, path);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, bytes, { flag: "wx" });
    }
    const run = oxlintVerifier(selected.path, async () => {
      const actual = await launcherOf(tool.executable);
      if (JSON.stringify(actual) !== JSON.stringify(selected) || JSON.stringify(toolIdentity(tool.executable)) !== JSON.stringify(loaded)) throw new Error("Oxlint executable changed");
    }, tool.timeoutMs);
    const checked = await run({ config, rules: [...rules.keys()], files: files.map(({ path }) => path), project: true,
      ruleOptions: Object.fromEntries([...rules].flatMap(([rule, options]) => options === undefined ? [] : [[rule, options]])) }, { projectRoot: work, isolated: true });
    return { plugins: plugins.map(([name, , sha]) => [name, sha] as const), diagnostics: checked.evidence.diagnostics.map((diagnostic) => {
      const labels = (diagnostic as { labels?: unknown }).labels;
      const span = Array.isArray(labels) && record(labels[0]) && record(labels[0].span) ? labels[0].span : undefined;
      if (typeof span?.line !== "number") throw new Error("Oxlint diagnostic has no line");
      return { file: diagnostic.file, rule: diagnostic.rule, message: diagnostic.message, line: span.line };
    }) };
  } finally { await rm(work, { recursive: true, force: true }); }
}

function trackedInputs(tool: LintToolOptions): readonly string[] {
  return [...new Set([...(tool.inputs ?? []), ...(tool.plugins ?? []).map((plugin) => `${dirname(plugin) === "." ? "" : `${dirname(plugin)}/`}**/*.${pluginExtensions}`)])];
}
const settingsOf = (tool: LintToolOptions, launcher: Launcher, extra: Record<string, unknown> = {}) => JSON.parse(JSON.stringify({ launcher, timeoutMs: tool.timeoutMs ?? null, plugins: tool.plugins ?? [],
  requirements: tool.requirements, tool: supportedVersion, ...extra }));
const rulesFor = (tool: LintToolOptions, ids: readonly string[], request: Pick<VerifierRequest, "claim">, fields?: Readonly<Record<string, Point>>) => {
  const rules = new Map<string, JsonData | undefined>();
  for (const id of ids) {
    const entry = Object.hasOwn(tool.requirements, id) ? tool.requirements[id] : undefined;
    if (!entry) throw new OracleError(`Unsupported lint requirement: ${id}`);
    if (rules.has(entry.rule)) throw new OracleError(`Requirements share the rule ${entry.rule}, so their diagnostics cannot be told apart`);
    rules.set(entry.rule, entry.options === undefined ? undefined : resolveTemplate(entry.options, request, fields));
  }
  if (!rules.size) throw new OracleError("No lint requirements selected");
  return rules;
};

/**
 * A source screen. The specification names a `point Set(String)` of requirement IDs (`selection`, a qualified declaration name) and, through
 * `$point` options, its policy values. The screen lints exactly the bound source files with exactly those rules and passes only when nothing
 * is diagnosed. A clean screen is static evidence about the selected rules; it does not show that a plugin observes every construct.
 */
export function lintScreen(options: LintToolOptions & Readonly<{ selection: string }>): Verifier {
  validate(options);
  if (typeof options.selection !== "string" || !options.selection.trim()) throw new TypeError("Name the point that lists the selected requirements");
  const adapter = Object.freeze({ id: "unvibe-oxlint-screen", version: `${options.version ?? "1"}:${supportedVersion}` });
  const loaded = loadedLauncher(options.executable);
  return {
    descriptor: { ...adapter, settings: settingsOf(options, loaded, { selection: options.selection }), inputs: trackedInputs(options), capabilities: [{ target: "source", bases: ["static"] }] },
    async verify(request): Promise<VerifierResult> {
      const { subject, projectRoot } = request;
      if (subject?.kind !== "source" || !subject.files.length) return { verdict: "inconclusive", basis: "none", reason: "The selected subject has no source files" };
      try {
        const selected = namedPoint(request, options.selection);
        if (!(selected instanceof CollectionPoint) || selected.sort !== "Set" || selected.items.some((item) => typeof item !== "string" || !item.trim())) {
          throw new OracleError(`${options.selection} must be a set of requirement identifiers`);
        }
        const ids = [...(selected.items as readonly string[])].sort();
        const rules = rulesFor(options, ids, request);
        const root = await realpath(projectRoot);
        const files = [...subject.files].sort();
        const staged = await Promise.all(files.map(async (path) => ({ path, bytes: await readFile(await canonicalFile(root, path)) })));
        const run = await lint(options, loaded, projectRoot, staged, rules);
        const detail = { adapter, toolVersion: supportedVersion, tool: loaded, files, requirements: ids, rules: [...rules.keys()].sort(), policy: Object.fromEntries([...rules].sort(([x], [y]) => x < y ? -1 : 1).map(([rule, options]) => [rule, options ?? null])), plugins: run.plugins.map(([path, sha]) => ({ path, sha256: sha })),
          diagnostics: run.diagnostics.length };
        if (!run.diagnostics.length) return { verdict: "passed", basis: "static", detail };
        const sample = run.diagnostics.map(({ file, rule, line }) => `${file}:${line} ${rule}`).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).slice(0, 5);
        return { verdict: "refuted", basis: "static", reason: `${run.diagnostics.length} diagnostic(s), for example ${sample.join("; ")}`, detail };
      } catch (error) {
        if (error instanceof OracleError) return { verdict: "inconclusive", basis: "none", reason: error.message };
        return { verdict: "inconclusive", basis: "none", reason: error instanceof Error ? error.message.split("\n")[0] : "Oxlint evidence could not be established" };
      }
    },
  };
}

/** One piece of generated source: literal text, a value from the case's arguments, or a conditional choice between two templates. */
export type SourcePiece = string | Ref | Readonly<{ when: Ref; equals: Scalar; then: SourceTemplate; else?: SourceTemplate }>;
export type SourceTemplate = readonly SourcePiece[];
/** Builds a lint case from the claim's arguments, so that a claim may take several parameters and be sampled with Fast-check. */
export type LintCaseTemplate = Readonly<{ requirement: string; source: SourceTemplate; file?: string; fields?: Readonly<Record<string, Ref>> }>;

function checkTemplate(template: unknown, what: string, depth = 0): void {
  if (!Array.isArray(template) || template.length > 256 || depth > 4) throw new TypeError(`${what} must be a short list of pieces`);
  for (const [index, piece] of template.entries()) {
    const at = `${what}[${index}]`;
    if (typeof piece === "string") continue;
    if (record(piece) && "when" in piece) {
      const conditional = only(piece, at, ["when", "equals", "then"], ["else"]);
      checkRef(conditional.when, `${at}.when`); scalar(conditional.equals, `${at}.equals`);
      checkTemplate(conditional.then, `${at}.then`, depth + 1);
      if (conditional.else !== undefined) checkTemplate(conditional.else, `${at}.else`, depth + 1);
    } else checkRef(piece, at);
  }
}
function render(template: SourceTemplate, args: readonly Point[]): string {
  return template.map((piece) => {
    if (typeof piece === "string") return piece;
    if ("when" in piece) return render(pointsEqual(refPoint(piece.when, args), scalarPoint(piece.equals)) ? piece.then : piece.else ?? [], args);
    return argumentText(refPoint(piece, args));
  }).join("");
}

const caseFile = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:[cm]?[jt]s|[jt]sx)$/u;

/**
 * Observe a lint rule's behavior on generated source. Each case is a record with `requirement` (a mapped ID), `source` (the text to lint) and
 * optionally `file` (default `case.ts`); every other field is available to `$case` options. The observation is the sorted list of diagnosed
 * lines (`report: "lines"`) or of `{line, message}` records (`report: "diagnostics"`). The expectation comes from the `.uv` claim, so a
 * spurious diagnostic on a clean case and a missed or misplaced diagnostic on a violating one are both refutations. The configured plugins
 * must be the bound source files of the obligation.
 */
export function lintObserver(options: LintToolOptions & Readonly<{ report?: "lines" | "diagnostics"; case?: LintCaseTemplate }>): PointObserver {
  validate(options);
  const template = options.case;
  if (template !== undefined) {
    only(template, "case", ["requirement", "source"], ["file", "fields"]);
    text(template.requirement, "case.requirement");
    checkTemplate(template.source, "case.source");
    if (template.file !== undefined && !caseFile.test(template.file)) throw new TypeError("case.file must be a simple source file name");
    for (const [name, ref] of Object.entries(template.fields ?? {})) checkRef(ref, `case.fields.${name}`);
  }
  const report = options.report ?? "lines";
  const loaded = loadedLauncher(options.executable);
  if (report !== "lines" && report !== "diagnostics") throw new TypeError("report must be lines or diagnostics");
  return {
    id: `unvibe-oxlint-rule/${options.id}`, version: `${options.version ?? "1"}:${supportedVersion}`, target: "source", inputs: trackedInputs(options),
    settings: settingsOf(options, loaded, { report, case: template ?? null }),
    async observe(request, args) {
      const [subject] = args;
      if (!template && (args.length !== 1 || !(subject instanceof RecordPoint))) throw new OracleError("A lint case must be one record with requirement and source");
      const { requirement, source, file = "case.ts", ...rest } = template
        ? { requirement: template.requirement, source: render(template.source, args), file: template.file ?? "case.ts",
          ...Object.fromEntries(Object.entries(template.fields ?? {}).map(([name, ref]) => [name, refPoint(ref, args)])) }
        : (subject as RecordPoint).fields;
      if (typeof requirement !== "string" || typeof source !== "string" || typeof file !== "string" || !caseFile.test(file)) {
        throw new OracleError("A lint case needs text fields requirement and source and an optional simple file name");
      }
      const bound = new Set(request.subject?.kind === "source" ? request.subject.files : []);
      if (!(options.plugins ?? []).every((plugin) => bound.has(plugin))) throw new OracleError("The configured plugins are not the bound subject of this obligation");
      const rules = rulesFor(options, [requirement], request, rest);
      const run = await lint(options, loaded, request.projectRoot, [{ path: file, bytes: Buffer.from(source) }], rules);
      const lines = run.diagnostics.map(({ line, message }) => ({ line, message })).sort((a, b) => a.line - b.line || (a.message < b.message ? -1 : a.message > b.message ? 1 : 0));
      return listPoint(lines.map(({ line, message }) => report === "lines" ? BigInt(line) : recordPoint({ line: BigInt(line), message })));
    },
  };
}

/**
 * Observe the consistency of the requirement mapping and the plugin: the mapped requirement identifiers, the plugin rules that no requirement
 * maps (`unmapped`) and the mapped rules in a configured plugin's namespace that the plugin does not provide (`missing`). With `caseSets`, which
 * name `point Set` declarations of lint cases, it also observes the requirements that have at least one clean case (`cleanCovered`, empty
 * expectation) and one violating case (`violatingCovered`), so a requirement that no case challenges is a refutation. The plugin module is
 * imported from the project, so it must be trusted. The specification states the expected identifiers; a rule shipped without a requirement
 * and a requirement without a rule are both refutations.
 */
export function lintInventory(options: LintToolOptions & Readonly<{ caseSets?: readonly string[] }>): PointObserver {
  validate(options);
  for (const name of options.caseSets ?? []) if (typeof name !== "string" || !name.trim()) throw new TypeError("caseSets names point declarations");
  if (!options.plugins?.length) throw new TypeError("An inventory needs at least one plugin");
  const loaded = loadedLauncher(options.executable);
  return {
    id: `unvibe-oxlint-inventory/${options.id}`, version: `${options.version ?? "1"}:${supportedVersion}`, target: "source", inputs: trackedInputs(options),
    settings: settingsOf(options, loaded),
    async observe(request) {
      const bound = new Set(request.subject?.kind === "source" ? request.subject.files : []);
      if (!options.plugins!.every((plugin) => bound.has(plugin))) throw new OracleError("The configured plugins are not the bound subject of this obligation");
      const root = await realpath(request.projectRoot);
      const provided = new Set<string>(), namespaces = new Set<string>();
      for (const plugin of options.plugins!) {
        const path = await canonicalFile(root, plugin);
        const module: unknown = await import(`${pathToFileURL(path).href}?sha256=${digest(await readFile(path))}`);
        const exported = record(module) ? module.default : undefined;
        const meta = record(exported) ? exported.meta : undefined;
        if (!record(exported) || !record(meta) || typeof meta.name !== "string" || !meta.name || !record(exported.rules)) throw new OracleError(`${plugin} does not export a plugin with a name and rules`);
        namespaces.add(meta.name);
        for (const name of Object.keys(exported.rules)) provided.add(`${meta.name}/${name}`);
      }
      const mapped = new Set(Object.values(options.requirements).map(({ rule }) => rule));
      const clean = new Set<string>(), violating = new Set<string>();
      for (const name of options.caseSets ?? []) {
        const cases = namedPoint(request, name);
        if (!(cases instanceof CollectionPoint) || cases.sort !== "Set") throw new OracleError(`${name} must be a set of lint cases`);
        for (const item of cases.items) {
          const requirement = item instanceof RecordPoint ? item.fields.requirement : undefined, expect = item instanceof RecordPoint ? item.fields.expect : undefined;
          if (typeof requirement !== "string" || !(expect instanceof CollectionPoint) || expect.sort !== "List") throw new OracleError(`${name} holds a case without a requirement and an expected list`);
          (expect.items.length ? violating : clean).add(requirement);
        }
      }
      const coverage: Record<string, Point> = options.caseSets?.length ? { cleanCovered: setPoint([...clean].filter((id) => Object.hasOwn(options.requirements, id))),
        violatingCovered: setPoint([...violating].filter((id) => Object.hasOwn(options.requirements, id))) } : {};
      return recordPoint({ requirements: setPoint(Object.keys(options.requirements)), ...coverage, unmapped: setPoint([...provided].filter((rule) => !mapped.has(rule))),
        missing: setPoint([...mapped].filter((rule) => namespaces.has(rule.split("/")[0]) && !provided.has(rule))) });
    },
  };
}
