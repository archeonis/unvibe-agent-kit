import { stat } from "node:fs/promises";
import { CollectionPoint, compileDeclaration, decodePoint, encodePoint, RecordPoint, selectDeclaration, setPoint,
  type AstRefinement, type Point } from "@archeonis/unvibe-language";
import { collectObservation, type ObservationBatch } from "@archeonis/unvibe-plugin-api";
import { pointOracleFromSpecification, OracleError } from "../specification/point-oracle.ts";
import { expandSubjectFiles, type PlannedObligation } from "./binding-plan.ts";
import type { DeclarationValue, ObservationManifest } from "./concrete-manifest.ts";
import type { loadConcreteModel } from "./concrete-model.ts";
import { resolveConcreteValue } from "./concrete-traces.ts";
import { isUnavailablePath } from "./file-availability.ts";
import { confinedPath, qualifiedName, relativePath, type PluginRegistry } from "./plugin-registry.ts";
import { observationHost } from "./observation-host.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";
import type { Verifier } from "./verifier-kernel.ts";

function findingKey(file: string, line: bigint, column: bigint, message: string) {
  return JSON.stringify([file,line.toString(),column.toString(),message]);
}
async function trackedConfig(root: string) {
  const paths = ["tsconfig.json","package.json","package-lock.json"];
  const status = await Promise.all(paths.map(async (path)=>{
    try { return (await stat(await confinedPath(root,path))).isFile(); }
    catch (error) { if (isUnavailablePath(error)) return false; throw error; }
  }));
  return paths.filter((_,index)=>status[index]);
}

export type ObservationPlanCache = {
  plugins: PluginRegistry;
  batches: Map<string,Promise<ObservationBatch>>;
  runs: Map<string,object>;
};

type ObservationBinding = Readonly<{
  data: ObservationManifest; file: string; requested: string; digest: string; setup?: Readonly<{requested:string;file:string}>;
}> | Readonly<{type:string; scope:DeclarationValue; carrier?:DeclarationValue}>;

