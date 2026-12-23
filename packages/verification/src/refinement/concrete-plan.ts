import { createHash } from "node:crypto";
import { globSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { loadModel, parseSpecification } from "@archeonis/unvibe-language";
import { resolveSubjectExport, type BindingPlanOptions, type PlannedObligation } from "./binding-plan.ts";
import { isUnavailablePath, FileUnavailable } from "./file-availability.ts";
import { readConcreteManifest } from "./concrete-manifest.ts";
import { concreteTraceVerifier } from "./concrete-traces.ts";

export async function buildConcreteObligations(root: string, options: BindingPlanOptions): Promise<readonly PlannedObligation[]> {
  const obligations: PlannedObligation[] = [];
  const seen = new Set<string>();
  for (const entry of globSync("spec/**/*.uv",{cwd:root}).sort()) {
    const source = await readFile(resolve(root,entry),"utf8");
    if (!parseSpecification(source,entry).ast.modules.some(({refinements})=>refinements?.length)) continue;
    const loaded = await loadModel({projectRoot:root,specification:entry});
    if (loaded.status !== "loaded") throw new TypeError(loaded.diagnostics.map(({span,reason})=>`${span.file}:${span.start.line}: ${reason}`).join("; "));
    for (const file of loaded.model.specification.files) for (const module of file.ast.modules) for (const refinement of module.refinements ?? []) {
      const key = `${module.name.name}.${refinement.name.name}`;
      const identity = JSON.stringify([file.path,key,refinement.id]);
      if (seen.has(identity)) continue;
      seen.add(identity);
      const manifest = await readConcreteManifest(root,file.path,refinement.concrete.path);
      const selected = await resolveSubjectExport(root,manifest.artifactRequested,manifest.data.sut.symbol,true).catch((error: unknown) => {
        if (error instanceof FileUnavailable || isUnavailablePath(error)) throw new TypeError(`Cannot resolve bound SUT export ${manifest.data.sut.symbol}`,{cause:error});
        throw error;
      });
      const subject = {kind:"executable" as const,path:selected.file,requested:manifest.artifactRequested,
        export:manifest.data.sut.symbol,files:selected.files,lookups:selected.lookups,substitutedExport:selected.substitutedExport};
      const authority = options.traceCoverage;
      const sourceDigests = authority && Object.fromEntries(await Promise.all(selected.files.map(async (source) =>
        [source,createHash("sha256").update(await readFile(resolve(root,source))).digest("hex")])));
      const { selection, verifier } = concreteTraceVerifier(loaded.model,refinement,manifest.data,options.traceSampling,
        authority && sourceDigests ? {authority,sourceDigests} : undefined);
      const bindingDigest = file.sourceDigest ?? createHash("sha256").update(await readFile(resolve(root,file.path))).digest("hex");
      obligations.push({id:identity,file:file.path,key,kind:"implementation",bindingDigest,subject,trackObservedSources:true,
        bindingLookups:[[manifest.requested,manifest.file]],bindingInputs:[[manifest.file,manifest.digest]],
        claim:{model:loaded.model,entry,declarationId:refinement.id},
        verifiers:[{id:JSON.stringify([file.path,key,refinement.id,selection.key]),key:selection.key,required:true,selection,verifier}]});
    }
  }
  return obligations;
}
