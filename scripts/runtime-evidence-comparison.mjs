import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { monitorRuntimePrefix } from "@archeonis/unvibe-kernel/model";
import { unit } from "@archeonis/unvibe-language";
import { verifyManagedChecks } from "./managed-evidence-scenario.mjs";

const edge = (from,to,label) => `record source:${from},target:${to},observation:Variant("Visible",
  record label:"${label}",input:unit,output:unit end record) end record`;
const graph = (name,labels,edges) => `type ${name}:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Unit)) =
    record nodes:set[0,1,2,3],initial:set[0],terminal:set[2],labels:set[${labels.map(label=>JSON.stringify(label))}],
      inputLabels:set["Request"],edges:set[${edges}] end record end type`;
const specification = `import Behavior.*
module RuntimeEvidence requires Behavior.* end requires
  type Command = sum Apply:Int end sum end type
  type Init:point Int = 0 end type
  type Step(state:Int, cmd:Command):point product next:Int,output:Int end product =
    record next:2,output:0 end record
  end type
  type Gluing(a:Int,c:Int) = a=c end type
  type Carrier:point product abstractStates:Set(Int),concreteStates:Set(Int),commands:Set(Command) end product =
    record abstractStates:set[0,2],concreteStates:set[0,2],commands:set[Variant("Apply",0)] end record
  end type
  type Scope:point product kind:String,runs:Int,maxSteps:Int end product =
    record kind:"traces",runs:4,maxSteps:1 end record
  end type
  type Data:point product carrier:Set(Int),maxSteps:Int,traces:Set(product state:Int,setup:Int,commands:List(Command) end product) end product =
    record carrier:set[0,2],maxSteps:1,traces:set[record state:0,setup:17,commands:[Variant("Apply",0)] end record] end record
  end type
  ${graph("TimingModel",["Request","Retry","Reply"],[edge(0,1,"Request"),edge(1,3,"Retry"),edge(3,2,"Reply"),edge(1,2,"Reply")])}
  ${graph("RecoveryModel",["Request","Retry","Reply"],[edge(0,1,"Request"),edge(1,3,"Retry"),edge(3,2,"Reply")])}
  ${graph("AuthorizationModel",["Request","Denied","Granted"],[edge(0,1,"Request"),edge(1,2,"Denied")])}
  refinement Observed abstract initial RuntimeEvidence.Init step RuntimeEvidence.Step end abstract
    concrete "../service.mjs" gluing RuntimeEvidence.Gluing carrier RuntimeEvidence.Carrier scope RuntimeEvidence.Scope sampling RuntimeEvidence.Data
  end refinement
end module`;

const artifact = `import { appendFileSync } from "node:fs";
const opener = Symbol.for("@archeonis/unvibe-sut-api/v1/open-session");
const inspect = Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state");
export default function subject() {}
subject[opener] = ({configuration,environment,projectRoot})=>({
  reset(initial) {
    const [start] = initial.initialStates;
    if (start !== 0n || initial.setup !== 17n) throw new Error("Missing authored setup");
    const write = row=>appendFileSync(projectRoot+"/captured.jsonl",JSON.stringify(row)+"\\n");
    write({kind:"reset",initial:Number(start),setup:Number(initial.setup)});
    let state = start;
    let sequence = 0;
    let clock = 0;
    return {
      [inspect]() { return state; },
      step(command) {
        if (command.tag !== "Apply" || command.payload !== 0n) throw new Error("Unexpected command");
        const emit = (kind,label,next)=>{
          state = BigInt(next);
          write({kind,label,state:next,clock,sequence:sequence++});
        };
        emit("command","Request",1);
        const fault = environment.fault("dependency");
        clock++;
        const decision = environment.schedule("recovery");
        clock++;
        const authorization = configuration.startsWith("authorization");
        if (!authorization && fault === "transient" && decision === "retry" && configuration !== "recovery-defect") {
          emit("passive","Retry",3);
        }
        environment.advance("prompt");
        clock++;
        if (configuration === "timing-defect") { environment.advance("late"); clock++; }
        const unauthorizedGrant = configuration === "authorization-defect";
        emit("passive",authorization ? unauthorizedGrant ? "Granted" : "Denied" : "Reply",2);
        return unauthorizedGrant ? 1n : 0n;
      },
    };
  },
  close() {},
});`;

const cases = [
  {id:"timing",model:"TimingModel",defect:"missed-deadline",assumption:"Captured completion is stamped by the consumed virtual clock",deadline:true},
  {id:"recovery",model:"RecoveryModel",defect:"illegal-transition",assumption:"Retry attempts are emitted as ordered passive observations for a transient fault"},
  {id:"authorization",model:"AuthorizationModel",defect:"illegal-transition",assumption:"The authored unprivileged request has both a visible route and a scalar decision"},
];
const seed = 83143;
const runs = 4;
const schedule = {version:1,startMs:0,steps:[
  {kind:"fault",label:"dependency",outcome:"transient"},
  {kind:"schedule",label:"recovery",outcome:"retry"},
  {kind:"clock",label:"prompt",atMs:5},
  {kind:"clock",label:"late",atMs:11},
]};