export async function planConcreteObservation(root: string, refinement: Extract<AstRefinement,{claim:unknown}>,
  context: Awaited<ReturnType<typeof loadConcreteModel>>, binding: ObservationBinding,
  key: string, {plugins,batches,runs}: ObservationPlanCache): Promise<PlannedObligation> {
  const { model, externalSources, localSources } = context;
  const { specification } = model;
  const entry = refinement.span.file;
  const direct = "type" in binding;
  const value = resolveConcreteValue(model,entry,direct ? binding.scope : binding.data.scope);
  if (!(value instanceof RecordPoint)) throw new TypeError("Expected an observation scope record");
  const { kind, sources, expect, message } = value.fields;
  const pattern = sources instanceof RecordPoint ? resolveConcreteValue(model,entry,sources.fields) : sources;
  const expected = expect instanceof RecordPoint ? expect.fields.declaration : undefined;
  if (!relativePath(pattern) || kind !== "each" && kind !== "dataset" ||
      expect !== undefined && (typeof expected !== "string" || !qualifiedName.test(expected) || kind !== "each") ||
      message !== undefined && (typeof message !== "string" || !message.trim())) {
    throw new TypeError("Invalid observation refinement scope");
  }
  const carrier = direct ? binding.carrier : binding.data.carrier;
  const argument = carrier && "declaration" in carrier ? carrier.declaration : undefined;
  const {capability,ambiguous} = direct ? await plugins.observationByType(binding.type,argument !== undefined)
    : {capability:await plugins.observation(binding.data.sut.observation,binding.data.sut.package,binding.setup?.requested),ambiguous:false};
  const observation = capability?.id ?? (direct ? binding.type : binding.data.sut.observation);
  const selection = {...selectRefinementVerifier(ambiguous
    ? {kind:"open",reason:`Multiple registered providers supply observation type ${observation}`}
    : {kind:"predicate",observationBasis:capability?.basis}),
    scope:encodePoint(value),observations:capability ? [capability.id] : [],
    ...(capability ? { plugin: capability.plugin, capability: capability.id } : {})};
  const sourceSelection = await expandSubjectFiles(root,pattern);
  const files = new Set(sourceSelection.files);
  const owner = model.sources.find(({id})=>id === entry);
  if (!owner) throw new TypeError("Missing linked refinement source");
  const fact = (name: string) => pointOracleFromSpecification(specification,{entry,declaration:name}).expected([]);
  const compiled = (name: string | readonly [string,string]) => {
    const formed = compileDeclaration(specification,selectDeclaration(specification,name,entry).target.id);
    if (formed.kind !== "formed") throw new TypeError(formed.reason);
    return formed;
  };
  const expectedFindings = typeof expected === "string" ? fact(expected) : undefined;
  if (expectedFindings && (!(expectedFindings instanceof CollectionPoint) || expectedFindings.sort !== "List")) {
    throw new TypeError(`Expected a list of findings for ${key}`);
  }
  const inventory = expectedFindings instanceof CollectionPoint ? expectedFindings.items.map((item)=>{
    if (!(item instanceof RecordPoint)) throw new TypeError(`Expected a finding record for ${key}`);
    const {file,line,column,message} = item.fields;
    if (typeof file !== "string" || !files.has(file) || typeof line !== "bigint" || line < 1n ||
        typeof column !== "bigint" || column < 1n || typeof message !== "string") throw new TypeError(`Invalid expected finding for ${key}`);
    return findingKey(file,line,column,message);
  }).sort() : undefined;
  const predicate = compiled(refinement.claim.segments);
  const oracle = predicate.truthDomain ? undefined : pointOracleFromSpecification(specification,{entry,declaration:refinement.claim.segments});
  const observationType = capability && compiled(capability.type);
  if (observationType?.parameters.length) throw new TypeError(`Observation type ${capability!.type} requires arguments`);
  if (capability && (argument === undefined) !== (capability.argumentType === undefined)) {
    throw new TypeError(`${key} must supply the observer's declared argument type`);
  }
  let input: string | undefined;
  if (argument && capability?.argumentType) {
    const type = compiled(capability.argumentType);
    if (type.parameters.length) throw new TypeError(`Invalid observation argument type ${capability.argumentType}`);
    const point = fact(argument);
    const membership = type.member([],point);
    if (membership.kind !== "membership" || !membership.member) {
      throw new TypeError(`Argument for ${key} does not belong to ${capability.argumentType}`);
    }
    input = encodePoint(point);
  }
  const id = refinement.name.name;
  const runKey = JSON.stringify([capability?.identity ?? null,pattern]);
  const run = runs.get(runKey) ?? Object.freeze({});
  runs.set(runKey,run);
  const verifier: Verifier = {
    descriptor:{id:"unvibe-concrete-observation",version:"1",capabilities:[{target:"source",bases:[selection.basis]}],
      inputs:[...new Set([...await trackedConfig(root),...capability?.inputs ?? []])],
      settings:{identity:capability?.identity ?? null,observation,mode:kind,argument:input ?? null,selection}},
    async verify({sourceDigests,reportInputDrift}) {
      if (!capability || !observationType) return {verdict:"inconclusive",basis:"none",reason:selection.reason};
      if (!sourceSelection.files.length) return {verdict:"inconclusive",basis:"none",reason:"The source selection is empty"};
      try {
        const batchKey = JSON.stringify([capability.identity,observation,pattern,input,sourceDigests]);
        let pending = batches.get(batchKey);
        if (!pending) {
          pending = capability.load().then((plugin)=>collectObservation(plugin,{
            capability:observation,root,files:sourceSelection.files,run,argument:input,sourceDigests,
          }, observationHost(model)));
          batches.set(batchKey,pending);
        }
        const batch = await pending;
        if (batch.status === "input-drift") reportInputDrift?.();
        if (batch.status !== "complete") return {verdict:batch.status === "incomplete" ? "inconclusive" : "invalid",basis:"none",reason:batch.reason};
        const rows = batch.rows.map(({value:point,location})=>{
          if (location && !files.has(location.file)) throw new TypeError(`Observation location is outside the selected source set: ${location.file}`);
          const value = decodePoint(point,{models:[model]});
          const membership = observationType.member([],value);
          if (membership.kind !== "membership") throw new OracleError(membership.reason);
          if (!membership.member) throw new TypeError(`Observation does not belong to ${capability.type}`);
          return {point,value,location};
        });
        const cases = kind === "dataset" ? [{value:setPoint(rows.map(({value})=>value)),point:null,location:undefined}] : rows;
        function accepted(point: Point) {
          const args = [point];
          const admitted = predicate.admits(args);
          if (admitted.kind !== "admission") throw new OracleError(admitted.reason);
          if (!admitted.admitted) throw new TypeError(`Predicate ${key} does not admit its observation`);
          if (oracle) return oracle.expected(args) === true;
          const result = predicate.truth(args);
          if (result.kind !== "truth") throw new OracleError(result.reason);
          return result.value;
        }
        const findings = cases.filter(({value})=>!accepted(value)).map(({point,location})=>({
          rule:id,point,...(location ? {location} : {}),...(typeof message === "string" ? {message} : {}),
        }));
        const actual = inventory && findings.map(({location,message})=>{
          if (!location) throw new TypeError(`Finding for ${key} has no source location`);
          return findingKey(location.file,BigInt(location.line),BigInt(location.column),message ?? "");
        }).sort();
        const matches = inventory ? JSON.stringify(actual) === JSON.stringify(inventory) : findings.length === 0;
        return {verdict:matches ? "passed" : "refuted",basis:capability.basis,
          ...(inventory && !matches ? {reason:"Observed findings differ from the .uv fixture"} : {}),
          detail:{rule:id,observation,observed:rows.length,checked:cases.length,findings,
            ...(capability.basis === "qualitative" ? {evidence:rows.map(({point})=>point)} : {})}};
      } catch (error) {
        if (error instanceof OracleError) return {verdict:"inconclusive",basis:"none",reason:error.message};
        throw error;
      }
    },
  };
  return {id:JSON.stringify([entry,key,refinement.id]),file:entry,bindingDigest:owner.digest,
    ...(direct ? {} : {
      bindingLookups:[[binding.requested,binding.file],...(binding.setup ? [[binding.setup.requested,binding.setup.file] as const] : [])] as const,
      bindingInputs:[[binding.file,binding.digest]] as const,
    }),key,kind:"implementation",
    claim:{model,entry,declarationId:refinement.id,externalSources,sourceOrigins:localSources},
    subject:{kind:"source",path:pattern,files:sourceSelection.files,lookups:sourceSelection.lookups},trackObservedSources:true,
    subjectByteLimit:capability?.subjectByteLimit,
    verifiers:[{id:JSON.stringify([entry,key,refinement.id,selection.key]),key:selection.key,required:true,selection,verifier}]};
}
