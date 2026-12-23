import { createHash } from "node:crypto";
import { realpath } from "node:fs/promises";
import { parseSync } from "oxc-parser";
import { resolve } from "node:path";
import { withProjectModule } from "../refinement/project-module.ts";
import { expandTrackedPaths } from "../core/tracked-paths.ts";
import { OracleError } from "../specification/point-oracle.ts";
import type { VerifierRequest } from "../refinement/verifier-kernel.ts";

export type Executable = (...args:never[])=>unknown;

/** Resolve a trusted project export at execution time, never during planning. */
export async function withSelectedExecutable<T>({projectRoot,subject,bindingLookups,sourceDigests,reportInputDrift}: VerifierRequest,
    use:(implementation:Executable|undefined)=>T|Promise<T>, trackedInputs?:readonly string[]): Promise<T> {
  if (subject?.kind !== "executable") return use(undefined);
  if (trackedInputs && subject.substitutedExport) throw new OracleError("Generated verification requires an exact runtime re-export path");
  const root = await realpath(projectRoot);
  const declared = new Set(trackedInputs && expandTrackedPaths(root,trackedInputs,true));
  const planned = new Map([...(bindingLookups ?? []),...(subject.lookups ?? [])]);
  const observed = new Set<string>();
  const unsupported = (reason:string):never => { throw new OracleError(reason); };
  const policy = trackedInputs && {
    resolve(requested:string,canonical:string) {
      if (!canonical || requested === "node:module" || requested === "module") unsupported(`Unsupported generated module reference: ${requested}`);
      if (planned.has(requested) ? planned.get(requested) !== canonical : !declared.has(requested)) {
        unsupported(`Generated module is not a resolved, tracked input: ${requested}`);
      }
    },
    load(path:string,source:string,format:string|undefined) {
      if (sourceDigests?.[path] && sourceDigests[path] !== createHash("sha256").update(source).digest("hex")) {
        reportInputDrift?.();
        unsupported(`Executable source changed after preparation: ${path}`);
      }
      if (format !== "module" && format !== "module-typescript") unsupported(`Generated verification requires ESM: ${path}`);
      const parsed = parseSync(path,source);
      // Reject code that can observe the module-generation URL; do not rewrite it.
      if (parsed.errors.length) unsupported(`Could not inspect generated executable: ${path}`);
      function check(value:unknown):void {
        if (!value || typeof value !== "object") return;
        if ((value as {type?:string}).type === "MetaProperty" && (value as {meta?:{name:string}}).meta?.name === "import") {
          unsupported(`Generated verification does not support import.meta: ${path}`);
        }
        for (const child of Object.values(value)) check(child);
      }
      check(parsed.program);
      observed.add(path);
    },
  };
  const {value} = await withProjectModule(projectRoot,resolve(projectRoot,subject.path),(exports)=>{
    if (policy && subject.files.some((path)=>!observed.has(path))) unsupported("Executable module graph does not match planned export selection");
    const selected = exports[subject.export];
    return use(typeof selected === "function" ? selected as Executable : undefined);
  },policy);
  return value;
}
