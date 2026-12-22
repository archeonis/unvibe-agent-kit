// @ts-nocheck -- The compiler is an optional peer that the project selects at run time; this module drives its API without a type dependency on it.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { MapPoint, RecordPoint, listPoint, mapPoint, recordPoint, setPoint, type Point } from "@archeonis/unvibe-language";
import { argumentText, checkRef, integer, isObject, only, refPoint, scalar, scalarPoint, text, type Ref, type Scalar } from "./case-template.ts";
import { fixtureParts, invoke } from "./cli-workspace.ts";
import type { PointObserver } from "./observation.ts";
import type { VerifierRequest } from "./refinement/verifier-kernel.ts";
import { namedPoint } from "./specification/named-point.ts";
import { OracleError } from "./specification/point-oracle.ts";

/**
 * Generic, data-only observations of TypeScript projects, made with the project's own compiler. A case supplies a file set as a `Map(String, String)`;
 * the adapter stages it in a temporary workspace, builds a program and answers fixed questions about it: statement classes, exports and their origins,
 * re-exports, program membership, compiler diagnostics and facts about calls to a tracked export. It contains no rule about any architecture.
 * Binding data names roots, files and export symbols; every expectation and judgment comes from the `.uv` claim.
 */
type Json = string | number | boolean | null | readonly Json[] | { readonly [key: string]: Json };
export type FilePath = string | Ref;
export type Template = string;
/** `receiver` is the type of the expression that a member call is made on, as the compiler sees it. */
export type TypeSelector = Readonly<{ receiver: Record<string, never> } | { argProperty: { arg: number; property: string } } | { paramOf: { arg: number; property: string; index: number } } |
  { declared: { file: Template; name: Template } }>;
/** `assignable` is the compiler's own answer, `any` included; `isAny` reports whether a type is `any`, so a claim can state a policy about it. */
export type Relation = Readonly<{ assignable: { from: TypeSelector; to: TypeSelector } } | { exists: TypeSelector } | { isAny: TypeSelector }>;
export type ArgumentPath = Readonly<{ arg: number; property?: string }>;
export type CalleeLocation = Readonly<{ module: Readonly<{ project: string } | { workspace: string }>; export: string }>;
export type FactQuery = Readonly<{ memberCalls: { names: readonly string[]; relations?: Readonly<Record<string, Relation>> } } | { statements: { file: FilePath } } | { exports: { file: FilePath } } | { forwards: { file: FilePath } } | { imports: { file: FilePath } } | { programFiles: Record<string, never> } |
  { diagnostics: Record<string, never> } | { calls: { callee: CalleeLocation; fields?: Readonly<Record<string, ArgumentPath>>; relations?: Readonly<Record<string, Relation>> } } |
  { record: Readonly<Record<string, FactQuery>> }>;
export type TypeScriptWorkspace = Readonly<{
  /**
   * The project files as a `Map(String, String)` from workspace-relative path to text: a case argument, or `{ declaration }`, the qualified name of a
   * `point` declaration of the specification that takes the case's arguments and builds the files, so fixtures come from `.uv` constructors.
   */
  files: Ref | Readonly<{ declaration: string }>;
  /** Packages that the project files import: a specifier and the project-relative directory that is linked into the workspace's `node_modules`. */
  modules?: Readonly<Record<string, string>>;
  /** Compiler options of the generated `tsconfig.json`, as JSON data. Ignored when the files contain their own `tsconfig.json`. */
  options?: Readonly<Record<string, Json>>;
  include?: readonly string[];
  /** Project-relative directory of the `typescript` package (tracked), or an absolute directory (its version and digest are part of the identity). */
  typescript?: string;
  /** Further tracked inputs. */
  inputs?: readonly string[];
  maxFiles?: number;
  maxBytes?: number;
  /** Deadline of one observation in milliseconds (default 15000, at most 300000). */
  timeoutMs?: number;
}>;
export type TypeScriptFactsOptions = TypeScriptWorkspace & Readonly<{ id: string; version: string; query: FactQuery }>;

const maxFacts = 20_000;
const defaultOptions: Readonly<Record<string, Json>> = { module: "NodeNext", moduleResolution: "NodeNext", target: "ES2022", strict: true, noEmit: true, types: [], skipLibCheck: true };

// The compiler is an optional peer chosen by the project and not a type dependency of this package.
type Compiler = any;
type Loaded = Readonly<{ ts: Compiler; version: string }>;

