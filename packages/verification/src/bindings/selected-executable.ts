import { resolve } from "node:path";
import { withProjectModule } from "../refinement/project-module.ts";
import type { VerifierRequest } from "../refinement/verifier-kernel.ts";

export type Executable = (...args:never[])=>unknown;

/** Resolve a trusted project export at execution time, never during planning. */
export async function withSelectedExecutable<T>({projectRoot,subject}: VerifierRequest,
    use:(implementation:Executable|undefined)=>T|Promise<T>): Promise<T> {
  if (subject?.kind !== "executable") return use(undefined);
  const {value} = await withProjectModule(projectRoot,resolve(projectRoot,subject.path),(exports)=>{
    const selected = exports[subject.export];
    return use(typeof selected === "function" ? selected as Executable : undefined);
  });
  return value;
}
