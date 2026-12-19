import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import type { VerificationAdapter } from "./verification-plan.ts";

export type OxlintBindingOptions = Readonly<{ config: string; rule: string; files: readonly string[] }>;
export type OxlintAdapterOptions = Readonly<{ executable: string }>;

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
    requireEvidence(record(options) && Object.keys(options).every((key) => ["config", "rule", "files"].includes(key)) &&
      typeof options.config === "string" && options.config.endsWith(".json") && typeof options.rule === "string" &&
      Array.isArray(options.files) && options.files.length > 0, "Oxlint requires a JSON config, an exact rule and a nonempty file list");
    const { config, rule } = options;
    const code = rules.get(rule);
    requireEvidence(code, `Unsupported Oxlint rule: ${rule}`);
    const root = await realpath(projectRoot);
    const configPath = await canonicalFile(root, config);
    const configSource = await readFile(configPath, "utf8");
    const settings: unknown = JSON.parse(configSource);
    requireEvidence(record(settings) && Object.keys(settings).every((key) => ["categories", "rules", "ignorePatterns"].includes(key)) &&
      record(settings.categories) && Object.keys(settings.categories).length === 1 && settings.categories.correctness === "off" &&
      record(settings.rules) && Object.keys(settings.rules).length === 1 && severity(settings.rules[rule]) === "error",
      `Oxlint verification config must disable the default correctness category and enable only ${rule} as error`);
    const setting = settings.rules[rule];
    if (rule === "no-debugger") requireEvidence(setting === "error", "no-debugger takes no options");
    else {
      requireEvidence(Array.isArray(setting) && setting.length === 2 && record(setting[1]) &&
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
    requireEvidence(record(printed) && record(printed.rules) && Object.keys(printed.rules).length === 1 &&
      severity(printed.rules[rule]) === "deny", `Could not confirm Oxlint rule ${rule} is active`);
    const paths = files.map((path) => `./${path}`);
    const listed = (await invoke(executable, root, [...base, "--debug=files", "--", ...paths])).stdout
      .split(/\r?\n/).filter(Boolean).map((path) => path.split(sep).join("/").replace(/^\.\//, "")).sort();
    requireEvidence(JSON.stringify(listed) === JSON.stringify(files), "Oxlint did not select exactly the expected files (check ignores and file support)");
    const run = await invoke(executable, root, [...base, "--format", "json", "--", ...paths], true);
    const result: unknown = JSON.parse(run.stdout);
    requireEvidence(record(result) && result.number_of_files === files.length && result.number_of_rules === 1 &&
      Array.isArray(result.diagnostics), "Oxlint run did not confirm the expected file and rule counts");
    const diagnostics = result.diagnostics.map((diagnostic: unknown) => {
      requireEvidence(record(diagnostic) && diagnostic.code === code && diagnostic.severity === "error" &&
        typeof diagnostic.filename === "string" && typeof diagnostic.message === "string", "Unexpected Oxlint diagnostic (including parse errors)");
      const file = diagnostic.filename.split(sep).join("/").replace(/^\.\//, "");
      requireEvidence(files.includes(file), "Oxlint reported a diagnostic outside the selected files");
      return { file, message: diagnostic.message, labels: diagnostic.labels };
    });
    requireEvidence(run.status === (diagnostics.length ? 1 : 0), "Oxlint exit status disagreed with its diagnostics");
    return { status: diagnostics.length ? "violation" : "passed", evidence: {
      version: supportedVersion, config, configSha256: createHash("sha256").update(configSource).digest("hex"), rule, files, diagnostics,
    } };
  };
}
