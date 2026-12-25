import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const model = `import Behavior.* import Coverage.*
module Shared requires Behavior.* Coverage.Trace end requires
  type Command = sum Warm:Unit,Read:Unit end sum end type
  type Setup = product mode:String,amount:Int end product end type
  type Concrete = product count:Int end product end type
  type Operation(n:Int):point Int = n+cardinality(Members(Int))-2 end type
  type Other(n:Int):point Int = n end type
  type Safe(n:Int) = n>=0 end type
  type Graph:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Int)) =
    record nodes:set[0,1,2],initial:set[0,1],terminal:set[2],labels:set["Warm","Read","Done"],inputLabels:set["Warm","Read"],edges:set[
      record source:0,target:2,observation:Variant("Visible",record label:"Warm",input:unit,output:2 end record) end record,
      record source:1,target:1,observation:Variant("Visible",record label:"Read",input:unit,output:1 end record) end record,
      record source:1,target:1,observation:Variant("Visible",record label:"Done",input:unit,output:1 end record) end record,
      record source:0,target:1,observation:Variant("Visible",record label:"Warm",input:unit,output:2 end record) end record
    ] end record
  end type
  type OtherGraph:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Int)) = Graph end type
  type Scope:point product carrier:Set(Int),maxSteps:Int,
      operations:Set(product input:Int,setup:Setup end product),
      traces:Set(product state:Int,setup:Setup,commands:List(Command) end product) end product =
    record carrier:set[2,1,0],maxSteps:1,
      operations:collect set n in set[0,1] yield record input:n,setup:record mode:"amount",amount:n end record end record end collect,
      traces:set[
        record state:0,setup:record mode:"cold",amount:0 end record,commands:[Variant("Warm",unit)] end record,
        record state:1,setup:record mode:"warm",amount:1 end record,commands:[Variant("Read",unit)] end record
      ] end record
  end type
  type Inputs:point Set(Int) = set[0,1] end type
  type Carrier:point product concreteStates:Set(Concrete) end product =
    record concreteStates:collect set n in set[0,1,2] yield record count:n end record end collect end record end type
  type Gluing(a:Int,c:Concrete) = a=c.count or (a=1 and c.count=2) end type
  type PassiveSeen(ts:Set(Coverage.Trace(Quote(Concrete),Quote(String),Quote(Unit),Quote(Int)))) =
    exists t in ts where exists e in t.events where e.kind="passive" end exists end exists
  end type
  type Calls:point product kind:String,runs:Int end product = record kind:"inputs",runs:2 end record end type
  type Traces:point product kind:String,maxSteps:Int,runs:Int end product = record kind:"traces",maxSteps:1,runs:2 end record end type
  type Finite:point product kind:String end product = record kind:"finite" end record end type
  type Depth:point product kind:String,maxSteps:Int end product = record kind:"depth",maxSteps:1 end record end type
  refinement OperationProof abstract constructive Shared.Operation end abstract scope Shared.Finite sampling Shared.Scope end refinement
  refinement OtherProof abstract constructive Shared.Other end abstract scope Shared.Finite sampling Shared.Scope end refinement
  refinement GraphProof abstract safety Shared.Graph end abstract scope Shared.Depth invariant Shared.Safe sampling Shared.Scope end refinement
  refinement OtherGraphProof abstract safety Shared.OtherGraph end abstract scope Shared.Depth invariant Shared.Safe sampling Shared.Scope end refinement
  refinement Call abstract operation Shared.Operation end abstract concrete "../subject.mjs"
    carrier Shared.Inputs scope Shared.Calls sampling Shared.Scope end refinement
  refinement Trace abstract behavior Shared.Graph end abstract concrete "../subject.mjs"
    gluing Shared.Gluing carrier Shared.Carrier scope Shared.Traces sampling Shared.Scope coverage Shared.PassiveSeen end refinement
end module`;

