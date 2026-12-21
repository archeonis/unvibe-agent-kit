import { __version as fastCheckVersion } from "fast-check";
import { encodePoint } from "@archeonis/unvibe-language";
import { withSelectedExecutable } from "../bindings/selected-executable.ts";
import { pointOracleFromSpecification, OracleError } from "../specification/point-oracle.ts";
import type { Verifier, VerifierResult } from "../refinement/verifier-kernel.ts";
import { PropertyCounterexample, runPointProperties, type PropertyTestOptions } from "./property.ts";

export type PropertyVerifierOptions = Pick<PropertyTestOptions,"runs"|"seed"|"path"|"numbers"|"bounds"|"samples">;

/** Sample a named point contract with the existing property runner. */
export function properties({runs=200,seed=0x756e7669,path,numbers=false,bounds={min:-1000n,max:1000n},samples=20_000}: PropertyVerifierOptions = {}): Verifier {
  const limits = Object.freeze({min:bounds.min,max:bounds.max});
  return {
    descriptor:{id:"unvibe-properties",version:`1:${fastCheckVersion}:${process.version}`,inputs:[],capabilities:[{target:"executable",bases:["empirical"]}],
      settings:{runs,seed,path:path ?? null,numbers,samples,bounds:[limits.min.toString(),limits.max.toString()]}},
    async verify(request):Promise<VerifierResult> {
      const {claim} = request;
      try {
        const oracle = pointOracleFromSpecification(claim.model.specification,{entry:claim.entry,declaration:JSON.parse(claim.declarationId) as string[]});
        return await withSelectedExecutable(request,async (implementation):Promise<VerifierResult>=>{
          if (!implementation) return {verdict:"invalid",basis:"none",reason:"Selected export is not callable"};
          await runPointProperties(oracle,{implementation,runs,seed,path,numbers,bounds:limits,samples});
          return {verdict:"passed",basis:"empirical",detail:{provenance:"specification-derived",runs,seed,path:path ?? null}};
        });
      } catch(error) {
        if (error instanceof PropertyCounterexample) return {verdict:"refuted",basis:"empirical",reason:error.message,
          detail:{provenance:"specification-derived",args:error.args.map((point)=>encodePoint(point)),seed:error.seed,path:error.path,shrinks:error.shrinks}};
        if (error instanceof OracleError) return {verdict:"inconclusive",basis:"none",reason:error.message};
        throw error;
      }
    },
  };
}
