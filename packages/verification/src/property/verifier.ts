import { __version as fastCheckVersion } from "fast-check";
import { encodePoint } from "@archeonis/unvibe-language";
import { withSelectedExecutable } from "../bindings/selected-executable.ts";
import { pointOracleFromSpecification, OracleError } from "../specification/point-oracle.ts";
import type { Verifier, VerifierResult } from "../refinement/verifier-kernel.ts";
import { PropertyCounterexample, runPointProperties, type PropertyTestOptions } from "./property.ts";

export type PropertyVerifierOptions = Pick<PropertyTestOptions,"runs"|"seed"|"path"|"numbers"|"bounds"|"samples"> & Readonly<{inputs?:readonly string[]}>;

/** Sample a named point contract with the existing property runner. */
export function properties({runs=200,seed=0x756e7669,path,numbers=false,bounds={min:-1000n,max:1000n},samples=20_000,inputs=[]}: PropertyVerifierOptions = {}): Verifier {
  const limits = Object.freeze({min:bounds.min,max:bounds.max});
  const tracked = Object.freeze([...inputs]);
  return {
    descriptor:{id:"unvibe-properties",version:`2:${fastCheckVersion}:${process.version}`,inputs:tracked,capabilities:[{target:"executable",bases:["empirical"]}],
      settings:{runs,seed,path:path ?? null,numbers,samples,bounds:[limits.min.toString(),limits.max.toString()]}},
    async verify(request):Promise<VerifierResult> {
      const {claim} = request;
      try {
        const oracle = pointOracleFromSpecification(claim.model.specification,{entry:claim.entry,declaration:JSON.parse(claim.declarationId) as string[]});
        const run = (seed:number,path?:string)=>withSelectedExecutable(request,async (implementation)=>{
          if (!implementation) throw new OracleError("Selected export is not callable");
          await runPointProperties(oracle,{implementation,runs:path === undefined ? runs : 1,seed,path,numbers,bounds:limits,samples});
        },tracked);
        try { await run(seed,path); }
        catch (error) {
          if (!(error instanceof PropertyCounterexample)) throw error;
          const args = error.args.map((point)=>encodePoint(point));
          let replayed = false;
          try { await run(error.seed,error.path); }
          catch (replay) {
            replayed = replay instanceof PropertyCounterexample && replay.message === error.message &&
              JSON.stringify(replay.args.map((point)=>encodePoint(point))) === JSON.stringify(args);
          }
          if (!replayed) return {verdict:"inconclusive",basis:"none",reason:"Generated counterexample did not replay from a fresh module"};
          return {verdict:"refuted",basis:"empirical",reason:error.message,
            detail:{provenance:"specification-derived",args,seed:error.seed,path:error.path,shrinks:error.shrinks}};
        }
        return path === undefined ? {verdict:"passed",basis:"empirical",detail:{provenance:"specification-derived",runs,seed,path:null}}
          : {verdict:"inconclusive",basis:"none",reason:"Replay did not reproduce a violation"};
      } catch(error) {
        if (error instanceof OracleError) return {verdict:"inconclusive",basis:"none",reason:error.message};
        throw error;
      }
    },
  };
}
