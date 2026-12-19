import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import type { ObligationBinding } from "./obligations.ts";
import type { VerificationAdapter } from "./verification-plan.ts";

export type OxlintBindingOptions = Readonly<{ config: string; files: readonly string[] }> & (
  Readonly<{ rule: string; rules?: never }> | Readonly<{ rules: readonly string[]; rule?: never }>
);
export type OxlintAdapterOptions = Readonly<{ executable: string }>;
export type OxlintFixtureDiagnostic = Readonly<{ file: string; rule: string }>;
export type OxlintWorkflowOptions = OxlintAdapterOptions & OxlintBindingOptions & Readonly<{
  id: string;
  inputs?: readonly string[];
}> & (
  Readonly<{ mode?: "source"; expected?: never }> |
  Readonly<{ mode: "rule-contract"; expected: readonly OxlintFixtureDiagnostic[] }>
);

const supportedVersion = "1.98.0";
const rules = new Map([["no-debugger", "eslint(no-debugger)"], ["no-restricted-imports", "eslint(no-restricted-imports)"]]);
const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const requireEvidence: (condition: unknown, message: string) => asserts condition = (condition, message) => {
  if (!condition) throw new Error(message);
};

function invoke(executable: string, cwd: string, args: string[], admitViolation = false): Promise<{ stdout: string; status: number }> {
  return new Promise((accept, reject) => {
    execFile(executable, args, { cwd, timeout: 30_000, maxBuffer: 4 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
      if (error && (!admitViolation || error.code !== 1 || error.killed || error.signal)) return reject(error);
      if (stderr.trim()) return reject(new Error(`Oxlint reported a tool diagnostic on stderr: ${stderr.trim()}`));
      accept({ stdout, status: error ? 1 : 0 });
    });
  });
}

async function canonicalFile(root: string, path: unknown): Promise<string> {
  requireEvidence(typeof path === "string" && path.length > 0 && !isAbsolute(path) && !/[\\\r\n\0]/.test(path),
    "Oxlint requires an explicit project-relative file path");
  const absolute = resolve(root, path);
  const canonical = await realpath(absolute);
  const name = relative(root, canonical);
  requireEvidence(canonical === absolute && name && !isAbsolute(name) && name !== ".." && !name.startsWith(`..${sep}`) &&
    name.split(sep).join("/") === path && (await stat(canonical)).isFile(), `Not a canonical project file: ${path}`);
  return canonical;
}

function severity(setting: unknown): unknown {
  return Array.isArray(setting) ? setting[0] : setting;
}

