import { realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";

export function isUnavailablePath(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code === "ENOENT" || code === "ENOTDIR";
}

/** A valid local file selection whose input is not currently present as a file. */
export class FileUnavailable extends TypeError {}

function relativeFile(root: string, absolute: string, label: string): string {
  const name = relative(root,absolute);
  if (!name || name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name)) {
    throw new TypeError(`${label} escapes the project`);
  }
  return name.split(sep).join("/");
}
export async function resolveFile(root: string, base: string, path: string, label: string) {
  if (isAbsolute(path) || /[\\:\x00-\x1f]/u.test(path)) throw new TypeError(`Invalid ${label} path`);
  const absolute = resolve(base,path);
  const requested = relativeFile(root,absolute,label);
  const canonical = await realpath(absolute);
  const file = relativeFile(root,canonical,label);
  if (!(await stat(canonical)).isFile()) throw new TypeError(`${label} is not a regular file`);
  return { requested,file };
}