function plainJson(value: unknown, what: string, depth = 0): void {
  if (depth > 8) throw new TypeError(`${what} is nested too deeply`);
  if (value === null || ["string", "boolean"].includes(typeof value) || (typeof value === "number" && Number.isFinite(value))) return;
  if (Array.isArray(value)) { value.forEach((item, index) => plainJson(item, `${what}[${index}]`, depth + 1)); return; }
  if (isObject(value)) { for (const [key, item] of Object.entries(value)) plainJson(item, `${what}.${key}`, depth + 1); return; }
  throw new TypeError(`${what} must be JSON data`);
}
const pathOrRef = (value: unknown, what: string): void => { if (typeof value === "string") fixtureParts(value); else checkRef(value, what); };
function checkArgumentPath(value: unknown, what: string): void {
  const path = only(value, what, ["arg"], ["property"]);
  integer(path.arg, `${what}.arg`);
  if (path.property !== undefined) text(path.property, `${what}.property`);
}
function checkTypeSelector(value: unknown, what: string): void {
  if (!isObject(value) || Object.keys(value).length !== 1) throw new TypeError(`${what} must select one kind of type`);
  const [kind] = Object.keys(value);
  const inner = value[kind];
  if (kind === "receiver") only(inner, what, []);
  else if (kind === "argProperty") { const item = only(inner, what, ["arg", "property"]); integer(item.arg, `${what}.arg`); text(item.property, `${what}.property`); }
  else if (kind === "paramOf") { const item = only(inner, what, ["arg", "property", "index"]); integer(item.arg, `${what}.arg`); text(item.property, `${what}.property`); integer(item.index, `${what}.index`); }
  else if (kind === "declared") { const item = only(inner, what, ["file", "name"]); text(item.file, `${what}.file`); text(item.name, `${what}.name`); }
  else throw new TypeError(`${what} is not a supported type selector`);
}
function checkRelation(value: unknown, what: string): void {
  if (!isObject(value) || Object.keys(value).length !== 1) throw new TypeError(`${what} must state one relation`);
  if ("assignable" in value) { const item = only(value.assignable, what, ["from", "to"]); checkTypeSelector(item.from, `${what}.from`); checkTypeSelector(item.to, `${what}.to`); }
  else if ("exists" in value) checkTypeSelector(value.exists, `${what}.exists`);
  else if ("isAny" in value) checkTypeSelector(value.isAny, `${what}.isAny`);
  else throw new TypeError(`${what} is not a supported relation`);
}
function checkQuery(value: unknown, what: string, depth = 0): void {
  if (!isObject(value) || Object.keys(value).length !== 1 || depth > 2) throw new TypeError(`${what} must state one query`);
  const [kind] = Object.keys(value);
  const inner = value[kind];
  switch (kind) {
    case "statements": case "exports": case "forwards": case "imports": pathOrRef(only(inner, what, ["file"]).file, `${what}.file`); return;
    case "programFiles": case "diagnostics": only(inner, what, []); return;
    case "memberCalls": {
      const item = only(inner, what, ["names"], ["relations"]);
      if (!Array.isArray(item.names) || !item.names.length || item.names.length > 32) throw new TypeError(`${what}.names must list 1 to 32 method names`);
      item.names.forEach((name, index) => text(name, `${what}.names[${index}]`));
      for (const [name, relation] of Object.entries(item.relations ?? {})) {
        if (name === "name" || name === "file" || name === "line") throw new TypeError(`${what}: ${name} is reserved`);
        checkRelation(relation, `${what}.relations.${name}`);
      }
      return;
    }
    case "calls": {
      const item = only(inner, what, ["callee"], ["fields", "relations"]);
      const callee = only(item.callee, `${what}.callee`, ["module", "export"]);
      text(callee.export, `${what}.callee.export`);
      const module = only(callee.module, `${what}.callee.module`, [], ["project", "workspace"]);
      if (Object.keys(module).length !== 1) throw new TypeError(`${what}.callee.module names a project or a workspace file`);
      fixtureParts(String(module.project ?? module.workspace));
      for (const [name, path] of Object.entries(item.fields ?? {})) { text(name, "field name"); checkArgumentPath(path, `${what}.fields.${name}`); }
      for (const [name, relation] of Object.entries(item.relations ?? {})) {
        if (item.fields && Object.hasOwn(item.fields as object, name)) throw new TypeError(`${what}: ${name} is both a field and a relation`);
        checkRelation(relation, `${what}.relations.${name}`);
      }
      return;
    }
    case "record": {
      if (!isObject(inner) || !Object.keys(inner).length) throw new TypeError(`${what}.record needs at least one query`);
      for (const [name, query] of Object.entries(inner)) checkQuery(query, `${what}.record.${name}`, depth + 1);
      return;
    }
    default: throw new TypeError(`${what} is not a supported query`);
  }
}
function checkWorkspace(options: TypeScriptWorkspace): void {
  if (isObject(options.files) && "declaration" in options.files) text(only(options.files, "files", ["declaration"]).declaration, "files.declaration");
  else checkRef(options.files, "files");
  for (const [name, file] of Object.entries(options.modules ?? {})) {
    if (!/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/u.test(name)) throw new TypeError(`Invalid module specifier: ${name}`);
    fixtureParts(file);
  }
  if (options.options !== undefined) plainJson(options.options, "options");
  for (const pattern of options.include ?? []) {
    if (typeof pattern !== "string" || !pattern || isAbsolute(pattern) || pattern.split("/").some((part) => part === ".." || part === "") || /[\\\0-\x1f]/u.test(pattern)) throw new TypeError(`Invalid include pattern: ${String(pattern)}`);
  }
  if (options.timeoutMs !== undefined && (!Number.isSafeInteger(options.timeoutMs) || options.timeoutMs < 1 || options.timeoutMs > 300_000)) throw new TypeError("Invalid timeoutMs");
  if (options.typescript !== undefined) text(options.typescript, "typescript");
  for (const input of options.inputs ?? []) text(input, "input");
}

