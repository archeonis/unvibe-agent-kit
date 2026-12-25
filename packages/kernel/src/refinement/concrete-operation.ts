import { samplingVerifier } from "../bindings/fast-check-runtime.ts";
import { CollectionPoint, RecordPoint, decodePoint, encodePoint, findAstDeclaration, pointKey, type ResolvedModel } from "@archeonis/unvibe-language";
import { examples } from "../examples.ts";
import { resolveLinkedPoint, type DeclarationValue } from "./linked-point.ts";
import type { TraceSampling } from "./concrete-traces.ts";
import { selectRefinementVerifier } from "./select-verifier.ts";
import { snapshotEvidenceData, type Verifier } from "./verifier-kernel.ts";
import { argumentsFor } from "../specification/case-domain.ts";
import { coverageBudget, coveragePredicate, type CoverageReplay } from "./sampling-coverage.ts";
import type { SutConfiguration } from "./sut-configurations.ts";
import { verifyScopedOperation } from "./scoped-operation.ts";
import type { SharedScope } from "./shared-scope.ts";
import type { ModelAssignmentCase } from "./model-case.ts";

function numericSetting(value: unknown, min: number, max: number, name: string) {
  if (value === undefined) return undefined;
  if (typeof value !== "bigint" || value < BigInt(min) || value > BigInt(max)) throw new TypeError(`Invalid operation scope ${name}`);
  return Number(value);
}

export function concreteOperationVerifier(model: ResolvedModel, entry: string,
  data: Readonly<{ carrier: DeclarationValue; scope: DeclarationValue; coverage?: DeclarationValue; sut?:SutConfiguration; sampling?:SharedScope }>, replay?: TraceSampling, modelCase?:ModelAssignmentCase, savedCoverage?:CoverageReplay) {
  const scope = resolveLinkedPoint(model,entry,data.scope);
  if (!(scope instanceof RecordPoint) || scope.fields.kind !== "inputs") throw new TypeError("Expected an operation input scope");
  const encoding = scope.fields.integers;
  if (encoding !== undefined && encoding !== "bigint" && encoding !== "number") throw new TypeError("Invalid operation integer encoding");
  const numbers = encoding === "number";
  const runs = numericSetting(scope.fields.runs,1,10_000,"runs");
  const seed = replay?.seed ?? numericSetting(scope.fields.seed,-2147483648,2147483647,"seed");
  const maxLength = numericSetting(scope.fields.maxLength,0,128,"maxLength");
  const specificationCoverage = data.coverage && {
    declaration:data.coverage.declaration,predicate:coveragePredicate(model,entry,data.coverage,data.sampling?.evaluation),
    budget:coverageBudget(scope.fields.coverageSearch),replay:savedCoverage,
  };
  const scopeIdentity = encodePoint(scope);
  const inputs = [...new Set([...(data.sut?.inputs ?? []),...(modelCase?.verifier.descriptor.inputs ?? [])])];
  const observations = ["return-value"];
  const selection = {...selectRefinementVerifier({kind:"operation"}),scope:scopeIdentity,observations,...(data.sampling ? {sampling:data.sampling.identity} : {})};
  if (modelCase && modelCase.model !== model.digest) throw new TypeError("The saved assignment belongs to another specification");
  // Delay loading fast-check during inventory so projects without it can still list their checks.
  const verifier: Verifier = samplingVerifier({
    descriptor:{id:"unvibe-concrete-pbt",version:"1",inputs,
      capabilities:[{target:"executable",bases:["empirical"]}],
      settings:{strategy:selection.key,reason:selection.reason,scope:scopeIdentity,seed:seed ?? null,path:replay?.path ?? null,
        coverage:data.coverage?.declaration ?? null,sut:data.sut ?? null, ...(savedCoverage ? {savedCoverage:savedCoverage.cases.length} : {}),
        ...(modelCase ? {evidence:snapshotEvidenceData(modelCase.proof),source:snapshotEvidenceData(modelCase.verifier.descriptor)} : {})}},
    async verify(request) {
      if (replay?.path?.startsWith("pbt:")) {
        return {verdict:"inconclusive",basis:"none",reason:"The replay path belongs to a stateful property generator"};
      }
      if (data.sampling) {
        const carrier = resolveLinkedPoint(model,entry,data.carrier);
        if (!(carrier instanceof CollectionPoint && carrier.sort === "Set")) throw new TypeError("Expected an operation carrier set");
        return verifyScopedOperation(request,data.sampling,{carrier:carrier.items.map(encodePoint),inputs,numbers,runs,seed,
          path:replay?.path,replay:savedCoverage,coverage:specificationCoverage});
      }
      const {properties} = await import("../property/verifier.ts");
      if (modelCase) {
        const checked = await modelCase.verifier.verify(request);
        if (checked.verdict !== "passed") {
          return {verdict:checked.verdict === "refuted" ? "invalid" : checked.verdict,
            basis:"none",reason:checked.reason ?? "The saved model witness did not validate"};
        }
        const wire = modelCase.proof.values[modelCase.domain];
        const value = decodePoint(wire,{models:[model]});
        const carrier = resolveLinkedPoint(model,entry,data.carrier);
        const target = findAstDeclaration(model.specification,request.claim.declarationId);
        const args = target && argumentsFor(value,target.parameters.length);
        if (!args || !(carrier instanceof CollectionPoint && carrier.sort === "Set") ||
            !carrier.items.some(point=>pointKey(point) === pointKey(value))) {
          return {verdict:"invalid",basis:"none",reason:"The model witness is outside the operation's input carrier"};
        }
        return properties({inputs,numbers,runs:1,modelCase:{caseId:"model-witness",args}}).verify(request);
      }
      const property = properties({
        inputs,runs,seed,path:replay?.path,numbers,
        collectionMaxLength:maxLength === undefined ? undefined : {list:maxLength,set:maxLength,map:maxLength},
        domain:data.carrier,deriveArguments:false,specificationCoverage,
      });
      const result = await property.verify(request);
      if (result.verdict === "passed") return {...result,verdict:"inconclusive",reason:"No counterexample in the observed sample"};
      return result;
    },
  }, "pbt");
  const checks = [{selection,verifier}];
  if (!data.sampling && !data.sut && !modelCase && !savedCoverage && replay?.path === undefined) {
    checks.push({selection:{...selectRefinementVerifier({kind:"examples"}),scope:scopeIdentity,observations},
      verifier:examples({cases:{domain:data.carrier.declaration},numbers})});
  }
  return checks;
}