const sut = `
import {appendFileSync} from "node:fs";
const symbol = Symbol.for("@archeonis/unvibe-sut-api/v1/open-session");
const snapshot = Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state");
const note = (value)=>appendFileSync("ledger",value+"\\n");
const mutant = false;
const wrong = false;
export default function subject() {}
subject[symbol] = ({host,configuration})=>{
  note("open:"+configuration);
  return {
    observations:"host",
    reset(initial) {
      note("reset:"+initial.kind+":"+initial.setup.mode+":"+initial.setup.amount);
      if (initial.kind === "operation") {
        if (initial.arguments[0] !== initial.setup.amount) throw new Error("Uncorrelated setup");
        return n=>{note("call:"+n);return n+(mutant ? 2n : 1n);};
      }
      const state = initial.initialStates[0];
      if (state !== initial.setup.amount || initial.setup.mode !== (state===0n ? "cold" : "warm")) throw new Error("Uncorrelated setup");
      let actual = wrong ? 1n-state : state;
      return {
        [snapshot]() {return host.recordValue({count:actual});},
        poll() { return undefined; },
        step({tag}) {
          note("step:"+state+":"+tag);
          if (state===0n && tag!=="Warm" || state===1n && tag!=="Read") throw new Error("Forbidden trace");
          if (tag==="Warm") actual=2n;
          return mutant ? 0n : actual;
        }
      };
    },
    close(){note("close:"+configuration);}
  };
};
`;

