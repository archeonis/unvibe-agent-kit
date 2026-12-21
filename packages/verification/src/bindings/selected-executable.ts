import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { VerifierRequest } from "../refinement/verifier-kernel.ts";

export type Executable = (...args:never[])=>unknown;

/** Resolve a trusted project export at execution time, never during planning. */
export async function selectedExecutable({projectRoot,subject}: VerifierRequest): Promise<Executable | undefined> {
  if (subject?.kind !== "executable") return undefined;
  const exports = await import(pathToFileURL(resolve(projectRoot,subject.path)).href);
  const selected:unknown = exports[subject.export];
  return typeof selected === "function" ? selected as Executable : undefined;
}