function loadCompiler(options: TypeScriptWorkspace, projectRoot: string): Loaded {
  const directory = options.typescript ?? "node_modules/typescript";
  const root = isAbsolute(directory) ? directory : resolve(projectRoot, directory);
  const manifest = join(root, "package.json");
  if (!existsSync(manifest)) throw new OracleError(`The TypeScript package is not installed at ${isAbsolute(directory) ? "the configured path" : directory}`);
  const version = (JSON.parse(readFileSync(manifest, "utf8")) as { version?: string }).version ?? "";
  let ts: Compiler;
  try { ts = createRequire(manifest)(root) as Compiler; }
  catch (error) { throw new OracleError(`The TypeScript package at ${isAbsolute(directory) ? "the configured path" : directory} cannot be loaded`, { cause: error }); }
  if (typeof ts.createProgram !== "function" || typeof ts.resolveModuleName !== "function") throw new OracleError(`TypeScript ${version} has no compiler API; install a version that has one`);
  if (typeof ts.createProgram({ rootNames: [], options: {} }).getTypeChecker().isTypeAssignableTo !== "function") throw new OracleError(`TypeScript ${version} cannot decide assignability`);
  return { ts, version };
}
const compilerHashes = new Map<string, string>();
/** Digest of the compiler package's manifest and entry module, cached by size and modification time. */
function compilerDigest(root: string): string | null {
  try {
    const hash = createHash("sha256");
    for (const name of ["package.json", "lib/typescript.js"]) {
      const path = join(root, name), info = statSync(path), key = `${path}:${info.size}:${info.mtimeMs}`;
      if (!compilerHashes.has(key)) compilerHashes.set(key, createHash("sha256").update(readFileSync(path)).digest("hex"));
      hash.update(`${name}:${compilerHashes.get(key)};`);
    }
    return hash.digest("hex");
  } catch { return null; }
}
function compilerIdentity(options: TypeScriptWorkspace): Json {
  const directory = options.typescript ?? "node_modules/typescript";
  // An absolute compiler lies outside the project and cannot be tracked, so its content is part of the identity; a project one is tracked as well.
  return isAbsolute(directory) ? { digest: compilerDigest(directory) } : { directory };
}
function queryModules(query: FactQuery): readonly string[] {
  if ("calls" in query) { const module = query.calls.callee.module as { project?: string; workspace?: string }; return module.project !== undefined ? [module.project] : []; }
  if ("record" in query) return Object.values(query.record).flatMap(queryModules);
  return [];
}
const sourceGlob = "**/*.{ts,mts,cts,js,mjs,cjs,json}";
/** The tracked inputs of a TypeScript observation: the compiler, every linked module directory, the callee modules and what the binding lists. */
function trackedInputs(options: TypeScriptWorkspace, extra: readonly string[] = []): readonly string[] | undefined {
  const compiler = options.typescript ?? "node_modules/typescript";
  const list = [...(options.inputs ?? []), ...extra, ...Object.values(options.modules ?? {}).map((directory) => `${directory}/${sourceGlob}`),
    ...(isAbsolute(compiler) ? [] : [`${compiler}/package.json`, `${compiler}/lib/typescript.js`])];
  return list.length ? [...new Set(list)] : undefined;
}

type Staged = Readonly<{ workspace: string; project: string; tsconfig: string; files: ReadonlySet<string> }>;
const within = (root: string, target: string) => { const local = relative(root, target); return !!local && local !== ".." && !local.startsWith(`..${sep}`) && !isAbsolute(local); };

async function stage(options: TypeScriptWorkspace, request: VerifierRequest, args: readonly Point[]): Promise<{ staged: Staged; clean: () => Promise<void> }> {
  const fileMap = "declaration" in options.files ? namedPoint(request, options.files.declaration, args) : refPoint(options.files, args);
  if (!(fileMap instanceof MapPoint)) throw new OracleError("The case argument for the project files must be a map of path to text");
  const maxFiles = options.maxFiles ?? 500, maxBytes = options.maxBytes ?? 4 * 1024 * 1024;
  if (fileMap.entries.length > maxFiles) throw new OracleError("The project has more files than the limit");
  const project = await realpath(request.projectRoot);
  const workspace = await realpath(await mkdtemp(join(tmpdir(), "uv-ts-")));
  const clean = () => rm(workspace, { recursive: true, force: true });
  try {
    let bytes = 0;
    const files = new Set<string>();
    for (const [name, content] of fileMap.entries) {
      if (typeof name !== "string" || typeof content !== "string") throw new OracleError("Project file names and texts must be strings");
      const parts = fixtureParts(name);
      bytes += Buffer.byteLength(content);
      if (bytes > maxBytes) throw new OracleError("The project is larger than the byte limit");
      const target = join(workspace, ...parts);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, content, { flag: "wx" });
      files.add(parts.join("/"));
    }
    let tsconfig = "tsconfig.json";
    if (files.has(tsconfig)) {
      // A supplied configuration may not reach outside the staged workspace.
      const supplied = fileMap.get("tsconfig.json");
      let parsedConfig: unknown;
      try { parsedConfig = JSON.parse(String(supplied)); } catch { throw new OracleError("The supplied tsconfig.json is not plain JSON"); }
      const reaches = (value: unknown, key = ""): boolean => typeof value === "string" ? (key === "extends" || /^(?:include|files|exclude|typeRoots|paths|path|references|rootDirs|baseUrl|outDir|rootDir)$/u.test(key) || key === "") && (isAbsolute(value) || value.split("/").includes(".."))
        : Array.isArray(value) ? value.some((item) => reaches(item, key)) : isObject(value) ? Object.entries(value).some(([name, item]) => name === "extends" ? true : reaches(item, /^(?:include|files|exclude|typeRoots|paths|path|references|rootDirs|baseUrl|outDir|rootDir)$/u.test(key) ? key : name)) : false;
      if (reaches(parsedConfig)) throw new OracleError("The supplied tsconfig.json reaches outside the staged workspace");
    }
    if (!files.has(tsconfig)) {
      const config = { compilerOptions: { ...defaultOptions, ...(options.options ?? {}) },
        include: options.include ?? ["**/*.ts", "**/*.mts", "**/*.cts"], exclude: ["**/node_modules"] };
      await writeFile(join(workspace, tsconfig), JSON.stringify(config));
    }
    // A module is installed as a package: a link in the workspace's node_modules to a directory of the project, as a package manager would.
    for (const [specifier, directory] of Object.entries(options.modules ?? {})) {
      const from = await realpath(join(project, ...fixtureParts(directory))).catch(() => undefined);
      if (!from || !within(project, from)) throw new OracleError(`The module directory is missing or outside the project: ${directory}`);
      const link = join(workspace, "node_modules", ...specifier.split("/"));
      await mkdir(dirname(link), { recursive: true });
      await symlink(from, link, "dir");
    }
    return { staged: { workspace, project, tsconfig, files }, clean };
  } catch (error) { await clean(); throw error; }
}

