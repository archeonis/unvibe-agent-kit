import { samplingVerifier } from "../bindings/fast-check-runtime.ts";
import { RecordPoint, encodePoint, type ResolvedModel } from "@archeonis/unvibe-language";
import { decode } from "../bindings/host-points.ts";
import { pointOracleFromSpecification } from "../specification/point-oracle.ts";
import { examples } from "../examples.ts";
import type { DeclarationValue, OperationManifest } from "./concrete-manifest.ts";
import { resolveConcreteValue, type TraceSampling } from "./concrete-traces.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";
import type { Verifier } from "./verifier-kernel.ts";

function numericSetting(value: unknown, min: number, max: number, name: string) {
  if (value === undefined) return undefined;
  if (typeof value !== "bigint" || value < BigInt(min) || value > BigInt(max)) throw new TypeError(`Invalid operation scope ${name}`);
  return Number(value);
}

export async function concreteOperationVerifier(model: ResolvedModel, entry: string, declaration: readonly [string,string],
  data: OperationManifest | Readonly<{ carrier: DeclarationValue; scope: DeclarationValue }>, replay?: TraceSampling) {
  const sut = "sut" in data ? data.sut : undefined;
  const oracle = pointOracleFromSpecification(model.specification,{entry,declaration});
  const scope = resolveConcreteValue(model,entry,data.scope);
  if (!(scope instanceof RecordPoint) || scope.fields.kind !== "inputs") throw new TypeError("Expected an operation input scope");
  const runs = numericSetting(scope.fields.runs,1,10_000,"runs");
  const seed = replay?.seed ?? numericSetting(scope.fields.seed,-2147483648,2147483647,"seed");
  const maxLength = numericSetting(scope.fields.maxLength,0,128,"maxLength");
  const cases = "cases" in data.carrier ? data.carrier.cases?.map((row)=>row.map((value)=>decode(value,true))) : undefined;
  if (cases?.some((args)=>!oracle.admits(args))) throw new TypeError("Operation carrier contains arguments outside the .uv contract");
  const scopeIdentity = encodePoint(scope);
  const observations = ["return-value"];
  const selection = {...selectRefinementVerifier({kind:"operation"}),scope:scopeIdentity,observations};
  // Delay loading fast-check during inventory so projects without it can still list their checks.
  const verifier: Verifier = samplingVerifier({
    descriptor:{id:"unvibe-concrete-pbt",version:"1",inputs:sut?.inputs ?? [],capabilities:[{target:"executable",bases:["empirical"]}],
      settings:{strategy:selection.key,reason:selection.reason,scope:scopeIdentity,seed:seed ?? null,path:replay?.path ?? null}},
    async verify(request) {
      if (replay?.path?.startsWith("pbt:")) {
        return {verdict:"inconclusive",basis:"none",reason:"The replay path belongs to a stateful property generator"};
      }
      const {properties} = await import("../property/verifier.ts");
      const property = properties({
        runs,seed,path:replay?.path,numbers:sut?.integers === "number",inputs:sut?.inputs,
        collectionMaxLength:maxLength === undefined ? undefined : {list:maxLength,set:maxLength,map:maxLength},
        domain:"declaration" in data.carrier ? {declaration:data.carrier.declaration} : undefined,
        arbitrary:cases && {id:"concrete-carrier",version:"1",create(fc){ return fc.constantFrom(...cases); }},
        deriveArguments:cases === undefined && !("declaration" in data.carrier),
      });
      const result = await property.verify(request);
      if (result.verdict === "passed") return {...result,verdict:"inconclusive",reason:"No counterexample in the observed sample"};
      return result;
    },
  }, "pbt");
  const checks = [{selection,verifier}];
  const exampleCases = cases ? cases.map((args,index)=>({name:`carrier example ${index+1}`,args}))
    : "declaration" in data.carrier ? {domain:data.carrier.declaration} : undefined;
  if (replay?.path === undefined && exampleCases) {
    checks.push({selection:{...selectRefinementVerifier({kind:"examples"}),scope:scopeIdentity,observations},verifier:examples({
      cases:exampleCases,
      numbers:sut?.integers === "number",inputs:sut?.inputs,
    })});
  }
  return checks;
}
