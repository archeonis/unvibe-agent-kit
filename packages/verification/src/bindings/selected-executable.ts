import { resolve } from "node:path";
import { importProjectModule } from "../refinement/project-module.ts";
import type { VerifierRequest } from "../refinement/verifier-kernel.ts";

export type Executable = (...args:never[])=>unknown;

/** Resolve a trusted project export at execution time, never during planning. */
export async function selectedExecutable({projectRoot,subject}: VerifierRequest): Promise<Executable | undefined> {
  if (subject?.kind !== "executable") return undefined;
  const {exports} = await importProjectModule(projectRoot,resolve(projectRoot,subject.path));
  const selected:unknown = exports[subject.export];
  return typeof selected === "function" ? selected as Executable : undefined;
}