function program(loaded: Loaded, staged: Staged) {
  const { ts } = loaded;
  const configPath = join(staged.workspace, staged.tsconfig);
  const read = ts.readConfigFile(configPath, ts.sys.readFile);
  if (read.error) throw new OracleError("The project configuration cannot be read");
  const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, staged.workspace, undefined, configPath);
  const created = ts.createProgram({ rootNames: parsed.fileNames, options: parsed.options });
  return { ts, program: created, checker: created.getTypeChecker(), options: parsed.options };
}
type Compiled = ReturnType<typeof program>;

/** True for a file of the staged project, whatever its name. Project and external files never count as staged. */
function ownFile(staged: Staged, file: string): boolean {
  let canonical = file;
  try { canonical = realpathSync(file); } catch { /* keep the given path */ }
  return within(staged.workspace, canonical) && !canonical.split(sep).includes("node_modules");
}
function describe(staged: Staged, file: string): string {
  let canonical = file;
  try { canonical = realpathSync(file); } catch { /* keep the given path */ }
  if (within(staged.workspace, canonical)) return relative(staged.workspace, canonical).split(sep).join("/");
  if (within(staged.project, canonical) && !canonical.split(sep).includes("node_modules")) return `project:${relative(staged.project, canonical).split(sep).join("/")}`;
  return "external";
}
function sourceOf(compiled: Compiled, staged: Staged, file: string) {
  const absolute = join(staged.workspace, ...fixtureParts(file));
  const canonical = (() => { try { return realpathSync(absolute); } catch { return absolute; } })();
  const found = compiled.program.getSourceFile(absolute) ?? compiled.program.getSourceFile(canonical);
  if (!found) throw new OracleError(`${file} is not part of the program`);
  return found;
}
function filePath(value: FilePath, args: readonly Point[]): string {
  const name = typeof value === "string" ? value : refPoint(value, args);
  if (typeof name !== "string") throw new OracleError("A file reference must be text");
  fixtureParts(name);
  return name;
}
const originOf = (compiled: Compiled, symbol: any) => symbol.flags & compiled.ts.SymbolFlags.Alias ? compiled.checker.getAliasedSymbol(symbol) : symbol;
const sorted = (items: readonly string[]) => [...items].sort();
const lineOf = (compiled: Compiled, node: any) => { const file = node.getSourceFile(); return BigInt(file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1); };

function isTypeOnlyStatement(compiled: Compiled, statement: any): boolean {
  const { ts } = compiled, verbatim = compiled.options.verbatimModuleSyntax;
  if (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) return true;
  if (ts.isImportDeclaration(statement)) {
    const clause = statement.importClause as (any & { phaseModifier?: number }) | undefined;
    const named = clause?.namedBindings;
    return !!clause && (!!clause.isTypeOnly || clause.phaseModifier === ts.SyntaxKind.TypeKeyword ||
      (!verbatim && !clause.name && !!named && ts.isNamedImports(named) && named.elements.length > 0 && named.elements.every((element) => element.isTypeOnly)));
  }
  if (ts.isExportDeclaration(statement)) {
    const named = statement.exportClause;
    // A local `export {}` marks a module without introducing a value or a reference.
    return statement.isTypeOnly || (!!named && ts.isNamedExports(named) && (!statement.moduleSpecifier || (!verbatim && named.elements.length > 0)) && named.elements.every((element) => element.isTypeOnly));
  }
  return ts.isImportEqualsDeclaration(statement) && statement.isTypeOnly;
}

function literalText(compiled: Compiled, node: any | undefined): string | null {
  return node && compiled.ts.isStringLiteralLike(node) ? node.text : null;
}
function propertyOf(compiled: Compiled, node: any | undefined, name: string): any | undefined {
  const { ts } = compiled;
  if (!node || !ts.isObjectLiteralExpression(node)) return undefined;
  const found = node.properties.filter((member) => ts.isPropertyAssignment(member) && (ts.isIdentifier(member.name) || ts.isStringLiteralLike(member.name)) && member.name.text === name);
  const spreads = node.properties.some((member) => !ts.isPropertyAssignment(member));
  return found.length === 1 && !spreads ? (found[0] as any).initializer : undefined;
}
const fill = (template: string, fields: Readonly<Record<string, string | null>>): string | undefined => {
  let missing = false;
  const result = template.replace(/\{([A-Za-z0-9_]+)\}/gu, (_all, name: string) => { const value = fields[name]; if (typeof value !== "string") missing = true; return value ?? ""; });
  return missing ? undefined : result;
};

function calleeFile(staged: Staged, callee: CalleeLocation): string {
  const module = callee.module as { project?: string; workspace?: string };
  const base = module.project !== undefined ? staged.project : staged.workspace;
  const path = join(base, ...fixtureParts((module.project ?? module.workspace)!));
  let canonical: string;
  try { canonical = realpathSync(path); } catch { throw new OracleError(`The module of the tracked export does not exist: ${module.project ?? module.workspace}`); }
  if (!within(base, canonical)) throw new OracleError(`The module of the tracked export resolves outside its root: ${module.project ?? module.workspace}`);
  return canonical;
}

