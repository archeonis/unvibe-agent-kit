import { samplingVerifier } from "../bindings/fast-check-runtime.ts";
import { RecordPoint, encodePoint, type ResolvedModel } from "@archeonis/unvibe-language";
import { examples } from "../examples.ts";
import { resolveLinkedPoint, type DeclarationValue } from "./linked-point.ts";
import type { TraceSampling } from "./concrete-traces.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";
import type { Verifier } from "./verifier-kernel.ts";

function numericSetting(value: unknown, min: number, max: number, name: string) {
  if (value === undefined) return undefined;
  if (typeof value !== "bigint" || value < BigInt(min) || value > BigInt(max)) throw new TypeError(`Invalid operation scope ${name}`);
  return Number(value);
}

export function concreteOperationVerifier(model: ResolvedModel, entry: string,
  data: Readonly<{ carrier: DeclarationValue; scope: DeclarationValue }>, replay?: TraceSampling) {
  const scope = resolveLinkedPoint(model,entry,data.scope);
  if (!(scope instanceof RecordPoint) || scope.fields.kind !== "inputs") throw new TypeError("Expected an operation input scope");
  const encoding = scope.fields.integers;
  if (encoding !== undefined && encoding !== "bigint" && encoding !== "number") throw new TypeError("Invalid operation integer encoding");
  const numbers = encoding === "number";
  const runs = numericSetting(scope.fields.runs,1,10_000,"runs");
  const seed = replay?.seed ?? numericSetting(scope.fields.seed,-2147483648,2147483647,"seed");
  const maxLength = numericSetting(scope.fields.maxLength,0,128,"maxLength");
  const scopeIdentity = encodePoint(scope);
  const observations = ["return-value"];
  const selection = {...selectRefinementVerifier({kind:"operation"}),scope:scopeIdentity,observations};
  // Delay loading fast-check during inventory so projects without it can still list their checks.
  const verifier: Verifier = samplingVerifier({
    descriptor:{id:"unvibe-concrete-pbt",version:"1",inputs:[],capabilities:[{target:"executable",bases:["empirical"]}],
      settings:{strategy:selection.key,reason:selection.reason,scope:scopeIdentity,seed:seed ?? null,path:replay?.path ?? null}},
    async verify(request) {
      if (replay?.path?.startsWith("pbt:")) {
        return {verdict:"inconclusive",basis:"none",reason:"The replay path belongs to a stateful property generator"};
      }
      const {properties} = await import("../property/verifier.ts");
      const property = properties({
        runs,seed,path:replay?.path,numbers,
        collectionMaxLength:maxLength === undefined ? undefined : {list:maxLength,set:maxLength,map:maxLength},
        domain:data.carrier,deriveArguments:false,
      });
      const result = await property.verify(request);
      if (result.verdict === "passed") return {...result,verdict:"inconclusive",reason:"No counterexample in the observed sample"};
      return result;
    },
  }, "pbt");
  const checks = [{selection,verifier}];
  if (replay?.path === undefined) {
    checks.push({selection:{...selectRefinementVerifier({kind:"examples"}),scope:scopeIdentity,observations},
      verifier:examples({cases:{domain:data.carrier.declaration},numbers})});
  }
  return checks;
}
