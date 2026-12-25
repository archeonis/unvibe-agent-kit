import { link, lstat, mkdir, open, readFile, rename, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import type { Artifact } from "@archeonis/unvibe-plugin-api";

export type PlannedFile = Readonly<{
  path: string;
  content: Buffer;
  mode: Artifact["mode"];
  action: "create" | "replace" | "unchanged" | "preserve";
}>;

async function info(path: string) {
  try { return await lstat(path); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

async function destination(root: string, path: string) {
  let current = root;
  const segments = path.split("/");
  for (const [index, segment] of segments.entries()) {
    current = resolve(current, segment);
    const stat = await info(current);
    if (!stat) return undefined;
    const last = index === segments.length - 1;
    if (stat.isSymbolicLink()) throw new TypeError(`Unexpected symbolic link in output path ${path}`);
    if (last ? !stat.isFile() : !stat.isDirectory()) throw new TypeError(`Invalid file or parent directory for ${path}`);
    if (last) return stat;
  }
}

export async function planFiles(root: string, artifacts: readonly (Artifact & { content: Buffer })[]): Promise<PlannedFile[]> {
  const paths = new Set(artifacts.map(({path}) => path.toLowerCase()));
  if (paths.size !== artifacts.length) {
    const seen = new Set<string>();
    for (const {path} of artifacts) {
      if (seen.has(path.toLowerCase())) throw new TypeError(`Output collision at ${path}`);
      seen.add(path.toLowerCase());
    }
  }
  for (const {path} of artifacts) {
    for (let parent = path.toLowerCase(); parent.includes("/");) {
      parent = parent.slice(0, parent.lastIndexOf("/"));
      if (paths.has(parent)) throw new TypeError(`Output collision between ${parent} and ${path}`);
    }
  }
  const plan: PlannedFile[] = [];
  for (const artifact of artifacts) {
    const exists = await destination(root, artifact.path);
    const action = !exists ? "create" : artifact.mode === "create-once" ? "preserve"
      : artifact.content.equals(await readFile(resolve(root, artifact.path))) ? "unchanged" : "replace";
    plan.push({ ...artifact, action });
  }
  return plan;
}

export async function applyFiles(root: string, plan: readonly PlannedFile[]): Promise<void> {
  const completed: string[] = [];
  for (const {path, content, mode, action} of plan) {
    if (action !== "create" && action !== "replace") continue;
    try {
      const current = await destination(root, path);
      if (current && mode === "create-once") continue;
      const output = resolve(root, path);
      const parent = dirname(output);
      await mkdir(parent, { recursive: true });
      await destination(root, path);
      const temporary = resolve(parent, `.unvibe-generate-${randomUUID()}`);
      const file = await open(temporary, "wx", current ? current.mode & 0o777 : 0o666);
      try {
        try { await file.writeFile(content); } finally { await file.close(); }
        if (mode === "create-once") await link(temporary, output);
        else await rename(temporary, output);
        completed.push(path);
      } finally { await rm(temporary, { force: true }); }
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`Could not write ${path}: ${reason}. Completed: ${completed.join(", ") || "none"}`, { cause: error });
    }
  }
}
