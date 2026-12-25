import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { verify } from "../packages/kernel/dist/index.js";
import { specification, verifyManaged, verifyManagedChecks } from "./managed-evidence-scenario.mjs";

const source = specification.replace('  type Strict', `  type Timeout(state:Int, cmd:Command):point product next:Int,output:Int end product =
    record next:state,output:0 end record
  end type
  type Strict`).replace("  refinement Approximate", `  refinement ExpectedTimeout abstract initial Evidence.Init step Evidence.Timeout end abstract
    concrete "../machine.mjs" gluing Evidence.Strict carrier Evidence.Carrier scope Evidence.TraceScope sampling Evidence.Data
  end refinement
  refinement Approximate`).replace(/  refinement Approximate[\s\S]*end refinement\n/u, "");

const artifact = `import { appendFileSync } from "node:fs";
const opener = Symbol.for("@archeonis/unvibe-sut-api/v1/open-session");
const inspect = Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state");
export default function subject() {}
subject[opener] = ({configuration,environment,host,projectRoot,signal})=>{
  const record = value=>appendFileSync(projectRoot+"/calls.log",value+"\\n");
  record("open:"+configuration);
  return {
    observations:"host",
    async reset(initial) {
      let [state] = initial.initialStates;
      record("reset:"+configuration+":"+state+":"+initial.setup.value);
      if (state !== 0n || initial.setup.value !== 41n || environment.now() !== 0 ||
          environment.fault("seed") !== "ready") throw new Error("Reset did not restore the authored row");
      if (globalThis.onControlledReset) globalThis.onControlledReset(signal);
      if (signal?.aborted) signal.throwIfAborted();
      return {
        [inspect]() { return host.recordValue({count:state}); },
        step({payload}) {
          const outcome = environment.fault("dependency");
          if (globalThis.failControlledCommand) throw new Error("A controlled dependency crashed");
          if (configuration === "missed-retry") return 0n;
          if (configuration === "unexpected-choice") {
            try { environment.schedule("extra-decision"); } catch {}
          }
          const decision = environment.schedule("recovery");
          const now = environment.advance("complete");
          record("command:"+outcome+":"+decision+":"+now);
          if (decision === "timeout") return 0n;
          state += payload;
          return payload;
        },
      };
    },
    close() {
      record("close:"+configuration);
      if (environment) {
        try { environment.now(); } catch { return; }
        throw new Error("The trial must end before close");
      }
    },
  };
};`;

function profile(configuration, refinement = "Exact", decision = "retry", atMs = 5, fault = "transient") {
  return {refinement:"Evidence."+refinement,configuration,environment:{version:1,startMs:0,steps:[
    {kind:"fault",label:"seed",outcome:"ready"},
    {kind:"fault",label:"dependency",outcome:fault},
    {kind:"schedule",label:"recovery",outcome:decision},
    {kind:"clock",label:"complete",atMs},
  ]}};
}

