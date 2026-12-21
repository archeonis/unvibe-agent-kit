export function isUnavailablePath(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code === "ENOENT" || code === "ENOTDIR";
}

/** A valid local file selection whose input is not currently present as a file. */
export class FileUnavailable extends TypeError {}
