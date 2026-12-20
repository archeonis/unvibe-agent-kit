import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { posix, resolve } from "node:path";
import { expandTrackedPaths } from "../core/tracked-paths.ts";

/** A `@unvibe-*` JSDoc annotation attached to one test call. */
export type VerificationAnnotation = Readonly<{
  file: string;
  line: number;
  /** An exact test name, or a regular expression source when the name is generated. */
  name?: string;
  pattern?: string;
  verifies: readonly string[];
  /** Explicit subject paths or globs; otherwise the project-local files the test file imports. */
  subject: readonly string[];
  observes?: string;
}>;

type Template = { end: number; quasis: string[]; dynamic: boolean };
type Lexed = { comments: { start: number; end: number; text: string }[]; imports: string[]; templates: Map<number, Template> };

const regexKeywords = new Set(["return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await"]);
const tags = new Set(["verifies", "subject", "observes"]);
const extensions = [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".json"];
const codeFile = /\.[cm]?[jt]sx?$/;

/** Find JSDoc comments, relative imports and template literals while skipping strings, regexes and templates. */
function lex(src: string): Lexed {
  const comments: Lexed["comments"] = [];
  const imports: string[] = [];
  const templates = new Map<number, Template>();
  const n = src.length;
  let i = 0;
  let prev = "";
  let prev2 = "";
  const push = (token: string) => { prev2 = prev; prev = token; };
  const regexAllowed = () => prev === "" || (prev.length === 1 && "(,=:[!&|?{};+-*%<>~^".includes(prev)) || regexKeywords.has(prev);

  function template(top: boolean): void {
    const start = i;
    i++;
    const quasis: string[] = [];
    let current = "";
    let dynamic = false;
    while (i < n) {
      const c = src[i];
      if (c === "\\") { current += src.slice(i, i + 2); i += 2; }
      else if (c === "`") { i++; quasis.push(current); break; }
      else if (c === "$" && src[i + 1] === "{") {
        dynamic = true;
        quasis.push(current);
        current = "";
        i += 2;
        const saved = [prev, prev2];
        prev = "";
        prev2 = "";
        run(true);
        [prev, prev2] = saved;
      } else { current += c; i++; }
    }
    if (top) templates.set(start, { end: i, quasis, dynamic });
  }

  function run(nested: boolean): void {
    let depth = 0;
    while (i < n) {
      const c = src[i];
      if (c === "/" && src[i + 1] === "/") { while (i < n && src[i] !== "\n") i++; continue; }
      if (c === "/" && src[i + 1] === "*") {
        const close = src.indexOf("*/", i + 2);
        const end = close < 0 ? n : close + 2;
        if (!nested && src.startsWith("/**", i)) comments.push({ start: i, end, text: src.slice(i, end) });
        i = end;
        continue;
      }
      if (c === '"' || c === "'") {
        const start = i;
        i++;
        while (i < n && src[i] !== c && src[i] !== "\n") i += src[i] === "\\" ? 2 : 1;
        i = Math.min(i + 1, n);
        if (!nested && (prev === "from" || prev === "import" || (prev === "(" && (prev2 === "require" || prev2 === "import")))) imports.push(src.slice(start + 1, i - 1));
        push("str");
        continue;
      }
      if (c === "`") { template(!nested); push("tpl"); continue; }
      if (c === "/") {
        let end = -1;
        if (regexAllowed()) {
          let j = i + 1;
          let inClass = false;
          while (j < n && src[j] !== "\n") {
            const d = src[j];
            if (d === "\\") j += 2;
            else {
              if (d === "[") inClass = true;
              else if (d === "]") inClass = false;
              else if (d === "/" && !inClass) { end = j + 1; break; }
              j++;
            }
          }
        }
        if (end >= 0) { while (end < n && /[a-z]/i.test(src[end])) end++; i = end; push("re"); }
        else { i++; push("/"); }
        continue;
      }
      if (/[A-Za-z_$]/.test(c)) { let j = i + 1; while (j < n && /[A-Za-z0-9_$]/.test(src[j])) j++; push(src.slice(i, j)); i = j; continue; }
      if (/[0-9]/.test(c)) { let j = i + 1; while (j < n && /[0-9A-Za-z_.]/.test(src[j])) j++; push("0"); i = j; continue; }
      if (nested) {
        if (c === "{") depth++;
        else if (c === "}") { if (depth === 0) { i++; return; } depth--; }
      }
      if (!/\s/.test(c)) push(c);
      i++;
    }
  }
  run(false);
  return { comments, imports, templates };
}

function unescape(raw: string): string {
  const simple: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", "0": "\0", "\n": "" };
  return raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])/g, (_match, escape: string) => {
    if (escape.length > 1) return String.fromCodePoint(Number.parseInt(escape.replace(/^[ux]\{?/, "").replace(/\}$/, ""), 16));
    return Object.hasOwn(simple, escape) ? simple[escape] : escape;
  });
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function parseTags(text: string, where: string): Map<string, string[]> {
  const found = new Map<string, string[]>();
  let current: { name: string; text: string } | undefined;
  const finish = () => {
    if (!current?.name.startsWith("unvibe-")) return;
    const name = current.name.slice("unvibe-".length);
    const value = current.text.trim();
    if (!tags.has(name)) throw new Error(`${where}: unknown annotation @${current.name}`);
    if (!value) throw new Error(`${where}: @${current.name} needs a value`);
    if (name !== "observes" && /\s/.test(value)) throw new Error(`${where}: @${current.name} takes a single token; repeat the tag for more`);
    found.set(name, [...(found.get(name) ?? []), value]);
  };
  for (const raw of text.replace(/^\/\*\*/, "").replace(/\*\/$/, "").split(/\r?\n/)) {
    const line = raw.replace(/^\s*\*? ?/, "");
    const tag = /^@(\S+)\s*(.*)$/.exec(line);
    if (tag) { finish(); current = { name: tag[1], text: tag[2] }; }
    else if (current) current = { ...current, text: `${current.text} ${line.trim()}` };
  }
  finish();
  return found;
}

