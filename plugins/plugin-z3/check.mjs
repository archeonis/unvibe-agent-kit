import { init } from "z3-solver";
import dependency from "z3-solver/package.json" with {type:"json"};
import { translate, translationRevision, Unsupported, WorkLimit } from "./translate.mjs";

const solverEvidence = Object.freeze({conclusion:"unsat",translationRevision});
const runtime = () => initialized ??= init();
let initialized;

function open(diagnostic,reason) {
  return {status:"inconclusive",diagnostic,reason};
}

export function createPlugin({timeoutMs=5000} = {}) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60_000) {
    throw new TypeError("Scalar solve timeout must be between 1 and 60000 milliseconds");
  }
  return {modelChecks:{scalar:{
    engine:{name:"Z3",version:dependency.version},
    async check(request,host,signal) {
      if (signal?.aborted) return open("cancelled","The scalar check was cancelled");
      if (request.witness !== undefined || request.replay !== undefined) {
        return {status:"unsupported",reason:"The native evaluator handles scalar assignment replay"};
      }
      const {Context} = await runtime();
      const ctx = new Context("unvibe");
      const limit = request.scope.workLimit ?? 10_000;
      let plan;
      try {
        plan = translate(ctx,request,host,limit);
      } catch (error) {
        if (error instanceof Unsupported) return {status:"unsupported",diagnostic:"unsupported-fragment",reason:error.message};
        if (error instanceof WorkLimit) return open("work-limit",error.message);
        throw error;
      }
      const solver = new ctx.Solver("QF_LIA");
      solver.set("timeout",timeoutMs);
      solver.set("rlimit",Math.min(limit*40,10_000_000));
      function unresolved() {
        const reason = solver.reasonUnknown();
        if (/timeout|canceled/u.test(reason)) return open("timeout","The scalar check reached its time limit");
        if (/resource|rlimit/u.test(reason)) return open("work-limit","The scalar solver exhausted its work limit");
        return open("solver-unknown","The scalar solver returned unknown");
      }
      try {
        const primary = await solver.check(plan.search);
        if (signal?.aborted) return open("cancelled","The scalar check was cancelled");
        if (primary === "unknown") return unresolved();
        const existence = request.claim.kind === "inhabitation";
        if (primary === "sat") {
          const model = solver.model();
          try {
            const values = Object.fromEntries(plan.picks.map(({id,sort,value})=>{
              const observed = model.eval(value,true);
              const exact = sort === "int" ? observed.value() : ctx.isTrue(observed);
              return [id,host.encodeValue(exact)];
            }));
            const assignment = {kind:"assignment",values};
            return existence ? {status:"verified",witness:assignment} : {status:"refuted",counterexample:assignment};
          } finally {
            model.release();
          }
        }
        const secondary = await solver.check(plan.open);
        if (signal?.aborted) return open("cancelled","The scalar check was cancelled");
        if (secondary === "unknown") return unresolved();
        if (secondary === "sat") return open("undefined-semantics","A relevant scalar valuation has undefined semantics");
        return existence ? {status:"refuted",counterexample:{kind:"absence"},solver:solverEvidence}
          : {status:"verified",solver:solverEvidence};
      } finally {
        solver.release();
      }
    },
  }}};
}

export default createPlugin();
