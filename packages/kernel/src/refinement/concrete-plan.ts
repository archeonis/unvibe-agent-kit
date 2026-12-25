import { createHash } from "node:crypto";
import { globSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { formRefinement, parseSpecification, selectDeclaration } from "@archeonis/unvibe-language";
import { resolveSubjectExport, type BindingPlanOptions, type IntentReference, type PlannedObligation } from "./binding-plan.ts";
import { resolveFile } from "./file-availability.ts";
import { planConcreteObservation, type ObservationPlanCache } from "./concrete-observation.ts";
import { concreteTraceVerifier } from "./concrete-traces.ts";
import { concreteOperationVerifier } from "./concrete-operation.ts";
import { loadConcreteModel } from "./concrete-model.ts";
import { confinedPath, pluginRegistry } from "./plugin-registry.ts";
import { semanticVerifier } from "./semantic-verifier.ts";
import { planFiniteModel } from "./finite-model-plan.ts";
import { readModelEvidence } from "./model-evidence.ts";
import { pluginModelVerifier } from "./plugin-model-verifier.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";
import { readCoverageReplay } from "./coverage-replay.ts";
import { readSutConfigurations } from "./sut-configurations.ts";
import { sharedScope } from "./shared-scope.ts";
import type { ModelCaseSource } from "./model-case.ts";

export async function buildConcreteObligations(root: string, options: BindingPlanOptions): Promise<readonly PlannedObligation[]> {
  if (options.modelCaseTarget && !options.modelReplay) throw new TypeError("A model case requires saved model evidence");
  if (options.modelCaseTarget && (options.traceSampling || options.traceCoverage || options.requireTraceCoverage)) {
    throw new TypeError("A saved model case has its own replay and scope");
  }
  if (options.coverageReplay && (options.modelReplay || options.traceSampling || options.traceCoverage || options.requireTraceCoverage)) {
    throw new TypeError("Sampling coverage uses its own replay and scope");
  }
  const saved = options.coverageReplay && await readCoverageReplay(root,options.coverageReplay.path);
  let replayMatches = 0;
  const configurations = await readSutConfigurations(root);
  const matchedConfigurations = new Set<string>();
  const obligations: PlannedObligation[] = [];
  const pendingCases: {index:number;checks:(source:ModelCaseSource)=>Promise<PlannedObligation["verifiers"]>}[] = [];
  let caseSource: (ModelCaseSource & {tracked:Pick<PlannedObligation,"bindingInputs"|"bindingLookups">}) | undefined;
  const seen = new Set<string>();
  const plugins = pluginRegistry(root);
  const cache: ObservationPlanCache = {plugins,batches:new Map(),runs:new Map()};
  for (const entry of globSync("spec/**/*.uv",{cwd:root}).sort()) {
    const source = await readFile(resolve(root,entry),"utf8");
    if (!parseSpecification(source,entry).ast.modules.some(({refinements})=>refinements?.length)) continue;
    const context = await loadConcreteModel(root,entry);
    const {model,localSources,externalSources} = context;
    for (const file of model.specification.files.filter(({ path }) => !externalSources[path])) for (const module of file.ast.modules) for (const refinement of module.refinements ?? []) {
      const key = `${module.name.name}.${refinement.name.name}`;
      const identity = JSON.stringify([file.path,key,refinement.id]);
      if (seen.has(identity)) continue;
      seen.add(identity);
      const contract = refinement.mode === "traces" ? refinement.step : refinement.claim;
      const declaration = (target: typeof contract) => selectDeclaration(model.specification,target.segments,file.path).target.id;
      const contractId = declaration(contract);
      const checksRule = refinement.mode === "truth" || refinement.mode === "inclusion" || refinement.mode === "constructive" || refinement.mode === "operation" ||
        refinement.mode === "predicate" || refinement.mode === "traces";
      const intentReferences: IntentReference[] = [
        { declarationId: refinement.id, role: "refinement" },
        { declarationId: contractId, role: checksRule ? "rule" : "subject" },
      ];
      if ("scope" in refinement && refinement.scope.kind === "model-scope" && refinement.scope.invariant) {
        intentReferences.push({ declarationId: declaration(refinement.scope.invariant), role: "rule" });
      }
      const conditions = refinement.mode === "leadsTo" ? [refinement.trigger,refinement.response]
        : refinement.mode === "reachability" ? [refinement.target]
        : refinement.mode === "precedence" || refinement.mode === "neverAfter" ? [refinement.first,refinement.second]
        : refinement.mode === "atMostOnce" ? [refinement.first] : [];
      for (const condition of conditions) intentReferences.push({ declarationId: declaration(condition), role: "condition" });
      function prepareChecks(checks: ReturnType<typeof concreteTraceVerifier>, scopedKey = key) {
        return Promise.all(checks.map(async ({selection,verifier}) => {
          const method = selection.key;
          if (method === "pbt" || method === "mbt") await plugins.sampling(method);
          const coverage = "concrete" in refinement && refinement.concrete.kind === "concrete-artifact" && refinement.concrete.coverage;
          return {id:JSON.stringify([file.path,scopedKey,refinement.id,method]),key:method,required:true,verifier,
            selection:{...selection,...(coverage && method !== "examples" ? {coverage:coverage.segments.join(".")} : {}),
              ...(selection.sampling && refinement.mode === "operation" ? {
                target:contractId,
              } : {})}};
        }));
      }
      const formed = formRefinement(model.specification,refinement);
      if (formed.kind !== "formed") throw new TypeError(`${file.path}:${formed.span.start.line}: ${formed.reason}`);
      const bindingDigest = file.sourceDigest ?? createHash("sha256").update(await readFile(resolve(root,file.path))).digest("hex");
      if (refinement.mode === "truth" && !("scope" in refinement)) {
        const declarationId = contractId;
        const base = selectRefinementVerifier({kind:"semantic"});
        const capability = await plugins.modelCheck("truth", "finite");
        const replayPath = options.modelReplay && [key,identity].includes(options.modelReplay.obligation)
          ? options.modelReplay.path : undefined;
        const replay = replayPath === undefined ? undefined : await readModelEvidence(root,root,replayPath);
        if (replay && !capability) throw new TypeError("No model checker supports this saved truth claim");
        const { selection, verifier } = capability
          ? pluginModelVerifier(model, capability, base, () => ({ claim: { kind: "truth", declaration: declarationId }, scope: { kind: "finite" } }),
            {claimId:refinement.id,replay:replay?.evidence})
          : { selection: base, verifier: semanticVerifier({judgment:"truth"}) };
        obligations.push({id:identity,file:file.path,key,kind:"specification",bindingDigest,intentReferences,
          ...(replay ? {bindingInputs:[[replay.file,replay.digest]],bindingLookups:[[replay.requested,replay.file]]} : {}),
          claim:{model,entry:file.path,declarationId,externalSources,sourceOrigins:localSources},
          verifiers:[{id:JSON.stringify([file.path,key,refinement.id,selection.key]),key:selection.key,required:true,selection,verifier}]});
        continue;
      }
      if ("scope" in refinement) {
        try {
          const replay = options.modelReplay && [key,identity].includes(options.modelReplay.obligation) ? options.modelReplay.path : undefined;
          const planned = await planFiniteModel(root,model,refinement,plugins,replay);
          const {selection,verifier,tracked} = planned;
          if (options.modelCaseTarget && "example" in planned && planned.example) {
            if (caseSource) throw new TypeError("The source model obligation is ambiguous");
            caseSource = {...planned.example,tracked};
          }
          obligations.push({id:identity,file:file.path,key,kind:"specification",bindingDigest,intentReferences,...tracked,
            claim:{model,entry:file.path,declarationId:refinement.id,externalSources,sourceOrigins:localSources},
            verifiers:[{id:JSON.stringify([file.path,key,refinement.id,selection.key]),key:selection.key,required:true,selection,verifier}]});
        } catch (error) {
          throw new TypeError(`${file.path}:${refinement.span.start.line}: ${error instanceof Error ? error.message : String(error)}`,{cause:error});
        }
        continue;
      }
      if (refinement.concrete.kind === "observation-refinement" && refinement.mode === "predicate") {
        const {observation,scope,carrier} = refinement.concrete;
        const observationPlan = await planConcreteObservation(root,refinement,context,{type:observation.segments.join("."),
          scope:{declaration:scope.segments.join(".")},carrier:carrier && {declaration:carrier.segments.join(".")}},key,cache);
        obligations.push({...observationPlan,intentReferences});
        continue;
      }
      if (refinement.concrete.kind === "concrete-artifact") {
        const {path,carrier,scope,coverage,sampling: samplingReference} = refinement.concrete;
        const sampling = samplingReference && sharedScope(model,file.path,samplingReference.segments.join("."));
        if (configurations.has(key)) matchedConfigurations.add(key);
        for (const sut of configurations.get(key) ?? [undefined]) {
          if (sut?.environment && (refinement.mode === "operation" || !sampling)) {
            throw new TypeError("A controlled SUT environment requires a trace refinement with a linked sampling scope");
          }
          const scopedKey = sut ? `${key}@${sut.configuration}` : key;
          const scopedId = sut ? JSON.stringify([file.path,scopedKey,refinement.id]) : identity;
          const replay = saved && options.coverageReplay && [scopedKey,scopedId].includes(options.coverageReplay.obligation) ? saved : undefined;
          if (replay && ((!coverage && !sampling) || !(["mbt","pbt"].some(method=>
            (refinement.mode !== "operation" || method === "pbt") &&
            replay.data.check === JSON.stringify([file.path,scopedKey,refinement.id,method]))))) {
            throw new TypeError("Saved sampling coverage belongs to a different check");
          }
          if (replay) replayMatches++;
          const artifact = await resolveFile(root,dirname(resolve(root,file.path)),path,"concrete artifact");
          const selected = await resolveSubjectExport(root,artifact.requested,"default",true,true);
          const subject = {kind:"executable" as const,path:selected.file,requested:artifact.requested,
            export:"default",discoverInputs:true as const,files:selected.files,lookups:selected.lookups,substitutedExport:selected.substitutedExport};
          const authority = refinement.mode !== "operation" && options.traceCoverage;
          const sourceDigests = authority && Object.fromEntries(await Promise.all(selected.files.map(async (source) =>
            [source,createHash("sha256").update(await readFile(await confinedPath(root,source))).digest("hex")])));
          const bounds = {carrier:{declaration:carrier.segments.join(".")},scope:{declaration:scope.segments.join(".")},
            coverage:coverage && {declaration:coverage.segments.join(".")},sut,sampling};
          const caseTarget = options.modelCaseTarget && [scopedKey,scopedId].includes(options.modelCaseTarget);
          if (caseTarget && sampling) throw new TypeError("Use scoped sampling replay for fixtures with explicit setup data");
          if (caseTarget) pendingCases.push({index:obligations.length,checks:(source)=>{
            if (refinement.mode === "operation" && source.kind === "assignment") {
              return prepareChecks(concreteOperationVerifier(model,file.path,bounds,undefined,source),scopedKey);
            }
            if (refinement.mode === "behavior" && source.kind === "trace") {
              return prepareChecks(concreteTraceVerifier(model,refinement,{artifact:path,...bounds},undefined,undefined,false,source),scopedKey);
            }
            throw new TypeError("Select a concrete operation for a model assignment or a concrete behavior for a model path");
          }});
          const checks = caseTarget ? [] : refinement.mode === "operation"
            ? concreteOperationVerifier(model,file.path,bounds,options.traceSampling,undefined,replay?.data)
            : concreteTraceVerifier(model,refinement,{artifact:path,...bounds},options.traceSampling,
              authority && sourceDigests ? {authority,sourceDigests,specificationDigest:bindingDigest} : undefined,
              options.requireTraceCoverage,undefined,replay?.data);
          const declarationId = refinement.mode === "operation" ? contractId : refinement.id;
          obligations.push({id:scopedId,file:file.path,key:scopedKey,kind:"implementation",sut,bindingDigest,subject,trackObservedSources:true,intentReferences,
            claim:{model,entry:file.path,declarationId,externalSources,sourceOrigins:localSources},
            ...(replay ? {bindingInputs:[[replay.file,replay.digest]],bindingLookups:[[replay.requested,replay.file]]} : {}),
            verifiers:await prepareChecks(checks,scopedKey)});
        }
        continue;
      }
      throw new TypeError("Invalid refinement binding");
    }
  }
  for (const key of configurations.keys()) {
    if (!matchedConfigurations.has(key)) throw new TypeError("SUT registration has no concrete refinement: "+key);
  }
  if (saved && replayMatches !== 1) throw new TypeError("Select exactly one concrete sampling coverage obligation");
  if (options.modelCaseTarget) {
    if (pendingCases.length !== 1) throw new TypeError("Select exactly one concrete refinement for the model case");
    if (!caseSource) throw new TypeError("A model case requires a version 3 behavior path or inhabitation witness");
    const [{index,checks}] = pendingCases;
    obligations[index] = {...obligations[index],...caseSource.tracked,verifiers:await checks(caseSource)};
  }
  if (options.modelReplay) {
    const {obligation:target} = options.modelReplay;
    if (!obligations.some(({id,key,verifiers}) => (id === target || key === target) &&
      verifiers.some(({key}) => ["safety","simulation","deadlock","leadsTo","reachability","precedence","neverAfter","atMostOnce","semantic","inhabitation","constructive","inclusion"].includes(key)))) {
      throw new TypeError("Model evidence replay requires a scoped model obligation");
    }
  }
  return obligations;
}