function skipTrivia(src: string, from: number): number {
  let i = from;
  for (;;) {
    while (i < src.length && /\s/.test(src[i])) i++;
    if (src.startsWith("//", i)) { while (i < src.length && src[i] !== "\n") i++; }
    else if (src.startsWith("/*", i)) { const close = src.indexOf("*/", i + 2); if (close < 0) return src.length; i = close + 2; }
    else return i;
  }
}

function annotationsOf(file: string, src: string, lexed: Lexed): VerificationAnnotation[] {
  const result: VerificationAnnotation[] = [];
  for (const comment of lexed.comments) {
    const line = src.slice(0, comment.start).split("\n").length;
    const where = `${file}:${line}`;
    const found = parseTags(comment.text, where);
    if (!found.size) continue;
    if (!found.has("verifies")) throw new Error(`${where}: an annotation needs @unvibe-verifies`);
    const start = skipTrivia(src, comment.end);
    const call = /(?:test|it)\s*\(\s*/y;
    call.lastIndex = start;
    if (!call.test(src)) throw new Error(`${where}: an @unvibe annotation must directly precede test('name', ...) or it('name', ...)`);
    const at = call.lastIndex;
    const quote = src[at];
    let name: string | undefined;
    let pattern: string | undefined;
    if (quote === '"' || quote === "'") {
      let j = at + 1;
      while (j < src.length && src[j] !== quote && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
      if (src[j] !== quote) throw new Error(`${where}: unterminated test name`);
      name = unescape(src.slice(at + 1, j));
    } else if (quote === "`") {
      const template = lexed.templates.get(at);
      if (!template) throw new Error(`${where}: unsupported test name expression`);
      if (template.dynamic) pattern = template.quasis.map((part) => escapeRegex(unescape(part))).join(".+");
      else name = unescape(template.quasis[0]);
    } else throw new Error(`${where}: the test name must be a string or template literal`);
    result.push({ file, line, ...(name !== undefined ? { name } : {}), ...(pattern !== undefined ? { pattern } : {}),
      verifies: found.get("verifies") ?? [], subject: found.get("subject") ?? [],
      ...(found.has("observes") ? { observes: found.get("observes")!.join("; ") } : {}) });
  }
  return result;
}

function resolveImport(root: string, from: string, specifier: string): string | undefined {
  const base = posix.normalize(posix.join(posix.dirname(from), specifier.split("?")[0]));
  if (base === ".." || base.startsWith("../") || posix.isAbsolute(base) || base.split("/").includes("node_modules")) return undefined;
  const swapped = [[/\.js$/, [".ts", ".tsx"]], [/\.mjs$/, [".mts"]], [/\.cjs$/, [".cts"]], [/\.jsx$/, [".tsx"]]] as const;
  const candidates = [base, ...swapped.flatMap(([pattern, replacements]) => pattern.test(base) ? replacements.map((extension) => base.replace(pattern, extension)) : []),
    ...extensions.map((extension) => base + extension), ...extensions.map((extension) => `${base}/index${extension}`)];
  return candidates.find((candidate) => { const path = resolve(root, candidate); return existsSync(path) && statSync(path).isFile(); });
}

/** Scan test files for annotations and derive each test file's implementation subject from its local imports. */
export async function scanVerificationAnnotations({ projectRoot = process.cwd(), files }: Readonly<{
  projectRoot?: string;
  files: readonly string[];
}>): Promise<readonly VerificationAnnotation[]> {
  const root = resolve(projectRoot);
  const sources = new Map<string, Promise<{ src: string; lexed: Lexed }>>();
  const load = (file: string) => {
    if (!sources.has(file)) sources.set(file, readFile(resolve(root, file), "utf8").then((src) => ({ src, lexed: lex(src) })));
    return sources.get(file)!;
  };
  async function closure(entry: string): Promise<string[]> {
    const seen = new Set<string>();
    const pending = [entry];
    while (pending.length) {
      const file = pending.pop()!;
      if (seen.has(file)) continue;
      seen.add(file);
      if (!codeFile.test(file)) continue;
      for (const specifier of (await load(file)).lexed.imports) {
        const resolved = specifier.startsWith(".") ? resolveImport(root, file, specifier) : undefined;
        if (resolved && !seen.has(resolved)) pending.push(resolved);
      }
    }
    seen.delete(entry);
    return [...seen].sort();
  }
  const annotations: VerificationAnnotation[] = [];
  for (const file of expandTrackedPaths(root, files, true)) {
    const { src, lexed } = await load(file);
    const own = annotationsOf(file, src, lexed);
    const imported = own.some(({ subject }) => !subject.length) ? await closure(file) : [];
    const names = new Set<string>();
    for (const annotation of own) {
      const key = annotation.name ?? `pattern:${annotation.pattern}`;
      if (names.has(key)) throw new Error(`${file}:${annotation.line}: duplicate annotation for the same test name`);
      names.add(key);
      annotations.push(annotation.subject.length ? annotation : { ...annotation, subject: imported });
    }
  }
  return annotations;
}
