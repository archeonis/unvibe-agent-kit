import { encodePoint, recordPoint, unit, type Point } from "@archeonis/unvibe-language";
import { withExecutableSession, SutSessionError, sessionFault } from "../bindings/sut-session.ts";
import { decode, encode } from "../bindings/host-points.ts";
import { samplingRuntime } from "../bindings/fast-check-runtime.ts";
import { argumentsFor } from "../specification/case-domain.ts";
import { OracleError, pointOracleFromSpecification } from "../specification/point-oracle.ts";
import { callObservation, coverageRun, coverageSearch, currentCoverageReplay, scopedReplay,
  type CoverageCase, type CoveragePredicate, type CoverageReplay } from "./sampling-coverage.ts";
import type { SharedScope } from "./shared-scope.ts";
import type { VerifierRequest, VerifierResult } from "./verifier-kernel.ts";

class OperationMismatch extends Error {
  constructor(readonly row:CoverageCase) { super("Observed operation violates the refinement"); }
}

export async function verifyScopedOperation(request:VerifierRequest, scope:SharedScope, options:{
  carrier:readonly string[]; inputs:readonly string[]; numbers:boolean; runs?:number; seed?:number; path?:string;
  replay?:CoverageReplay; coverage?:{declaration:string;predicate:CoveragePredicate;budget:number};
}):Promise<VerifierResult> {
  const {claim} = request;
  const {replay,numbers} = options;
  const scopeId = scope.identity.digest;
  const oracle = pointOracleFromSpecification(claim.model.specification,{entry:claim.entry,
    declaration:JSON.parse(claim.declarationId) as string[],scope:scope.evaluation});
  const open = (reason:string) => ({verdict:"inconclusive",basis:"none",reason} as const);
  const invalid = (reason:string) => ({verdict:"invalid",basis:"none",reason} as const);
  if (replay && !currentCoverageReplay(request,replay,scopeId)) return invalid("Saved sampling scope or inputs changed");
  if (scope.operations && !request.sut) return invalid("Operation setup rows require a managed SUT");
  const carrier = new Set(options.carrier);
  const rows = new Map<string,{args:readonly Point[];setup:Point;input:readonly string[];expected:Point}>();
  for (const {input,setup} of scope.operations ?? scope.evaluation.carrier.items.map(input=>({input,setup:unit}))) {
    const args = argumentsFor(input,oracle.parameters.length);
    if (!carrier.has(encodePoint(input)) || !args) {
      return invalid("The sampling scope contains an operation row outside the concrete contract");
    }
    let expected:Point;
    try {
      if (!oracle.admits(args)) return invalid("The sampling scope contains an operation row outside the abstract contract");
      expected = oracle.expected(args);
    }
    catch (error) {
      if (!(error instanceof OracleError)) throw error;
      return open("The scoped operation is not constructive for an admitted row: "+error.message);
    }
    const identity = encodePoint(recordPoint({input,setup}));
    rows.set(identity,{args,setup,input:args.map(encodePoint),expected});
  }
  if (!rows.size) return open("The declared finite operation sample set is empty");
  if (replay?.cases.some(row=>!row.initial || JSON.stringify(rows.get(row.initial)?.input) !== JSON.stringify(row.input) ||
    row.target !== undefined || row.prefix !== undefined || row.observation === null && row.failure === undefined)) {
    return invalid("Saved operation case is outside the sampling scope");
  }

  const coverage = options.coverage;
  const measured = coverageRun(coverage?.predicate ?? (()=>({value:true})),coverage?.declaration ?? scope.identity.declaration,request,scopeId);
  const report = () => {
    const {evidence,...samplingCoverage} = measured.report();
    return {...(coverage ? {samplingCoverage:{...samplingCoverage,...(evidence ? {evidence} : {})}} : {}),
      ...(evidence ? {samplingReplay:evidence} : {})};
  };
  try {
    const withCases = <T>(use:(execute:(initial:string)=>Promise<CoverageCase>)=>Promise<T>) =>
      withExecutableSession(request,request.sut,async (implementation,reset,read)=>{
        if (!implementation) throw new SutSessionError("Selected SUT is not callable");
        return use(async initial=>{
          const {args,setup,input} = rows.get(initial)!;
          const parameters = args.map(value=>encode(value,numbers));
          const callable = reset ? await reset({kind:"operation",arguments:parameters,setup:encode(setup,numbers)}) : implementation;
          if (typeof callable !== "function") throw new SutSessionError("The initialized operation is not callable");
          let raw:unknown;
          try { raw = await Reflect.apply(callable,undefined,parameters); }
          catch { return {input,initial,observation:null,failure:"The implementation threw instead of returning the specified point"}; }
          const actual = read ? read(raw,numbers) : decode(raw,numbers);
          const result = oracle.judge(args,actual);
          const point = callObservation(args,actual);
          if (!result.ok) return {input,initial,observation:null,failure:JSON.stringify([result.reason,encodePoint(point)])};
          measured.add(args,point,undefined,initial);
          return {input,initial,observation:encodePoint(point)};
        });
      },options.inputs);
    const refuted = (row:CoverageCase):VerifierResult => ({verdict:"refuted",basis:"empirical",
      detail:{replayed:true,samplingReplay:scopedReplay(request,scopeId,[row]),failure:row.failure!}});
    if (replay) return withCases(async execute=>{
      let failure:CoverageCase | undefined;
      for (const row of replay.cases) {
        const actual = await execute(row.initial!);
        if (actual.observation !== row.observation || actual.failure !== row.failure) {
          return {verdict:"inconclusive",basis:"empirical",reason:"Saved operation observation did not repeat"};
        }
        if (row.failure !== undefined) failure = row;
      }
      return failure ? refuted(failure) : {verdict:"inconclusive",basis:"empirical",reason:"Rechecked the saved sample",detail:{...report(),replayed:true}};
    });
    const fc = await samplingRuntime(request.projectRoot,"pbt",request.confirmInputs);
    const cases = [...rows.keys()];
    const guidance = coverage ? coverageSearch(coverage.predicate,[],cases.map((key,index)=>{
      const {args,expected} = rows.get(key)!;
      return {input:index,observation:callObservation(args,expected)};
    }),coverage.budget,true) : undefined;
    const examples = [...new Set([...(guidance?.targets ?? []),0,cases.length-1])].map(index=>[index] as [number]);
    const result = await withCases(async execute=>{
      const property = fc.asyncProperty(fc.integer({min:0,max:cases.length-1}),async index=>{
        const row = await execute(cases[index]);
        if (row.failure === undefined) return true;
        throw new OperationMismatch(row);
      });
      return fc.check(property,{seed:options.seed ?? 41,path:options.path,numRuns:options.path === undefined ? examples.length+(options.runs ?? 200) : 1,
        endOnFailure:options.path !== undefined,examples});
    });
    if (!result.failed) return {verdict:"inconclusive",basis:"empirical",reason:"No counterexample in the observed sample",detail:report()};
    if (!(result.errorInstance instanceof OperationMismatch)) throw result.errorInstance;
    if (!result.counterexample) return open("Sampling did not supply a reproducible operation case");
    const actual = await withCases(execute=>execute(cases[result.counterexample![0]]));
    return actual.failure === result.errorInstance.row.failure ? refuted(actual) : open("The operation violation did not repeat");
  } catch (error) {
    if (error instanceof SutSessionError) return sessionFault(error);
    throw error;
  }
}