export async function auditControlledSut(root,cli) {
  await mkdir(join(root,"spec"),{recursive:true});
  await writeFile(join(root,"spec/evidence.uv"),source);
  await writeFile(join(root,"machine.mjs"),artifact);
  const config = join(root,"package.json");
  const profiles = [profile("recovery"),profile("timeout","ExpectedTimeout","timeout",12),
    profile("healthy","Exact","proceed",1,"healthy"),profile("unexpected-choice"),profile("missed-retry")];
  const configure = rows=>writeFile(config,JSON.stringify({unvibe:{sut:rows}}));
  await configure(profiles);
  const log = join(root,"calls.log");
  const reset = ()=>writeFile(log,"");
  const calls = async ()=>(await readFile(log,"utf8")).trim().split("\n");
  const evidenceFile = "controlled-replay.json";
  const evidence = data=>writeFile(join(root,evidenceFile),JSON.stringify(data));
  const transcripts = new Map();
  for (const [configuration,refinement] of [["recovery","Exact"],["timeout","ExpectedTimeout"],["healthy","Exact"]]) {
    const key = "Evidence."+refinement+"@"+configuration;
    await reset();
    const check = verifyManaged(root,cli,key,"--seed","83143");
    assert.equal(check.verdict,"inconclusive");
    const saved = check.detail.samplingReplay;
    assert.equal(saved.version,3);
    const input = saved.cases[0];
    const transcript = JSON.parse(input.environment);
    transcripts.set(configuration,{input,transcript});
    assert.deepEqual(transcript.consumed,profiles.find(row=>row.configuration === configuration).environment.steps);
    await evidence(saved);
    await reset();
    const repeated = verifyManaged(root,cli,key,"--coverage-replay",evidenceFile);
    assert.equal(repeated.detail.replayed,true);
    assert.deepEqual(repeated.detail.samplingReplay.cases,saved.cases);
    const recorded = await calls();
    assert.equal(recorded[0],"open:"+configuration);
    assert.equal(recorded.at(-1),"close:"+configuration);
    assert.equal(recorded.filter(line=>line === "reset:"+configuration+":0:41").length,saved.cases.length);
  }
  assert.notEqual(transcripts.get("healthy").input.observation,transcripts.get("timeout").input.observation);
  const failureKey = "Evidence.Exact@missed-retry";
  const failures = verifyManagedChecks(root,cli,failureKey,"--seed","83143");
  for (const {key,result} of failures) {
    assert.equal(result.verdict,"refuted");
    assert.equal(result.detail.replayed,true);
    const saved = result.detail.samplingReplay;
    const failure = saved.cases[0];
    const transcript = JSON.parse(failure.environment);
    assert.deepEqual(transcript.consumed,profiles.at(-1).environment.steps.slice(0,2));
    await evidence(saved);
    const repeat = verifyManagedChecks(root,cli,failureKey,"--coverage-replay",evidenceFile);
    assert.equal(repeat.length,1);
    assert.equal(repeat[0].key,key);
    assert.equal(repeat[0].result.verdict,"refuted");
    assert.equal(repeat[0].result.detail.replayed,true);
    const tampered = {...transcript,consumed:[transcript.consumed[0],{...transcript.consumed[1],outcome:"healthy"}]};
    await evidence({...saved,cases:[{...failure,environment:JSON.stringify(tampered)}]});
    assert.equal(verifyManagedChecks(root,cli,failureKey,"--coverage-replay",evidenceFile)[0].result.verdict,"invalid");
    const {environment,...legacy} = failure;
    await evidence({...saved,version:2,cases:[legacy]});
    assert.equal(verifyManagedChecks(root,cli,failureKey,"--coverage-replay",evidenceFile)[0].result.verdict,"invalid");
  }
  const wrongChoice = verifyManaged(root,cli,"Evidence.Exact@unexpected-choice","--seed","83143");
  assert.equal(wrongChoice.verdict,"invalid");
  assert.equal(wrongChoice.basis,"none");
  assert.match(wrongChoice.reason,/environment schedule/u);
  assert.equal(wrongChoice.detail?.samplingReplay,undefined);

  const key = "Evidence.Exact@recovery";
  const saved = verifyManaged(root,cli,key,"--seed","83143").detail.samplingReplay;
  await evidence(saved);
  await configure([profile("recovery","Exact","retry",6),...profiles.slice(1)]);
  assert.equal(verifyManaged(root,cli,key,"--coverage-replay",evidenceFile).verdict,"invalid");
  await configure(profiles);
  async function lifecycle(induce,signal) {
    await reset();
    try {
      induce();
      const outcome = await verify({projectRoot:root,obligations:[key],persist:false,coverageReplay:{obligation:key,path:evidenceFile},signal})
        .catch(error=>error);
      if (signal) {
        assert.equal(signal.aborted,true);
        assert.equal(outcome,signal.reason);
      } else {
        const result = outcome?.obligations?.[0]?.checks?.[0]?.result;
        assert.equal(result?.verdict,"execution-fault",String(outcome));
        assert.equal(result.basis,"none");
      }
      assert.deepEqual(await calls(),["open:recovery","reset:recovery:0:41","close:recovery"]);
    } finally {
      delete globalThis.failControlledCommand;
      delete globalThis.onControlledReset;
    }
  }
  const controller = new AbortController();
  await lifecycle(()=>{ globalThis.onControlledReset = signal=>{
    assert.equal(signal,controller.signal);
    controller.abort(new Error("Fixture cancelled during reset"));
  }; },controller.signal);
  await lifecycle(()=>{ globalThis.failControlledCommand = true; });
  return transcripts;
}