/** Use a caller-selected executable already installed by the target project. */
export function createOxlintAdapter({ executable }: OxlintAdapterOptions): VerificationAdapter {
  if (typeof executable !== "string" || !isAbsolute(executable)) throw new TypeError("Supply the absolute path to the project's Oxlint executable");
  return async (options, { projectRoot }) => {
    requireEvidence(record(options) && Object.keys(options).every((key) => ["config", "rule", "rules", "files"].includes(key)) &&
      typeof options.config === "string" && options.config.endsWith(".json") &&
      Array.isArray(options.files) && options.files.length > 0, "Oxlint requires a JSON config, selected rules and a nonempty file list");
    const { config } = options;
    const selected: unknown[] = typeof options.rule === "string" && options.rules === undefined ? [options.rule]
      : options.rule === undefined && Array.isArray(options.rules) ? options.rules : [];
    requireEvidence(selected.length > 0 && new Set(selected).size === selected.length &&
      selected.every((rule): rule is string => typeof rule === "string" && rules.has(rule)), "Unsupported or duplicate Oxlint rules");
    const byCode = new Map(selected.map((rule) => [rules.get(rule), rule]));
    const root = await realpath(projectRoot);
    const configPath = await canonicalFile(root, config);
    const configSource = await readFile(configPath, "utf8");
    const settings: unknown = JSON.parse(configSource);
    requireEvidence(record(settings) && Object.keys(settings).every((key) => ["categories", "rules", "ignorePatterns"].includes(key)) &&
      record(settings.categories) && Object.keys(settings.categories).length === 1 && settings.categories.correctness === "off" &&
      record(settings.rules) && Object.keys(settings.rules).length === selected.length,
      "Oxlint verification config must disable default correctness rules and enable exactly the selected rules");
    for (const rule of selected) {
      const setting = settings.rules[rule];
      requireEvidence(severity(setting) === "error", `Oxlint rule ${rule} must be an error`);
      if (rule === "no-debugger") requireEvidence(setting === "error", "no-debugger takes no options");
      else requireEvidence(Array.isArray(setting) && setting.length === 2 && record(setting[1]) &&
        Object.keys(setting[1]).length === 1 && Array.isArray(setting[1].paths) && setting[1].paths.length > 0 &&
        setting[1].paths.every((item: unknown) => typeof item === "string" && item.length > 0),
        "no-restricted-imports requires a nonempty paths list of literal import specifiers");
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
    const version = (await invoke(executable, root, ["--version"])).stdout.trim();
    requireEvidence(version === `Version: ${supportedVersion}`, `Unsupported Oxlint version; expected ${supportedVersion}, received ${version}`);
    const base = ["--config", configPath, "--disable-nested-config"];
    const printed: unknown = JSON.parse((await invoke(executable, root, [...base, "--print-config"])).stdout);
    const active = record(printed) && printed.rules;
    requireEvidence(record(active) && Object.keys(active).length === selected.length &&
      selected.every((rule) => severity(active[rule]) === "deny"), "Could not confirm exactly the selected Oxlint rules are active");
    const paths = files.map((path) => `./${path}`);
    const listed = (await invoke(executable, root, [...base, "--debug=files", "--", ...paths])).stdout
      .split(/\r?\n/).filter(Boolean).map((path) => path.split(sep).join("/").replace(/^\.\//, "")).sort();
    requireEvidence(JSON.stringify(listed) === JSON.stringify(files), "Oxlint did not select exactly the expected files (check ignores and file support)");
    const run = await invoke(executable, root, [...base, "--format", "json", "--", ...paths], true);
    const result: unknown = JSON.parse(run.stdout);
    requireEvidence(record(result) && result.number_of_files === files.length && result.number_of_rules === selected.length &&
      Array.isArray(result.diagnostics), "Oxlint run did not confirm the expected file and rule counts");
    const diagnostics = result.diagnostics.map((diagnostic: unknown) => {
      requireEvidence(record(diagnostic) && typeof diagnostic.code === "string" && byCode.has(diagnostic.code) && diagnostic.severity === "error" &&
        typeof diagnostic.filename === "string" && typeof diagnostic.message === "string", "Unexpected Oxlint diagnostic (including parse errors)");
      const file = diagnostic.filename.split(sep).join("/").replace(/^\.\//, "");
      requireEvidence(files.includes(file), "Oxlint reported a diagnostic outside the selected files");
      return { file, rule: byCode.get(diagnostic.code)!, message: diagnostic.message, labels: diagnostic.labels };
    });
    requireEvidence(run.status === (diagnostics.length ? 1 : 0), "Oxlint exit status disagreed with its diagnostics");
    return { status: diagnostics.length ? "violation" : "passed", evidence: {
      version: supportedVersion, config, configSha256: createHash("sha256").update(configSource).digest("hex"),
      ...(typeof options.rule === "string" ? { rule: options.rule } : { rules: selected }), files, diagnostics,
    } };
  };
}

/** Bind source lint or a rule contract with both clean and intentionally violating fixtures. */
export function bindOxlint(options: OxlintWorkflowOptions): ObligationBinding {
  const { id, executable, config, inputs = [], files, mode = "source" } = options;
  const selected = new Set(options.rules ?? [options.rule]);
  const signature = ({ file, rule }: OxlintFixtureDiagnostic) => JSON.stringify([file, rule]);
  const expected = (options.expected ?? []).map(signature).sort();
  if (mode === "rule-contract" && (!options.expected?.length ||
      options.expected.some(({ file, rule }) => !files.includes(file) || !selected.has(rule)) ||
      !files.some((file) => !options.expected!.some((entry) => entry.file === file)))) {
    throw new TypeError("A rule contract needs a clean fixture and expected diagnostics for selected files and rules");
  }
  const adapter = createOxlintAdapter({ executable });
  const selection = options.rule === undefined ? { config, files: [...files], rules: [...options.rules] } : { config, files: [...files], rule: options.rule };
  return { id, files: [...new Set([config, ...files, ...inputs])], selection: {
    method: "oxlint", version: supportedVersion, mode, config, rules: [...selected].map(String).sort(), files: [...files].sort(),
    expected: expected.map((entry) => JSON.parse(entry) as [string, string]),
  }, async run(context) {
    try {
      const result = await adapter(selection, context);
      if (mode === "source" || result.status === "inconclusive") return result.status;
      const actual = (result.evidence.diagnostics as OxlintFixtureDiagnostic[]).map(signature).sort();
      return JSON.stringify(actual) === JSON.stringify(expected) ? "passed" : "violation";
    } catch { return "inconclusive"; }
  } };
}