export async function runSharedSutScopeScenario({root,cli,installed=false,proofs=false}) {
  await mkdir(join(root,"spec"),{recursive:true});
  const save = (path,value)=>writeFile(join(root,path),value);
  const specification = source=>save("spec/shared.uv",source);
  await specification(model);
  await save("subject.mjs",sut);
  const plugins = [];
  if (proofs) {
    for (const [kind,version,env] of [["alloy","6.2.0","UNVIBE_ALLOY_JAR"],["tlc","1.8.0","UNVIBE_TLC_JAR"]]) {
      assert.ok(process.env[env],env);
      const jar = resolve(process.env[env]);
      const sha256 = createHash("sha256").update(await readFile(jar)).digest("hex");
      const name = "@archeonis/unvibe-plugin-"+kind;
      plugins.push({package:name,setup:kind+".mjs"});
      await save(kind+".mjs","export default "+JSON.stringify({jar,sha256,version}));
      if (!installed) {
        await mkdir(join(root,"node_modules","@archeonis"),{recursive:true});
        await symlink(fileURLToPath(new URL("../plugins/plugin-"+kind,import.meta.url)),join(root,"node_modules",name),"dir");
      }
    }
  }
  await save("package.json",JSON.stringify({type:"module",unvibe:{plugins,sut:[
    {refinement:"Shared.Call",configuration:"test"},{refinement:"Shared.Trace",configuration:"test"}
  ]}}));
  const ledger = async ()=>readFile(join(root,"ledger"),"utf8").catch(error=>{
    if (error.code !== "ENOENT") throw error;
    return "";
  });
  function verify(key,...args) {
    const run = spawnSync(process.execPath,[cli,"verify","--json","--obligation","Shared."+key,...args],{cwd:root,encoding:"utf8",timeout:60_000});
    assert.ifError(run.error);
    assert.ok([0,1].includes(run.status),run.stderr);
    assert.ok(run.stdout.trim(),`${key} ${args.join(" ")}: ${run.stderr}`);
    return JSON.parse(run.stdout);
  }
  function check(report,key) {
    assert.ok(report.obligations,JSON.stringify(report));
    const checks = report.obligations[0].checks;
    const selected = key ? checks.find(c=>c.key===key) : checks[0];
    assert.ok(selected?.result,JSON.stringify(report));
    return selected;
  }
  const pbtProof = proofs ? ["--scope-proof","Shared.OperationProof"] : [];
  const mbtProof = proofs ? ["--scope-proof","Shared.GraphProof"] : [];
  if (proofs) {
    assert.match(verify("Call@test",...pbtProof).reason,/missing, stale or open/u);
    assert.equal(await ledger(),"");
    for (const key of ["OperationProof","OtherProof","GraphProof","OtherGraphProof"]) {
      const result = check(verify(key)).result;
      assert.equal(result.verdict,"passed",JSON.stringify(result));
      assert.equal(result.basis,"selected-specification");
    }
    assert.match(verify("Call@test","--scope-proof","Shared.OtherProof").reason,/another operation or behavior/u);
    assert.match(verify("Trace@test","--scope-proof","Shared.OtherGraphProof").reason,/another operation or behavior/u);
    assert.equal(await ledger(),"");
  }
  const call = check(verify("Call@test",...pbtProof));
  const trace = check(verify("Trace@test",...mbtProof),"mbt");
  assert.equal(call.result.basis,"empirical",JSON.stringify(call));
  assert.equal(trace.result.basis,"empirical",JSON.stringify(trace));
  if (proofs) assert.equal(trace.scopeProofs[0].obligation,"Shared.GraphProof");
  assert.equal(trace.result.detail.samplingCoverage.status,"open");
  const evidence = trace.result.detail.samplingReplay;
  assert.equal(evidence.version,2);
  assert.ok(evidence.cases.every(row=>typeof row.initial==="string"));
  const calls = await ledger();
  assert.match(calls,/reset:trace:cold:0\nstep:0:Warm/u);
  assert.match(calls,/reset:trace:warm:1\nstep:1:Read/u);
  assert.doesNotMatch(calls,/step:0:Read|step:1:Warm/u);
  await save("trace.json",JSON.stringify(evidence));
  const replay = check(verify("Trace@test","--coverage-replay","trace.json",...mbtProof),"mbt");
  assert.equal(replay.result.detail.replayed,true,JSON.stringify(replay));
  if (proofs) {
    const before = await ledger();
    assert.equal(check(verify("Trace@test","--coverage-replay","trace.json"),"mbt").result.verdict,"invalid");
    assert.equal(await ledger(),before);
  }

  if (!proofs) {
    const packageText = await readFile(join(root,"package.json"),"utf8");
    const config = JSON.parse(packageText);
    const name = "replay-only-sampler";
    await mkdir(join(root,"node_modules",name),{recursive:true});
    await save("node_modules/"+name+"/package.json",JSON.stringify({
      name,version:"1.0.0",type:"module",exports:{"./unvibe-plugin.json":"./unvibe-plugin.json"}
    }));
    await save("node_modules/"+name+"/unvibe-plugin.json",JSON.stringify({
      apiVersion:4,entry:"plugin.mjs",capabilities:[{kind:"sampling",id:"unused",protocol:"fast-check",families:["pbt","mbt"]}]
    }));
    await save("node_modules/"+name+"/plugin.mjs",'throw new Error("Replay must not load this sampler");');
    config.unvibe.plugins.push(name);
    await save("package.json",JSON.stringify(config));
    assert.equal(check(verify("Trace@test","--coverage-replay","trace.json"),"mbt").result.detail.replayed,true);
    await save("call.json",JSON.stringify(call.result.detail.samplingReplay));
    assert.equal(check(verify("Call@test","--coverage-replay","call.json"),"pbt").result.detail.replayed,true);
    await save("package.json",packageText);
  }

  await specification(model.replace("type Operation(n:Int)","type Operation(n:0)"));
  const admitted = await ledger();
  assert.equal(check(verify("Call@test"),"pbt").result.verdict,"invalid");
  if (proofs) assert.equal(check(verify("OperationProof")).result.verdict,"invalid");
  assert.equal(await ledger(),admitted);

  await specification(model.replace('commands:[Variant("Read",unit)]','commands:[Variant("Warm",unit)]'));
  const authored = await ledger();
  assert.match(verify("Trace@test").reason,/not reachable/u);
  assert.equal(await ledger(),authored);
  await specification(model);
  await save("subject.mjs",sut.replace("const wrong = false","const wrong = true"));
  const wrong = check(verify("Trace@test"),"mbt").result;
  assert.equal(wrong.verdict,"execution-fault");
  assert.doesNotMatch((await ledger()).slice(authored.length),/^step:/mu);

  const selectedScope = verify("Trace@test","--list").obligations[0].checks[0].selection.sampling.digest;
  await specification(model.replace("carrier:set[2,1,0]","carrier:set[0,2,1]"));
  assert.equal(verify("Trace@test","--list").obligations[0].checks[0].selection.sampling.digest,selectedScope);
  await specification(model);
  const changed = await ledger();
  assert.equal(check(verify("Trace@test","--coverage-replay","trace.json",...mbtProof),"mbt").result.verdict,"invalid");
  assert.equal(await ledger(),changed);
  await save("subject.mjs",sut.replace("const mutant = false","const mutant = true"));
  for (const [target,key] of [["Call@test","pbt"],["Trace@test","mbt"]]) {
    const broken = check(verify(target),key);
    assert.equal(broken.result.verdict,"refuted",JSON.stringify(broken));
    await save("failure.json",JSON.stringify(broken.result.detail.samplingReplay));
    const repeat = check(verify(target,"--coverage-replay","failure.json"),key);
    assert.equal(repeat.result.verdict,"refuted",JSON.stringify(repeat));
  }
  await save("subject.mjs",sut.replace("return {\n    observations", "let resets=0; return {\n    observations")
    .replace("reset(initial) {","reset(initial) { resets++;")
    .replace("return mutant ? 0n : actual;","return resets > 1 ? 0n : actual;"));
  const stateLeak = check(verify("Trace@test"),"mbt").result;
  assert.equal(stateLeak.verdict,"inconclusive");
  assert.match(stateLeak.reason,/fresh SUT session/u);
}
