import { globSync, statSync } from "node:fs";
import { isAbsolute, matchesGlob, resolve, sep } from "node:path";

const magic = /[*?[\]{}()!+@]/;

/** Resolve explicit paths and glob patterns to a sorted project-relative file list. */
export function expandTrackedPaths(root: string, patterns: readonly string[], allowEmpty = false): string[] {
  if (allowEmpty && !patterns.length) return [];
  const include = patterns.filter((pattern) => !pattern.startsWith("!"));
  const exclude = patterns.filter((pattern) => pattern.startsWith("!")).map((pattern) => pattern.slice(1));
  if (!include.length || patterns.some((pattern, index) => patterns.indexOf(pattern) !== index) ||
    [...include, ...exclude].some((path) => !path || isAbsolute(path) || path.includes(":") || path.includes("\\") ||
      path.split("/").some((part) => !part || part === "." || part === "..") || path === "proof-obligations.lock")) {
    throw new TypeError("Tracked inputs must be distinct project-relative files or glob patterns outside verification output");
  }
  const found = new Set<string>();
  for (const pattern of include) {
    if (!magic.test(pattern)) { found.add(pattern); continue; }
    const before = found.size;
    const matches = globSync(pattern, { cwd: root, exclude: (name) => name === "node_modules" || name === ".git" });
    for (const match of matches) {
      const path = match.split(sep).join("/");
      if (path !== "proof-obligations.lock" && statSync(resolve(root, path)).isFile() && !exclude.some((pattern) => matchesGlob(path, pattern))) found.add(path);
    }
    if (found.size === before && !allowEmpty) throw new TypeError(`Tracked input pattern matched no files: ${pattern}`);
  }
  const result = [...found].filter((path) => !exclude.some((pattern) => matchesGlob(path, pattern))).sort();
  if (!result.length && !allowEmpty) throw new TypeError("Tracked input patterns matched no files");
  return result;
}
