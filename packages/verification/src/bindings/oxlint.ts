import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { tmpdir } from "node:os";
import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { parseSync } from "oxc-parser";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { parseStrictJson } from "../core/strict-json.ts";
import { expandTrackedPaths } from "../core/tracked-paths.ts";
import { resolveStaticClaim } from "../refinement/static-claim.ts";
import type { Verifier, VerifierResult } from "../refinement/verifier-kernel.ts";

/**
 * Verification mode (default): a dedicated JSON config enabling exactly the selected rules, limited to
 * `no-debugger` and `no-restricted-imports`. Project mode: the project's own Oxlint configuration in any format
 * Oxlint accepts, including TypeScript configs and JS plugins; the rules are the configuration's active rules,
 * optionally asserted by name, and `files` may be globs.
 */
export type OxlintBindingOptions = Readonly<{ config: string; files: readonly string[] }> & (
  Readonly<{ project?: false; rule: string; rules?: never }> |
  Readonly<{ project?: false; rules: readonly string[]; rule?: never }> |
  Readonly<{ project: true; rules?: readonly string[]; rule?: never }>
);
export type OxlintFixtureDiagnostic = Readonly<{ file: string; rule: string }>;
export type OxlintWorkflowOptions = Readonly<{ executable: string }> & OxlintBindingOptions & Readonly<{
  id: string;
  /** Extra tracked inputs, such as plugin sources a project configuration loads. */
  inputs?: readonly string[];
  /** Implementation files the lint run covers; defaults to the relation's subject. */
  subject?: readonly string[];
}> & (
  Readonly<{ mode?: "source"; expected?: never }> |
  Readonly<{ mode: "rule-contract"; expected: readonly OxlintFixtureDiagnostic[] }>
);

export const supportedVersion = "1.98.0";
const rules = new Map([["no-debugger", "eslint(no-debugger)"], ["no-restricted-imports", "eslint(no-restricted-imports)"]]);
const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const requireEvidence: (condition: unknown, message: string) => asserts condition = (condition, message) => {
  if (!condition) throw new Error(message);
};

function invoke(executable: string, cwd: string, args: string[], admitViolation = false, timeout = 30_000): Promise<{ stdout: string; status: number }> {
  return new Promise((accept, reject) => {
    execFile(executable, args, { cwd, timeout, killSignal: "SIGKILL", maxBuffer: 4 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
      if (error && (!admitViolation || error.code !== 1 || error.killed || error.signal)) return reject(error);
      if (stderr.trim()) return reject(new Error(`Oxlint reported a tool diagnostic on stderr: ${stderr.trim()}`));
      accept({ stdout, status: error ? 1 : 0 });
    });
  });
}

export async function canonicalFile(root: string, path: unknown): Promise<string> {
  requireEvidence(typeof path === "string" && path.length > 0 && !isAbsolute(path) && !/[\\\r\n\0]/.test(path),
    "Oxlint requires an explicit project-relative file path");
  const absolute = resolve(root, path);
  const canonical = await realpath(absolute);
  const name = relative(root, canonical);
  requireEvidence(canonical === absolute && name && !isAbsolute(name) && name !== ".." && !name.startsWith(`..${sep}`) &&
    name.split(sep).join("/") === path && (await stat(canonical)).isFile(), `Not a canonical project file: ${path}`);
  return canonical;
}

const canonicalJson = (value: unknown): string => JSON.stringify(value, (_key, item: unknown) => record(item)
  ? Object.fromEntries(Object.keys(item).sort().map((name) => [name, item[name]])) : item);

function severity(setting: unknown): unknown {
  return Array.isArray(setting) ? setting[0] : setting;
}