export async function compareRuntimeEvidence(root,cli,{only,installed = false} = {}) {
  const experiments = only === undefined ? cases : cases.filter(one=>one.id === only);
  assert.ok(experiments.length,"Expected at least one runtime evidence experiment");
  await mkdir(join(root,"spec"),{recursive:true});
  await writeFile(join(root,"spec/runtime.uv"),specification);
  await writeFile(join(root,"service.mjs"),artifact);
  const profiles = experiments.flatMap(({id})=>["clean","defect"].map(variant=>({
    refinement:"RuntimeEvidence.Observed",configuration:id+"-"+variant,environment:schedule,
  })));
  await writeFile(join(root,"package.json"),JSON.stringify({unvibe:{sut:profiles,
    ...(installed ? {plugins:[{package:"@archeonis/unvibe-plugin-fast-check"}]} : {}),
  }}));
  const log = join(root,"captured.jsonl");
  const clearLog = ()=>writeFile(log,"");
  async function capture() {
    const [init,...rest] = (await readFile(log,"utf8")).trim().split("\n").map(line=>JSON.parse(line));
    assert.deepEqual(init,{kind:"reset",initial:0,setup:17});
    const reset = rest.findIndex(row=>row.kind === "reset");
    return (reset < 0 ? rest : rest.slice(0,reset)).map(row=>({...row,state:BigInt(row.state),input:unit,output:unit}));
  }
  async function monitor(one,observations,transcript) {
    const started = performance.now();
    const result = await monitorRuntimePrefix({projectRoot:root,specification:"spec/runtime.uv",
      declaration:"RuntimeEvidence."+one.model,initialState:0n,capture:"complete",observations,
      ...(one.deadline ? {deadline:{trigger:"Request",response:"Reply",withinMs:10,clock:{schedule,transcript}}} : {}),
    });
    return {result,elapsedMs:Math.round(performance.now()-started)};
  }
  const findings = [];
  for (const one of experiments) {
    for (const variant of ["clean","defect"]) {
      const bad = variant === "defect";
      const configuration = one.id+"-"+variant;
      const key = "RuntimeEvidence.Observed@"+configuration;
      await clearLog();
      const started = performance.now();
      const baseline = verifyManagedChecks(root,cli,key,"--seed",String(seed));
      const jointBaselineElapsedMs = Math.round(performance.now()-started);
      // The first complete capture is a shared representative. Each saved method
      // case must independently recreate it before receiving monitor evidence.
      const representativeTrace = await capture();
      assert.deepEqual(new Set(baseline.map(row=>row.key)),new Set(["pbt","mbt"]));
      const report = {configuration,jointBaselineElapsedMs,assumption:one.assumption,methods:{}};
      for (const {key:method,result} of baseline) {
        const baselineFinds = one.id === "authorization" && bad;
        assert.equal(result.verdict,baselineFinds ? "refuted" : "inconclusive");
        assert.equal(result.basis,"empirical");
        assert.equal(result.detail.seed,seed);
        if (!baselineFinds) {
          assert.equal(result.reason,"No counterexample in the observed sample");
          assert.ok(result.detail.attempts >= runs);
        }
        const replay = result.detail.samplingReplay;
        assert.equal(replay.version,3);
        const saved = replay.cases[0];
        await writeFile(join(root,"comparison-case.json"),JSON.stringify({...replay,cases:[saved]}));
        const first = await monitor(one,representativeTrace,saved.environment);
        assert.equal(first.result.status,bad ? "refuted" : "observed");
        assert.equal(first.result.reason,bad ? one.defect : "consistent-prefix");
        await clearLog();
        const startedReplay = performance.now();
        const [repeated] = verifyManagedChecks(root,cli,key,"--coverage-replay","comparison-case.json");
        const replayElapsedMs = Math.round(performance.now()-startedReplay);
        assert.equal(repeated.key,method);
        assert.equal(repeated.result.detail.replayed,true);
        assert.equal(repeated.result.verdict,result.verdict);
        const repeatedTrace = await capture();
        assert.deepEqual(repeatedTrace,representativeTrace);
        const second = await monitor(one,repeatedTrace,saved.environment);
        assert.deepEqual(second.result,first.result);
        report.methods[method] = {...(baselineFinds ? {confirmedCounterexample:true} : {attempts:result.detail.attempts}),verdict:result.verdict,replayed:true,replayElapsedMs,
          scope:replay.scope,environment:JSON.parse(saved.environment).schedule,monitor:{reason:first.result.reason,
            elapsedMs:first.elapsedMs,replayElapsedMs:second.elapsedMs,model:first.result.modelDigest,prefix:first.result.observedPrefix,
            ...(first.result.deadlineMs === undefined ? {} : {deadlineMs:first.result.deadlineMs})}};
      }
      findings.push(report);
    }
  }
  return {seed,runs,findings};
}