function declaredType(compiled: Compiled, staged: Staged, file: string, name: string) {
  const source = (() => { try { return sourceOf(compiled, staged, file); } catch { return undefined; } })();
  const module = source && compiled.checker.getSymbolAtLocation(source);
  const exported = module && compiled.checker.getExportsOfModule(module).find((symbol) => symbol.name === name);
  if (!exported) return undefined;
  const origin = originOf(compiled, exported);
  return origin.flags & compiled.ts.SymbolFlags.Type ? compiled.checker.getDeclaredTypeOfSymbol(origin) : undefined;
}
function selectType(compiled: Compiled, staged: Staged, call: any, selector: TypeSelector, fields: Readonly<Record<string, string | null>>) {
  const { ts, checker } = compiled;
  if ("receiver" in selector) return ts.isPropertyAccessExpression(call.expression) || ts.isElementAccessExpression(call.expression) ? checker.getTypeAtLocation(call.expression.expression) : undefined;
  if ("argProperty" in selector) {
    const expression = propertyOf(compiled, call.arguments[selector.argProperty.arg], selector.argProperty.property);
    return expression ? checker.getTypeAtLocation(expression) : undefined;
  }
  if ("paramOf" in selector) {
    const { arg, property, index } = selector.paramOf;
    const expression = propertyOf(compiled, call.arguments[arg], property);
    if (!expression) return undefined;
    const signatures = checker.getSignaturesOfType(checker.getTypeAtLocation(expression), ts.SignatureKind.Call);
    const parameter = signatures.length === 1 ? signatures[0].parameters[index] : undefined;
    return parameter ? checker.getTypeOfSymbolAtLocation(parameter, expression) : undefined;
  }
  const file = fill(selector.declared.file, fields), name = fill(selector.declared.name, fields);
  return file === undefined || name === undefined ? undefined : declaredType(compiled, staged, file, name);
}