/** `plugin/rule` in a configuration reports as `plugin(rule)`; an unprefixed rule is a core `eslint(rule)` rule. */
function diagnosticCode(rule: string): string {
  const parts = rule.split("/");
  requireEvidence(parts.length <= 2 && parts.every(Boolean), `Unsupported Oxlint rule name: ${rule}`);
  return parts.length === 2 ? `${parts[0]}(${parts[1]})` : `eslint(${rule})`;
}

type LintDiagnostic = OxlintFixtureDiagnostic & Readonly<{message:string}>;
type LintEvidence = Readonly<Record<string, unknown> & { diagnostics: readonly LintDiagnostic[] }>;
type LintContext = Readonly<{ projectRoot: string; isolated?: boolean }>;
type Verification = Readonly<{ status: "passed" | "violation"; evidence: LintEvidence }>;

/** Collect diagnostics from the caller-selected Oxlint executable. Anything unconfirmed throws. */
export function oxlintObservation(executable: string, beforeInvoke?: () => Promise<void>, toolTimeoutMs = 30_000): (options: unknown, context: LintContext) => Promise<LintEvidence> {
  if (typeof executable !== "string" || !isAbsolute(executable)) throw new TypeError("Supply the absolute path to the project's Oxlint executable");
  return async (options, { projectRoot, isolated }) => {
    requireEvidence(record(options) && Object.keys(options).every((key) => ["config", "rule", "rules", "files", "project", "ruleOptions"].includes(key)) &&
      typeof options.config === "string" && Array.isArray(options.files) && options.files.length > 0 &&
      (options.project === undefined || options.project === true), "Oxlint requires a config, a nonempty file list and valid options");
    const project = options.project === true;
    const { config } = options;
    requireEvidence(project || config.endsWith(".json"), "Verification mode needs a JSON config; use project mode for the project's own configuration");
    let selected: string[] | undefined;
    if (options.rule !== undefined || options.rules !== undefined) {
      const named: unknown[] = typeof options.rule === "string" && options.rules === undefined ? [options.rule]
        : options.rule === undefined && Array.isArray(options.rules) ? options.rules : [];
      requireEvidence(named.length > 0 && new Set(named).size === named.length &&
        named.every((rule): rule is string => typeof rule === "string" && (project || rules.has(rule))), "Unsupported or duplicate Oxlint rules");
      selected = named as string[];
    }
    requireEvidence(project || selected, "Select the Oxlint rules to verify");
    const root = await realpath(projectRoot);
    const configPath = await canonicalFile(root, config);
    const configBytes = await readFile(configPath);
    let expectedRuleOptions: Record<string,unknown> | undefined;
    if (!project) {
      const expected = selected!;
      const settings: unknown = JSON.parse(configBytes.toString("utf8"));
      requireEvidence(record(settings) && Object.keys(settings).every((key) => ["categories", "rules", "ignorePatterns"].includes(key)) &&
        record(settings.categories) && Object.keys(settings.categories).length === 1 && settings.categories.correctness === "off" &&
        record(settings.rules) && Object.keys(settings.rules).length === expected.length,
        "Oxlint verification config must disable default correctness rules and enable exactly the selected rules");
      expectedRuleOptions = settings.rules;
      for (const rule of expected) {
        const setting = settings.rules[rule];
        requireEvidence(severity(setting) === "error", `Oxlint rule ${rule} must be an error`);
        if (rule === "no-debugger") requireEvidence(setting === "error", "no-debugger takes no options");
        else requireEvidence(Array.isArray(setting) && setting.length === 2 && record(setting[1]) &&
          Object.keys(setting[1]).length === 1 && Array.isArray(setting[1].paths) && setting[1].paths.length > 0 &&
          setting[1].paths.every((item: unknown) => typeof item === "string" && item.length > 0),
          "no-restricted-imports requires a nonempty paths list of literal import specifiers");
      }
    }
    const requested: string[] = [];
    for (const path of options.files) {
      const absolute = await canonicalFile(root, path);
      requireEvidence(typeof path === "string" && /\.(?:[cm]?[jt]s|[jt]sx)$/.test(path), "Oxlint verification requires JS/TS source files");
      // Conservative: refuse directive spellings even inside strings. They are not reviewed exceptions in this adapter.
      const source = await readFile(absolute, "utf8");
      requireEvidence(!/\b(?:eslint|oxlint)-(?:disable|enable)\b|\beslint\s+[^\r\n]*\boff\b/i.test(source), `Possible inline lint override in ${path}`);
      requested.push(path);
    }
    const files = [...new Set(requested)].sort();
    requireEvidence(files.length === requested.length, "Duplicate Oxlint source files");
    async function launch(args:string[], admitViolation=false) {
      await beforeInvoke?.();
      return invoke(executable,root,args,admitViolation,toolTimeoutMs);
    }
    const version = (await launch(["--version"])).stdout.trim();
    requireEvidence(version === `Version: ${supportedVersion}`, `Unsupported Oxlint version; expected ${supportedVersion}, received ${version}`);
    const base = ["--config", configPath, "--disable-nested-config"];
    const lintArgs = isolated ? [...base,"--no-ignore"] : base;
    const printed = parseStrictJson((await launch([...lintArgs, "--print-config"])).stdout);
    const active = record(printed) && record(printed.rules) ? printed.rules : undefined;
    requireEvidence(active, "Could not read the effective Oxlint rules");
    const effective = Object.entries(active).filter(([, setting]) => severity(setting) !== "allow");
    requireEvidence(effective.length > 0 && effective.every(([, setting]) => severity(setting) === "deny"), "Only error-level Oxlint rules can be verified");
    const keys = effective.map(([key]) => key).sort();
    requireEvidence(selected === undefined || JSON.stringify(keys) === JSON.stringify([...selected].sort()), "Could not confirm exactly the selected Oxlint rules are active");
    if (expectedRuleOptions) for (const [key,setting] of effective) {
      const configured = expectedRuleOptions[key];
      requireEvidence(Array.isArray(configured) ? Array.isArray(setting) && setting.length === 2 &&
        JSON.stringify(setting[1]) === JSON.stringify(configured[1]) : setting === "deny", "Oxlint did not confirm the expected rule options");
    }
    // Exact effective options of a generated configuration: a rule given no options has none, and a rule given options has exactly those.
    const stated = options.ruleOptions;
    requireEvidence(stated === undefined || (project && record(stated) && Object.keys(stated).every((key) => keys.includes(key))), "Rule options need project mode and selected rules");
    if (record(stated)) for (const [key, setting] of effective) {
      const expectedOption = stated[key];
      requireEvidence(expectedOption === undefined ? !Array.isArray(setting) || setting.length === 1
        : Array.isArray(setting) && setting.length === 2 && canonicalJson(setting[1]) === canonicalJson(expectedOption), `Oxlint did not confirm the effective options of ${key}`);
    }
    const byCode = new Map(keys.map((key) => [project ? diagnosticCode(key) : rules.get(key), key]));
    const paths = files.map((path) => `./${path}`);
    const listed = (await launch([...lintArgs, "--debug=files", "--", ...paths])).stdout
      .split(/\r?\n/).filter(Boolean).map((path) => path.split(sep).join("/").replace(/^\.\//, "")).sort();
    requireEvidence(JSON.stringify(listed) === JSON.stringify(files), "Oxlint did not select exactly the expected files (check ignores and file support)");
    const run = await launch([...lintArgs, "--format", "json", "--", ...paths], true);
    const result = parseStrictJson(run.stdout);
    requireEvidence(record(result) && result.number_of_files === files.length && result.number_of_rules === keys.length &&
      Array.isArray(result.diagnostics), "Oxlint run did not confirm the expected file and rule counts");
    const diagnostics = result.diagnostics.map((diagnostic: unknown) => {
      requireEvidence(record(diagnostic) && typeof diagnostic.code === "string" && byCode.has(diagnostic.code) && diagnostic.severity === "error" &&
        typeof diagnostic.filename === "string" && typeof diagnostic.message === "string" && diagnostic.message.trim().length > 0, "Unexpected Oxlint diagnostic (including parse errors)");
      const file = diagnostic.filename.split(sep).join("/").replace(/^\.\//, "");
      requireEvidence(files.includes(file), "Oxlint reported a diagnostic outside the selected files");
      return { file, rule: byCode.get(diagnostic.code)!, message: diagnostic.message, labels: diagnostic.labels };
    });
    requireEvidence(run.status === (diagnostics.length ? 1 : 0), "Oxlint exit status disagreed with its diagnostics");
    return {
      version: supportedVersion, config, configSha256: createHash("sha256").update(configBytes).digest("hex"), project,
      ...(typeof options.rule === "string" ? { rule: options.rule } : { rules: keys }), files, diagnostics,
    };
  };
}

/** Preserve the standalone rule-verifier result over the same diagnostic observation. */
export function oxlintVerifier(executable: string, beforeInvoke?: () => Promise<void>, toolTimeoutMs = 30_000):
    (options: unknown, context: LintContext) => Promise<Verification> {
  const observe = oxlintObservation(executable, beforeInvoke, toolTimeoutMs);
  return async (options, context) => {
    const evidence = await observe(options, context);
    return { status: evidence.diagnostics.length ? "violation" : "passed", evidence };
  };
}

/** The selected executable's resolved path, mode and content digest, or null when it is not an available regular file. */
export async function launcherOf(executable: string) {
  try {
    const path = await realpath(executable);
    const info = await stat(path);
    if (!info.isFile()) return null;
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(path)) hash.update(chunk);
    return { path, mode: info.mode & 0o777, digest: hash.digest("hex") };
  } catch (error) {
    if (["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) return null;
    throw error;
  }
}

/** Run only lint rules derived from the selected .uv claim on its bound files. */
export function oxlint({executable}:Readonly<{executable:string}>):Verifier {
  if (!isAbsolute(executable)) throw new TypeError("Supply the absolute path to the project's Oxlint executable");
  const adapter = Object.freeze({id:"unvibe-oxlint",version:`3:${supportedVersion}`});
  const launcher = () => launcherOf(executable);
  const digest=(bytes:Buffer)=>createHash("sha256").update(bytes).digest("hex");
  return {
    descriptor:{...adapter,settings:{executable},inputs:[],capabilities:[{target:"source",bases:["static"]}]},
    async snapshotInputs({projectRoot,subject}) {
      const root=await realpath(projectRoot);
      const files=await Promise.all((subject?.files ?? []).map(async(file)=>[file,digest(await readFile(await canonicalFile(root,file)))]));
      return {files,launcher:await launcher()};
    },
    async verify(request):Promise<VerifierResult> {
      const claim=resolveStaticClaim(request), {subject}=request;
      if (claim?.kind !== "forbid-construct" || subject?.kind !== "source" || !subject.files.length) {
        return {verdict:"inconclusive",basis:"none",reason:"Unsupported lint claim or empty source selection"};
      }
      const rule=claim.construct === "debugger" ? "no-debugger" : "no-restricted-imports";
      const settings = {categories:{correctness:"off"},rules:{[rule]:claim.construct === "debugger" ? "error" : ["error",{paths:[claim.specifier]}]}};
      let work:string|undefined;
      try {
        const root=await realpath(request.projectRoot);
        work=await mkdtemp(resolve(tmpdir(),"uv-oxlint-"));
        const config=".unvibe-derived-oxlint.json";
        await writeFile(resolve(work,config),JSON.stringify(settings),{flag:"wx"});
        const files:string[][]=[];
        let unsupported:string|undefined;
        for (const file of subject.files) {
          const bytes=await readFile(await canonicalFile(root,file));
          files.push([file,digest(bytes)]);
          if (claim.construct === "import") {
            const parsed=parseSync(file,bytes.toString("utf8"));
            // Only ordinary static ECMAScript imports are mapped by this claim.
            if (parsed.errors.length || parsed.module.dynamicImports.length || parsed.program.body.some((node)=>
              node.type === "TSImportEqualsDeclaration" || ((node.type === "ExportNamedDeclaration" || node.type === "ExportAllDeclaration") && node.source))) {
              unsupported ??= `Unsupported import syntax in ${file}`;
            }
          }
          const target=resolve(work,file);
          await mkdir(dirname(target),{recursive:true});
          await writeFile(target,bytes,{flag:"wx"});
        }
        const selected=await launcher();
        request.confirmInputs?.({files,launcher:selected});
        if (unsupported || !selected) return {verdict:"inconclusive",basis:"none",reason:unsupported ?? "Oxlint executable is unavailable"};
        const run=oxlintVerifier(selected.path,async()=>{
          const actual=await launcher();
          request.confirmInputs?.({files,launcher:actual});
          if (JSON.stringify(actual) !== JSON.stringify(selected)) throw new Error("Oxlint executable changed");
        });
        const checked=await run({config,rule,files:subject.files},{projectRoot:work,isolated:true});
        request.confirmInputs?.({files,launcher:await launcher()});
        const diagnostics=checked.evidence.diagnostics.map(({file,rule,message})=>({file,rule,message}));
        return {verdict:checked.status === "passed" ? "passed" : "refuted",basis:"static",detail:{adapter,toolVersion:supportedVersion,
          files:[...subject.files],rule,diagnostics}};
      } catch {
        return {verdict:"inconclusive",basis:"none",reason:"Oxlint did not confirm the derived rule and complete source coverage"};
      } finally { if (work) await rm(work,{recursive:true,force:true}); }
    },
  };
}

/** Bind source lint or a rule contract with both clean and intentionally violating fixtures. */
export function bindOxlint(options: OxlintWorkflowOptions) {
  const { id, executable, config, inputs = [], files, mode = "source", subject } = options;
  const project = options.project === true;
  const selected = new Set<string>(options.rules ?? (options.rule === undefined ? [] : [options.rule]));
  const signature = ({ file, rule }: OxlintFixtureDiagnostic) => JSON.stringify([file, rule]);
  const expected = (options.expected ?? []).map(signature).sort();
  if (mode === "rule-contract" && (!options.expected?.length ||
      options.expected.some(({ file, rule }) => (!project && !files.includes(file)) || (selected.size > 0 && !selected.has(rule))) ||
      (!project && !files.some((file) => !options.expected!.some((entry) => entry.file === file))))) {
    throw new TypeError("A rule contract needs a clean fixture and expected diagnostics for selected files and rules");
  }
  const adapter = oxlintVerifier(executable);
  const selection = (list: readonly string[]) => ({ config, files: [...list], ...(project ? { project: true } : {}),
    ...(options.rule === undefined ? (options.rules ? { rules: [...options.rules] } : {}) : { rule: options.rule }) });
  return { id, files: [...new Set([config, ...files, ...inputs])], ...(subject ? { subject } : {}), selection: {
    method: "oxlint", version: supportedVersion, mode, project, config, rules: [...selected].sort(), files: [...files].sort(),
    expected: expected.map((entry) => JSON.parse(entry) as [string, string]),
  }, async run(context:Readonly<{projectRoot:string}>):Promise<"passed"|"violation"|"inconclusive"> {
    try {
      const list = project ? expandTrackedPaths(await realpath(context.projectRoot), files) : files;
      const result = await adapter(selection(list), context);
      if (mode === "source") return result.status;
      const actual = result.evidence.diagnostics.map(signature).sort();
      return JSON.stringify(actual) === JSON.stringify(expected) ? "passed" : "violation";
    } catch { return "inconclusive"; }
  } };
}
