import { createHash } from "node:crypto";
import { globSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { formRefinement, parseSpecification, selectDeclaration } from "@archeonis/unvibe-language";
import { resolveSubjectExport, type BindingPlanOptions, type PlannedObligation } from "./binding-plan.ts";
import { isUnavailablePath, FileUnavailable } from "./file-availability.ts";
import { isObservationManifest, isOperationManifest, isTraceManifest, readConcreteManifest, resolveFile } from "./concrete-manifest.ts";
import { planConcreteObservation, type ObservationPlanCache } from "./concrete-observation.ts";
import { concreteTraceVerifier } from "./concrete-traces.ts";
import { concreteOperationVerifier } from "./concrete-operation.ts";
import { loadConcreteModel } from "./concrete-model.ts";
import { expandTrackedPaths } from "../core/tracked-paths.ts";
import { confinedPath, pluginRegistry } from "./plugin-registry.ts";
import { semanticVerifier } from "./semantic-verifier.ts";
import { planFiniteModel } from "./finite-model-plan.ts";
import { pluginModelVerifier } from "./plugin-model-verifier.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";

export async function buildConcreteObligations(root: string, options: BindingPlanOptions): Promise<readonly PlannedObligation[]> {
  const obligations: PlannedObligation[] = [];
  const seen = new Set<string>();
  const plugins = pluginRegistry(root);
  const cache: ObservationPlanCache = {plugins,batches:new Map(),runs:new Map()};
  for (const entry of globSync("spec/**/*.uv",{cwd:root}).sort()) {
    const source = await readFile(resolve(root,entry),"utf8");
    if (!parseSpecification(source,entry).ast.modules.some(({refinements})=>refinements?.length)) continue;
    const context = await loadConcreteModel(root,entry);
    const {model,localSources,externalSources} = context;
    for (const file of model.specification.files) for (const module of file.ast.modules) for (const refinement of module.refinements ?? []) {
      const key = `${module.name.name}.${refinement.name.name}`;
      const identity = JSON.stringify([file.path,key,refinement.id]);
      if (seen.has(identity)) continue;
      seen.add(identity);
      function prepareChecks(checks: ReturnType<typeof concreteTraceVerifier>) {
        return Promise.all(checks.map(async ({selection,verifier}) => {
          const method = selection.key;
          const sampler = method === "pbt" || method === "mbt" ? await plugins.sampling(method) : undefined;
          return {id:JSON.stringify([file.path,key,refinement.id,method]),key:method,required:true,verifier,
            selection:sampler ? {...selection,plugin:sampler.plugin,capability:sampler.id} : selection};
        }));
      }
      const formed = formRefinement(model.specification,refinement);
      if (formed.kind !== "formed") throw new TypeError(`${file.path}:${formed.span.start.line}: ${formed.reason}`);
      const bindingDigest = file.sourceDigest ?? createHash("sha256").update(await readFile(resolve(root,file.path))).digest("hex");
      if (refinement.mode === "truth") {
        const declarationId = selectDeclaration(model.specification,refinement.claim.segments,file.path).target.id;
        const base = selectRefinementVerifier({kind:"semantic"});
        const capability = await plugins.modelCheck("truth", "finite");
        const { selection, verifier } = capability
          ? pluginModelVerifier(model, capability, base, () => ({ claim: { kind: "truth", declaration: declarationId }, scope: { kind: "finite" } }))
          : { selection: base, verifier: semanticVerifier({judgment:"truth"}) };
        obligations.push({id:identity,file:file.path,key,kind:"specification",bindingDigest,
          claim:{model,entry:file.path,declarationId,externalSources,sourceOrigins:localSources},
          verifiers:[{id:JSON.stringify([file.path,key,refinement.id,selection.key]),key:selection.key,required:true,selection,verifier}]});
        continue;
      }
      if ("scope" in refinement) {
        try {
          const replay = options.modelReplay && [key,identity].includes(options.modelReplay.obligation) ? options.modelReplay.path : undefined;
          const {selection,verifier,tracked} = await planFiniteModel(root,model,refinement,plugins,replay);
          obligations.push({id:identity,file:file.path,key,kind:"specification",bindingDigest,...tracked,
            claim:{model,entry:file.path,declarationId:refinement.id,externalSources,sourceOrigins:localSources},
            verifiers:[{id:JSON.stringify([file.path,key,refinement.id,selection.key]),key:selection.key,required:true,selection,verifier}]});
        } catch (error) {
          throw new TypeError(`${file.path}:${refinement.span.start.line}: ${error instanceof Error ? error.message : String(error)}`,{cause:error});
        }
        continue;
      }
      if (refinement.concrete.kind === "observation-refinement" && refinement.mode === "predicate") {
        const {observation,scope,carrier} = refinement.concrete;
        obligations.push(await planConcreteObservation(root,refinement,context,{type:observation.segments.join("."),
          scope:{declaration:scope.segments.join(".")},carrier:carrier && {declaration:carrier.segments.join(".")}},key,cache));
        continue;
      }
      if (refinement.concrete.kind === "concrete-artifact") {
        const {path,carrier,scope} = refinement.concrete;
        const artifact = await resolveFile(root,dirname(resolve(root,file.path)),path,"concrete artifact");
        const selected = await resolveSubjectExport(root,artifact.requested,"default",true,true);
        const subject = {kind:"executable" as const,path:selected.file,requested:artifact.requested,
          export:"default",discoverInputs:true as const,files:selected.files,lookups:selected.lookups,substitutedExport:selected.substitutedExport};
        const authority = refinement.mode !== "operation" && options.traceCoverage;
        const sourceDigests = authority && Object.fromEntries(await Promise.all(selected.files.map(async (source) =>
          [source,createHash("sha256").update(await readFile(await confinedPath(root,source))).digest("hex")])));
        const bounds = {carrier:{declaration:carrier.segments.join(".")},scope:{declaration:scope.segments.join(".")}};
        const checks = refinement.mode === "operation"
          ? await concreteOperationVerifier(model,file.path,refinement.claim.segments,bounds,options.traceSampling)
          : concreteTraceVerifier(model,refinement,{artifact:path,...bounds},options.traceSampling,
            authority && sourceDigests ? {authority,sourceDigests,manifestDigest:bindingDigest} : undefined,
            options.requireTraceCoverage);
        const declarationId = refinement.mode === "operation"
          ? selectDeclaration(model.specification,refinement.claim.segments,file.path).target.id : refinement.id;
        obligations.push({id:identity,file:file.path,key,kind:"implementation",bindingDigest,subject,trackObservedSources:true,
          claim:{model,entry:file.path,declarationId,externalSources,sourceOrigins:localSources},
          verifiers:await prepareChecks(checks)});
        continue;
      }
      if (refinement.concrete.kind !== "concrete-manifest") throw new TypeError("Invalid observation refinement");
      const manifest = await readConcreteManifest(root,file.path,refinement.concrete.path);
      const data = manifest.data;
      if (refinement.mode === "predicate" && isObservationManifest(data)) {
        obligations.push(await planConcreteObservation(root,refinement,context,{...manifest,data},key,cache));
        continue;
      }
      if (isObservationManifest(data) || !manifest.artifactRequested ||
          (refinement.mode === "traces" || refinement.mode === "behavior") && !isTraceManifest(data) || refinement.mode === "operation" && !isOperationManifest(data) ||
          refinement.mode === "predicate") {
        throw new TypeError(`Concrete kind ${data.sut.kind} cannot supply ${refinement.mode} for ${key}`);
      }
      const selected = await resolveSubjectExport(root,manifest.artifactRequested,data.sut.symbol,true).catch((error: unknown) => {
        if (error instanceof FileUnavailable || isUnavailablePath(error)) throw new TypeError(`Cannot resolve bound SUT export ${data.sut.symbol}`,{cause:error});
        throw error;
      });
      const subject = {kind:"executable" as const,path:selected.file,requested:manifest.artifactRequested,
        export:data.sut.symbol,files:selected.files,lookups:selected.lookups,substitutedExport:selected.substitutedExport};
      const authority = isTraceManifest(data) && options.traceCoverage;
      const sourceDigests = authority && Object.fromEntries(await Promise.all([...new Set([
        ...selected.files,...expandTrackedPaths(root,data.sut.inputs ?? [],true),
      ])].map(async (source)=>[source,createHash("sha256").update(await readFile(await confinedPath(root,source))).digest("hex")])));
      const checks = isTraceManifest(data)
        ? concreteTraceVerifier(model,refinement,data,options.traceSampling,authority && sourceDigests ? {authority,sourceDigests,manifestDigest:manifest.digest} : undefined,options.requireTraceCoverage)
        : await concreteOperationVerifier(model,file.path,refinement.mode === "operation" ? refinement.claim.segments : neverOperation(),
          data,options.traceSampling);
      const declarationId = refinement.mode === "operation"
        ? selectDeclaration(model.specification,refinement.claim.segments,file.path).target.id : refinement.id;
      obligations.push({id:identity,file:file.path,key,kind:"implementation",bindingDigest,subject,trackObservedSources:true,
        bindingLookups:[[manifest.requested,manifest.file]],bindingInputs:[[manifest.file,manifest.digest]],
        claim:{model,entry:file.path,declarationId,externalSources,sourceOrigins:localSources},
        verifiers:await prepareChecks(checks)});
    }
  }
  if (options.modelReplay) {
    const {obligation:target} = options.modelReplay;
    if (!obligations.some(({id,key,verifiers}) => (id === target || key === target) &&
      verifiers.some(({key}) => ["safety","simulation","deadlock","leadsTo"].includes(key)))) {
      throw new TypeError("Model evidence replay requires a scoped model obligation");
    }
  }
  return obligations;
}
function neverOperation(): never { throw new TypeError("Expected an operation claim"); }