function callFacts(compiled: Compiled, staged: Staged, query: Extract<FactQuery, { calls: unknown }>["calls"]): Point {
  const { ts, checker } = compiled;
  const target = calleeFile(staged, query.callee);
  const rows: { file: string; line: bigint; position: number; fields: Record<string, Point> }[] = [];
  for (const source of compiled.program.getSourceFiles()) {
    if (!ownFile(staged, source.fileName)) continue;
    const visit = (node: any): void => {
      const named = ts.isIdentifier(node) || (ts.isStringLiteralLike(node) && ts.isElementAccessExpression(node.parent) && node.parent.argumentExpression === node);
      if (named) {
        // Compare what the name resolves to, not its spelling: a renamed import or an element access reaches the same export.
        const symbol = checker.getSymbolAtLocation(node);
        const origin = symbol && (node.text === query.callee.export || symbol.flags & ts.SymbolFlags.Alias) ? originOf(compiled, symbol) : undefined;
        if (origin && origin.name === query.callee.export && origin.declarations?.some((declaration: any) => { try { return realpathSync(declaration.getSourceFile().fileName) === target; } catch { return false; } })) {
          const parent = node.parent, grand = parent?.parent;
          const declaring = origin.declarations.some((declaration: any) => declaration.name === node);
          const direct = declaring || (ts.isCallExpression(parent) && parent.expression === node) ||
            (ts.isPropertyAccessExpression(parent) && parent.name === node && ts.isCallExpression(grand) && grand.expression === parent) ||
            ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent);
          if (!direct) throw new OracleError(`${query.callee.export} is referenced other than by a direct call in ${describe(staged, source.fileName)}; calls through it cannot be observed`);
        }
      }
      if (ts.isCallExpression(node)) {
        const symbol = checker.getSymbolAtLocation(node.expression);
        const origin = symbol && originOf(compiled, symbol);
        if (origin && origin.name === query.callee.export && origin.declarations?.some((declaration) => { try { return realpathSync(declaration.getSourceFile().fileName) === target; } catch { return false; } })) {
          if (rows.length >= maxFacts) throw new OracleError("The project has too many observed calls");
          const values: Record<string, string | null> = {};
          for (const [name, path] of Object.entries(query.fields ?? {})) {
            const argument = node.arguments[path.arg];
            values[name] = literalText(compiled, path.property === undefined ? argument : propertyOf(compiled, argument, path.property));
          }
          const facts: Record<string, Point> = Object.fromEntries(Object.entries(values));
          Object.assign(facts, relationFacts(compiled, staged, node, query.relations ?? {}, values));
          rows.push({ file: describe(staged, source.fileName), line: lineOf(compiled, node), position: node.getStart(source), fields: facts });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  rows.sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : a.position - b.position);
  return listPoint(rows.map(({ file, line, fields }) => recordPoint({ file, line, ...fields })));
}

function relationFacts(compiled: Compiled, staged: Staged, node: any, relations: Readonly<Record<string, Relation>>, values: Readonly<Record<string, string | null>>): Record<string, Point> {
  const { ts, checker } = compiled, facts: Record<string, Point> = {};
  for (const [name, relation] of Object.entries(relations)) {
    if ("exists" in relation) { facts[name] = selectType(compiled, staged, node, relation.exists, values) !== undefined; continue; }
    if ("isAny" in relation) { const type = selectType(compiled, staged, node, relation.isAny, values); facts[name] = type ? !!(type.flags & ts.TypeFlags.Any) : null; continue; }
    const from = selectType(compiled, staged, node, relation.assignable.from, values), to = selectType(compiled, staged, node, relation.assignable.to, values);
    facts[name] = !from || !to ? null : checker.isTypeAssignableTo(from, to);
  }
  return facts;
}

/** Every call of a named method on some receiver, with the compiler's relations about the receiver. A call whose method name cannot be read is unsupported. */
function memberCallFacts(compiled: Compiled, staged: Staged, query: Extract<FactQuery, { memberCalls: unknown }>["memberCalls"]): Point {
  const { ts } = compiled, names = new Set(query.names);
  const rows: { file: string; line: bigint; position: number; fields: Record<string, Point> }[] = [];
  for (const source of compiled.program.getSourceFiles()) {
    if (!ownFile(staged, source.fileName)) continue;
    const visit = (node: any): void => {
      if (ts.isCallExpression(node)) {
        const callee = node.expression;
        if (ts.isElementAccessExpression(callee) && !ts.isStringLiteralLike(callee.argumentExpression)) {
          throw new OracleError(`A call through a computed member name in ${describe(staged, source.fileName)} cannot be observed by name`);
        }
        const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : ts.isElementAccessExpression(callee) && ts.isStringLiteralLike(callee.argumentExpression) ? callee.argumentExpression.text : undefined;
        if (name !== undefined && names.has(name)) {
          if (rows.length >= maxFacts) throw new OracleError("The project has too many observed calls");
          rows.push({ file: describe(staged, source.fileName), line: lineOf(compiled, node), position: node.getStart(source), fields: { name, ...relationFacts(compiled, staged, node, query.relations ?? {}, {}) } });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  rows.sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : a.position - b.position);
  return listPoint(rows.map(({ file, line, fields }) => recordPoint({ file, line, ...fields })));
}

function answer(compiled: Compiled, staged: Staged, query: FactQuery, args: readonly Point[]): Point {
  const { ts, checker } = compiled;
  if ("statements" in query) {
    const source = sourceOf(compiled, staged, filePath(query.statements.file, args));
    return listPoint(source.statements.map((statement) => recordPoint({ line: lineOf(compiled, statement), kind: ts.isVariableStatement(statement) ? "VariableStatement" : ts.SyntaxKind[statement.kind], typeOnly: isTypeOnlyStatement(compiled, statement) })));
  }
  if ("exports" in query) {
    const source = sourceOf(compiled, staged, filePath(query.exports.file, args));
    const module = checker.getSymbolAtLocation(source);
    return mapPoint(!module ? [] : checker.getExportsOfModule(module).map((symbol) => {
      const origin = originOf(compiled, symbol), declaration = origin.declarations?.[0];
      return [symbol.name, declaration ? `${describe(staged, declaration.getSourceFile().fileName)}#${origin.name}` : "unknown"] as const;
    }));
  }
  if ("forwards" in query) {
    const source = sourceOf(compiled, staged, filePath(query.forwards.file, args));
    const rows = source.statements.flatMap((statement) => {
      if (!ts.isExportDeclaration(statement) || !statement.moduleSpecifier || !ts.isStringLiteralLike(statement.moduleSpecifier)) return [];
      const resolved = ts.resolveModuleName(statement.moduleSpecifier.text, source.fileName, compiled.options, ts.sys).resolvedModule;
      const names = statement.exportClause && ts.isNamedExports(statement.exportClause) ? statement.exportClause.elements.map((element) => (element.propertyName ?? element.name).text) : [];
      return [{ target: resolved ? describe(staged, resolved.resolvedFileName) : `unresolved:${statement.moduleSpecifier.text}`, typeOnly: statement.isTypeOnly,
        star: !statement.exportClause, named: sorted(names), line: lineOf(compiled, statement) }];
    }).sort((a, b) => a.target < b.target ? -1 : a.target > b.target ? 1 : Number(a.line - b.line));
    return listPoint(rows.map(({ target, typeOnly, star, named }) => recordPoint({ target, typeOnly, star, named: listPoint(named) })));
  }
  if ("imports" in query) {
    const source = sourceOf(compiled, staged, filePath(query.imports.file, args));
    const rows = source.statements.flatMap((statement) => {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteralLike(statement.moduleSpecifier)) return [];
      const resolved = ts.resolveModuleName(statement.moduleSpecifier.text, source.fileName, compiled.options, ts.sys).resolvedModule;
      return [{ target: resolved ? describe(staged, resolved.resolvedFileName) : `unresolved:${statement.moduleSpecifier.text}`, typeOnly: isTypeOnlyStatement(compiled, statement) }];
    }).sort((a, b) => a.target < b.target ? -1 : a.target > b.target ? 1 : 0);
    return listPoint(rows.map(({ target, typeOnly }) => recordPoint({ target, typeOnly })));
  }
  if ("programFiles" in query) {
    return setPoint(compiled.program.getSourceFiles().filter((file) => ownFile(staged, file.fileName)).map((file) => describe(staged, file.fileName)));
  }
  if ("diagnostics" in query) {
    // Only the files of the staged project are judged; diagnostics inside packages that the project links to are theirs.
    const own = (file: any) => !file || ownFile(staged, file.fileName);
    const rows = ts.getPreEmitDiagnostics(compiled.program).filter((diagnostic) => own(diagnostic.file)).map((diagnostic) => recordPoint({ file: diagnostic.file ? describe(staged, diagnostic.file.fileName) : "",
      line: diagnostic.file && diagnostic.start !== undefined ? BigInt(diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1) : 0n, code: BigInt(diagnostic.code) }));
    if (rows.length > maxFacts) throw new OracleError("The project has too many diagnostics");
    return setPoint(rows);
  }
  if ("calls" in query) return callFacts(compiled, staged, query.calls);
  if ("memberCalls" in query) return memberCallFacts(compiled, staged, query.memberCalls);
  return recordPoint(Object.fromEntries(Object.entries(query.record).map(([name, inner]) => [name, answer(compiled, staged, inner, args)])));
}

/** Observe facts about the project that the case describes. The point is exactly what the compiler reports; nothing is judged here. */
export function typescriptFacts(options: TypeScriptFactsOptions): PointObserver {
  only(options, "TypeScript facts", ["id", "version", "files", "query"], ["modules", "options", "include", "typescript", "inputs", "maxFiles", "maxBytes"]);
  text(options.id, "id"); text(options.version, "version");
  checkWorkspace(options);
  checkQuery(options.query, "query");
  return {
    id: `unvibe-typescript-facts/${options.id}`, version: `1:${options.version}`, target: "source", inputs: trackedInputs(options, queryModules(options.query)),
    settings: JSON.parse(JSON.stringify({ files: options.files, modules: options.modules ?? null, options: options.options ?? null, include: options.include ?? null,
      compiler: compilerIdentity(options), maxFiles: options.maxFiles ?? null, maxBytes: options.maxBytes ?? null, query: options.query })),
    async observe(request, args) {
      const loaded = loadCompiler(options, request.projectRoot);
      const { staged, clean } = await stage(options, request, args);
      try { return answer(program(loaded, staged), staged, options.query, args); }
      finally { await clean(); }
    },
  };
}

// ---- A data-only call session on the tracked module -------------------------------------------------------------------------------------------

export type CallArgument = Json | Readonly<{ workspace: string }> | Ref | Readonly<{ ref: string }> | Readonly<{ record: Readonly<Record<string, CallArgument>> }> | Readonly<{ list: readonly CallArgument[] }>
  | Readonly<{ stub: Readonly<{ returns: Json } | { echo: number }> }>;
export type CallStep = Readonly<{ call: string | { ref: string; method: string }; args?: readonly CallArgument[]; as?: string }>;
export type CallSessionOptions = TypeScriptWorkspace & Readonly<{
  id: string; version: string;
  /** Calls run in order on the exports of the tracked module; the last one decides the outcome. */
  steps: readonly CallStep[];
  /** With `result`, the observation also holds `result`: the JSON text of what the last step returned (empty when it returned nothing). */
  result?: boolean;
  /** A thrown message is classified by the first matching pattern, in order; no match is `unclassified`. */
  classes?: readonly Readonly<{ name: string; pattern: string }>[];
}>;

function checkCallArgument(value: unknown, what: string, names: ReadonlySet<string>, depth = 0): void {
  if (depth > 6) throw new TypeError(`${what} is nested too deeply`);
  if (isObject(value)) {
    const keys = Object.keys(value);
    if (keys.length === 1 && keys[0] === "workspace") { fixtureParts(String(value.workspace)); return; }
    if (keys.length === 1 && keys[0] === "arg") { integer(value.arg, `${what}.arg`); return; }
    if (keys.length === 1 && keys[0] === "field") { checkRef(value, what); return; }
    if (keys.length === 1 && keys[0] === "ref") { if (typeof value.ref !== "string" || !names.has(value.ref)) throw new TypeError(`${what} refers to an unknown result`); return; }
    if (keys.length === 1 && keys[0] === "record") { if (!isObject(value.record)) throw new TypeError(`${what}.record must be an object`); for (const [key, item] of Object.entries(value.record)) checkCallArgument(item, `${what}.${key}`, names, depth + 1); return; }
    if (keys.length === 1 && keys[0] === "list") { if (!Array.isArray(value.list)) throw new TypeError(`${what}.list must be a list`); value.list.forEach((item, index) => checkCallArgument(item, `${what}[${index}]`, names, depth + 1)); return; }
    if (keys.length === 1 && keys[0] === "stub") {
      const stub = value.stub;
      if (!isObject(stub) || Object.keys(stub).length !== 1) throw new TypeError(`${what}.stub must state returns or echo`);
      if ("returns" in stub) plainJson(stub.returns, `${what}.stub.returns`);
      else if ("echo" in stub) { if (!Number.isSafeInteger(stub.echo) || (stub.echo as number) < 0 || (stub.echo as number) > 8) throw new TypeError(`${what}.stub.echo must be an argument index`); }
      else throw new TypeError(`${what}.stub must state returns or echo`);
      return;
    }
    throw new TypeError(`${what} is not a supported argument`);
  }
  plainJson(value, what);
}
type Wire = { lit: unknown } | { stub: { returns: unknown } | { echo: number } } | { ref: string } | { record: Record<string, Wire> } | { list: Wire[] };
/** Resolve everything that depends on the case in the parent, so that the child gets plain data and only result references remain. */
function wireValue(value: unknown, args: readonly Point[], workspace: string): Wire {
  if (!isObject(value)) return Array.isArray(value) ? { list: value.map((item) => wireValue(item, args, workspace)) } : { lit: value };
  if ("workspace" in value) return { lit: join(workspace, ...fixtureParts(String(value.workspace))) };
  if ("arg" in value || "field" in value) return { lit: argumentText(refPoint(value as Ref, args)) };
  if ("ref" in value) return { ref: String(value.ref) };
  if ("stub" in value) return { stub: value.stub as { returns: unknown } };
  if ("record" in value) return { record: Object.fromEntries(Object.entries(value.record as object).map(([key, item]) => [key, wireValue(item, args, workspace)])) };
  if ("list" in value) return { list: (value.list as unknown[]).map((item) => wireValue(item, args, workspace)) };
  return { lit: value };
}
const runnerPath = fileURLToPath(new URL(import.meta.url.endsWith(".ts") ? "./typescript-call-runner.ts" : "./typescript-call-runner.js", import.meta.url));
const catastrophic = /\([^)]*[+*][^)]*\)[+*{]/u;

/**
 * Call the tracked module's exports in a child process of the verifier, in order, with a deadline, in a staged workspace, and observe
 * `{ outcome, classes }`: `outcome` is `returned` or `threw`, and `classes` is the set of the names of every pattern that matches what was
 * thrown (its message and, for an assertion error, its `actual`), `{unclassified}` when none does and `{accepted}` when nothing was thrown.
 * Each observation has a fresh process, so no module state survives it, and the child is killed with its process group at the deadline. The
 * child runs the project's code with the verifier's access and environment: use it only for trusted subjects. A missing export or method, an
 * unloadable module or an exceeded deadline is never a verdict.
 */
export function callSession(options: CallSessionOptions): PointObserver {
  only(options, "A call session", ["id", "version", "files", "steps"], ["modules", "options", "include", "typescript", "inputs", "maxFiles", "maxBytes", "timeoutMs", "classes", "result"]);
  text(options.id, "id"); text(options.version, "version");
  checkWorkspace(options);
  if (options.result !== undefined && typeof options.result !== "boolean") throw new TypeError("result must be true or false");
  if (!Array.isArray(options.steps) || !options.steps.length || options.steps.length > 16) throw new TypeError("A call session has 1 to 16 steps");
  const names = new Set<string>();
  for (const [index, step] of options.steps.entries()) {
    const item = only(step, `steps[${index}]`, ["call"], ["args", "as"]);
    if (typeof item.call === "string") text(item.call, `steps[${index}].call`);
    else { const target = only(item.call, `steps[${index}].call`, ["ref", "method"]); if (typeof target.ref !== "string" || !names.has(target.ref)) throw new TypeError(`steps[${index}].call refers to an unknown result`); text(target.method, `steps[${index}].call.method`); }
    if (item.args !== undefined && (!Array.isArray(item.args) || item.args.length > 8)) throw new TypeError(`steps[${index}].args must be a short list`);
    (item.args as readonly unknown[] | undefined)?.forEach((argument, position) => checkCallArgument(argument, `steps[${index}].args[${position}]`, names));
    if (item.as !== undefined) { text(item.as, `steps[${index}].as`); names.add(item.as as string); }
  }
  const classes = (options.classes ?? []).map(({ name, pattern }, index) => {
    text(name, `classes[${index}].name`);
    if (typeof pattern !== "string" || !pattern || pattern.length > 200 || catastrophic.test(pattern)) throw new TypeError(`classes[${index}].pattern must be a short pattern without nested quantifiers`);
    return { name, expression: new RegExp(pattern, "u") };
  });
  return {
    id: `unvibe-typescript-call/${options.id}`, version: `1:${options.version}`, target: "source", inputs: trackedInputs(options),
    settings: JSON.parse(JSON.stringify({ files: options.files, modules: options.modules ?? null, options: options.options ?? null, include: options.include ?? null,
      compiler: compilerIdentity(options), maxFiles: options.maxFiles ?? null, maxBytes: options.maxBytes ?? null, timeoutMs: options.timeoutMs ?? null, result: options.result ?? false, steps: options.steps, classes: options.classes ?? [] })),
    async observe(request, args) {
      if (request.subject?.kind !== "source" || request.subject.files.length !== 1) throw new OracleError("A call session needs exactly one tracked source module");
      const project = await realpath(request.projectRoot);
      const file = await realpath(join(project, request.subject.files[0]));
      if (!within(project, file)) throw new OracleError("The tracked module is outside the project");
      const { staged, clean } = await stage(options, request, args);
      try {
        const steps = options.steps.map((step) => ({ call: step.call, as: step.as, args: (step.args ?? []).map((argument) => wireValue(argument, args, staged.workspace)) }));
        let report: { outcome?: string; message?: string; actual?: string; setup?: string; result?: string };
        try {
          const run = await invoke(process.execPath, [runnerPath], staged.workspace, options.timeoutMs ?? 15_000, 1024 * 1024, JSON.stringify({ file, steps }));
          const line = run.stdout.split("\n").filter(Boolean).at(-1);
          if (run.status !== 0 || !line) throw new OracleError("The call session did not report a result");
          report = JSON.parse(line) as typeof report;
        } catch (error) {
          if (error instanceof OracleError) throw error;
          throw new OracleError("The call session did not finish within its limits", { cause: error });
        }
        if (report.setup !== undefined) throw new OracleError(report.setup);
        const extra = options.result ? { result: report.result ?? "" } : {};
        if (report.outcome === "returned") return recordPoint({ outcome: "returned", classes: setPoint(["accepted"]), ...extra });
        const message = `${report.message ?? ""}\n${report.actual ?? ""}`.slice(0, 4000);
        const matched = classes.filter(({ expression }) => expression.test(message)).map(({ name }) => name);
        return recordPoint({ outcome: "threw", classes: setPoint(matched.length ? matched : ["unclassified"]), ...(options.result ? { result: "" } : {}) });
      } finally { await clean(); }
    },
  };
}

void [RecordPoint, scalar, scalarPoint];
export type { Ref, Scalar };
