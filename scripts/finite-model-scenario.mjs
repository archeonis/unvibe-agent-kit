import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function project(root, verify) {
  mkdirSync(join(root,"spec"),{recursive:true});
  const put = (file,data) => writeFileSync(join(root,"spec",file),typeof data === "string" ? data : JSON.stringify(data));
  function run(key,expected,extra=[]) {
    const child = verify(root,"--obligation",key,...extra);
    assert.ifError(child.error);
    const report = JSON.parse(child.stdout);
    assert.ok(report.obligations,child.stdout+child.stderr);
    const check = report.obligations[0].checks[0];
    assert.equal(check.result?.verdict,expected,JSON.stringify(check));
    assert.equal(child.status,expected === "passed" || expected === undefined ? 0 : 1,child.stderr);
    return check;
  }
  return {put,run};
}

const lts = `record nodes:set[0,1,2,3,9,10],initial:set[0,10],terminal:set[1],labels:set["Add"],inputLabels:set["Add"],
     edges:set[
       record source:0,target:1,observation:Variant("Tau",unit) end record,
       record source:10,target:1,observation:Variant("Tau",unit) end record,
       record source:1,target:2,observation:Variant("Visible",record label:"Add",input:unit,output:2 end record) end record,
       record source:1,target:3,observation:Variant("Visible",record label:"Add",input:unit,output:3 end record) end record,
       record source:2,target:1,observation:Variant("Tau",unit) end record
     ] end record`;
const machine = `let quiet=set[0,2,10] in
    let hidden=collect set s in quiet yield record context:record state:s,environment:unit end record,input:unit end record end collect in
    let add=record context:record state:1,environment:unit end record,input:unit end record in
    record states:set[0,1,2,3,9,10],initial:set[0,10],terminal:set[1],inputLabels:set["Add"],actions:map
      "Quiet"->record silent:true,contract:record domain:hidden,outcomes:
        collect set a in hidden yield record first:a,second:record next:Variant("Replace",1),output:1 end record end record end collect end record end record,
      "Add"->record silent:false,contract:record domain:set[add],outcomes:
        collect set n in set[2,3] yield record first:add,second:record next:Variant("Replace",n),output:n end record end record end collect end record end record
    end map end record`;
function counter(behavior, predicate = "s!=9") {
  const shape = behavior === "machine" ? "ValidMachine(Quote(Int),Quote(Unit),Quote(String),Quote(Unit),Quote(Int))"
    : "ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Int))";
  return `import Behavior.*
module Counter requires Behavior.* end requires
  type Alias = Behavior.${shape} end type
  type Model:point Alias = ${behavior === "machine" ? machine : lts} end type
  type Safe(s:Int) = ${predicate} end type
  type Wrong(s:String) = s="" end type
  type Written:point Set(Int) = set[0,1,2,3,10] end type
  type Missing:point Set(Int) = set[0,1,2,3] end type
  type Forgotten:point Set(Int) = set[0,1,2,10] end type
  type Exact:point product states:Set(product state:Int,depth:Int end product) end product =
    record states:set[record state:0,depth:0 end record,record state:10,depth:0 end record,
      record state:1,depth:1,parent:0 end record,record state:2,depth:2,parent:1 end record,
      record state:3,depth:2,parent:1 end record] end record
  end type
  type BadParent:point product states:Set(product state:Int,depth:Int end product) end product =
    record states:set[record state:0,depth:0 end record,record state:10,depth:0 end record,
      record state:1,depth:1,parent:2 end record,record state:2,depth:2,parent:1 end record,
      record state:3,depth:2,parent:1 end record] end record
  end type
  refinement Safety abstract safety Counter.Model end abstract scope Counter.Bounds end refinement
end module`;
}

export function runFiniteCounter(root,verify,{extended = false} = {}) {
  const {put,run} = project(root,verify);
  const key = "Counter.Safety";
  let source = counter("lts");
  let scope = {kind:"finite"};
  let extra = {};
  function refresh() {
    const declarations = Object.entries(scope).map(([field,value]) =>
      [field,typeof value === "number" ? "Int" : "String",JSON.stringify(value)]);
    const bounds = `type Bounds:point product ${declarations.map(([name,type]) => `${name}:${type}`).join(",")} end product =
      record ${declarations.map(([name,,value]) => `${name}:${value}`).join(",")} end record end type`;
    const witness = extra.witness ? ` witness ${extra.witness}` : "";
    put("counter.uv",source.replace('refinement Safety abstract safety Counter.Model end abstract scope Counter.Bounds end refinement',
      `${bounds} refinement Safety abstract safety Counter.Model end abstract scope Counter.Bounds
        invariant ${extra.invariant ?? "Counter.Safe"}${witness} end refinement`));
  }
  function config(bounds={kind:"finite"},settings={}) { scope = bounds; extra = settings; refresh(); }
  function write(updated) { source = updated; refresh(); }
  for (const behavior of ["lts","machine"]) {
    write(counter(behavior));
    config();
    const result = run(key,"passed").result;
    assert.equal(result.basis,"selected-specification");
    assert.deepEqual(result.detail.evidence.proof.states.map(x=>x.state).sort(),[0,1,2,3,5]);
    put("evidence.json",result.detail.evidence);
    assert.equal(run(key,"passed",["--model-replay","spec/evidence.json"]).result.detail.mode,"replay");
    config(undefined,{witness:"Counter.Written"});
    assert.equal(run(key,"passed").result.detail.mode,"authored");
  }

  if (extended) {
    config({kind:"depth",maxSteps:2},{witness:"Counter.Exact"});
    assert.equal(run(key,"passed").result.detail.mode,"authored");
  }
  write(counter("lts","s!=9 and s!=3"));
  config({kind:"depth",maxSteps:1});
  assert.deepEqual(run(key,"passed").result.detail.evidence.proof.states.map(x=>x.state).sort(),[0,1,5]);
  config({kind:"depth",maxSteps:2});
  const failure = run(key,"refuted").result.detail;
  assert.ok(["0","10"].includes(failure.path[0]));
  assert.deepEqual(failure.path.slice(1),["1","3"]);
  put("evidence.json",failure.evidence);
  assert.equal(run(key,"refuted",["--model-replay","spec/evidence.json"]).result.detail.mode,"replay");

  if (!extended) return;
  put("evidence.json",{...failure.evidence,proof:{kind:"trace",states:['["unvibe-point-v1",["int","0"]]'],transitions:[]}});
  assert.match(run(key,"invalid",["--model-replay","spec/evidence.json"]).result.reason,/safe state/u);
  config({kind:"depth",maxSteps:0});
  assert.deepEqual(run(key,"passed").result.detail.evidence.proof.states.map(x=>x.state),[0,5]);
  write(counter("lts","s!=10"));
  assert.deepEqual(run(key,"refuted").result.detail.path,["10"]);
  write(counter("lts"));
  for (const [witness,reason] of [["Missing",/initial/u],["Forgotten",/enabled successor/u],["BadParent",/preceding depth/u]]) {
    config(undefined,{witness:`Counter.${witness}`});
    assert.match(run(key,"invalid").result.reason,reason);
  }
  config({kind:"finite",workLimit:1});
  assert.match(run(key,"inconclusive").result.reason,/work limit/u);
  config();
  run(key,"passed");
  for (const [scope,extra] of [
    [{kind:"depth",maxSteps:0},{}],
    [{kind:"finite"},{witness:"Counter.Written"}],
  ]) {
    config(scope,extra);
    const listed = verify(root,"--list","--obligation",key);
    assert.equal(listed.status,0,listed.stdout+listed.stderr);
    assert.equal(JSON.parse(listed.stdout).obligations[0].checks[0].freshness,"stale");
  }
  config();
  write(counter("lts","s<=10"));
  const stale = verify(root,"--list","--obligation",key);
  assert.equal(stale.status,0,stale.stdout+stale.stderr);
  assert.equal(JSON.parse(stale.stdout).obligations[0].checks[0].freshness,"stale");
  for (const [scope,invariant,reason] of [
    [{kind:"depth",maxSteps:-1},"Counter.Safe",/maxSteps between 0 and 2000/u],
    [{kind:"finite",maxSteps:1},"Counter.Safe",/A finite scope has no maxSteps/u],
    [{kind:"finite"},"Counter.Wrong",/state sort/u],
    [{kind:"finite"},"Counter.Unknown",/Unknown/u],
  ]) {
    config(scope,{invariant});
    const rejected = verify(root,"--list");
    assert.equal(rejected.status,1,rejected.stdout+rejected.stderr);
    assert.match(JSON.parse(rejected.stdout).reason,reason);
  }
}

export function runFiniteHandshake(root,verify,example) {
  const {put,run} = project(root,verify);
  const handshake = readFileSync(example,"utf8")
    .replace(/^import "\.\.\/stdlib\/(\w+)\.uv"$/gmu,(_,name)=>`import ${name[0].toUpperCase()+name.slice(1)}.*`);
  put("handshake.uv",handshake);
  const shape = "Behavior.ValidLTS(Quote(Composition.State(Quote(Int))),Quote(Session.Message),Quote(Int),Quote(Unit))";
  const source = `import "./handshake.uv"
import Behavior.* import Session.* import Composition.*
module CheckedHandshake requires Behavior.* Session.* Composition.* HandshakeExample.Graph end requires
  type WireValues:point Set(Int) = set[7] end type
  type Model:point ${shape} = HandshakeExample.Graph end type
  type Safe(s:Composition.State(Quote(Int))) =
    s.control=[Variant("Slot","halt")] implies
      s.endpoints["Client"].machine=1 and s.endpoints["Service"].machine=1
  end type
  type Scope:point product kind:String end product = record kind:"finite" end record end type
  type Retrying:point ${shape} = let g=Model in
    record nodes:g.nodes,initial:g.initial,terminal:g.terminal,labels:g.labels,inputLabels:g.inputLabels,
      edges:g.edges union collect set s in g.initial yield
        record source:s,target:s,observation:Variant("Tau",unit) end record end collect end record
  end type
  type Delivered(s:Composition.State(Quote(Int))) = s.control=[Variant("Slot","halt")] end type
  type Pending(s:Composition.State(Quote(Int))) = not Delivered(s) end type
  type Progress(s:Composition.State(Quote(Int)),t:Composition.State(Quote(Int))) = s!=t end type
  type FairScope:point product kind:String,fairness:List(product kind:String,action:String end product) end product =
    record kind:"finite",fairness:[record kind:"weak",action:"CheckedHandshake.Progress" end record] end record end type
  refinement Transfer abstract safety CheckedHandshake.Model end abstract
    scope CheckedHandshake.Scope carrier CheckedHandshake.WireValues invariant CheckedHandshake.Safe end refinement
  refinement RetriesCanStarve abstract leadsTo CheckedHandshake.Retrying CheckedHandshake.Pending CheckedHandshake.Delivered end abstract
    scope CheckedHandshake.Scope carrier CheckedHandshake.WireValues end refinement
  refinement FairRetry abstract leadsTo CheckedHandshake.Retrying CheckedHandshake.Pending CheckedHandshake.Delivered end abstract
    scope CheckedHandshake.FairScope carrier CheckedHandshake.WireValues end refinement
end module`;
  const mutant = `let g=HandshakeExample.Graph in
    let changed=collect set e in g.edges where TagIs(e.observation,"Visible") yield
      record source:e.source,observation:e.observation,target:record control:e.target.control,endpoints:map
        "Client"->e.target.endpoints["Client"],
        "Service"->record machine:0,knowledge:e.target.endpoints["Service"].knowledge end record
      end map end record end record end collect in
    record nodes:g.nodes union collect set e in changed yield e.target end collect,
      initial:g.initial,terminal:g.terminal,labels:g.labels,inputLabels:g.inputLabels,
      edges:(collect set e in g.edges where not TagIs(e.observation,"Visible") yield e end collect) union changed end record`;
  put("check.uv",source);
  assert.equal(run("CheckedHandshake.Transfer","passed").result.detail.evidence.proof.states.length,2);
  const retry = run("CheckedHandshake.RetriesCanStarve","refuted").result.detail.evidence;
  assert.equal(typeof retry.proof.loopStart,"number");
  run("CheckedHandshake.FairRetry","passed");
  put("check.uv",source.replace("= HandshakeExample.Graph end type",`= ${mutant} end type`));
  const result = run("CheckedHandshake.Transfer","refuted").result.detail;
  assert.equal(result.path.length,2);
  assert.match(result.path[1],/"Client" -> record .*"machine": 1 end record/u);
  assert.match(result.path[1],/"Service" -> record .*"machine": 0 end record/u);
  put("replay.json",result.evidence);
  const replay = run("CheckedHandshake.Transfer","refuted",["--model-replay","spec/replay.json"]).result.detail;
  assert.equal(replay.mode,"replay");
  assert.deepEqual(replay.path,result.path);
}

const simulationVisible = (source,target,label)=>`record source:${source},target:${target},
    observation:Variant("Visible",record label:"${label}",input:unit,output:1 end record) end record`;
const simulationTau = (source,target)=>`record source:${source},target:${target},observation:Variant("Tau",unit) end record`;

export function finiteSimulationFixture() {
  const ltsType = "Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Int))";
  return `import Behavior.*
module RefinementExample requires Behavior.* end requires
  type Concrete:point ${ltsType} =
    record nodes:set[0,1,2],initial:set[0],terminal:set[1,2],labels:set["Offer"],inputLabels:set["Offer"],
      edges:set[${simulationVisible(0,1,"Offer")},${simulationVisible(0,2,"Offer")},${simulationTau(1,2)}] end record
  end type
  type Abstract:point ${ltsType} =
    record nodes:set[10,11,12,13,20],initial:set[10,20],terminal:set[13],labels:set["Accept"],inputLabels:set["Accept"],
      edges:set[${simulationTau(10,11)},${simulationVisible(11,12,"Accept")},${simulationTau(12,13)}] end record
  end type
  type Pairs = Set(product first:Int,second:Int end product) end type
  type Good:point Pairs = set[record first:0,second:10 end record,
    record first:1,second:12 end record,record first:2,second:12 end record] end type
  type Extra:point Pairs = Good union set[record first:0,second:20 end record] end type
  type NoTarget:point Pairs = Good difference set[record first:2,second:12 end record] end type
  type NoInitial:point Pairs = Good difference set[record first:0,second:10 end record] end type
  type Mapping:point Behavior.MappedRefinement(
    Quote(Int),Quote(String),Quote(Unit),Quote(Int),Quote(Int),Quote(String),Quote(Unit),Quote(Int)) =
    record concrete:Concrete,abstract:Abstract,gluing:Good,requiredInitial:set[],
      translations:set[],actions:map "Offer"->Variant("Label","Accept") end map,
      observations:set[record first:record label:"Offer",input:unit,output:1 end record,
        second:record label:"Accept",input:unit,output:1 end record end record],
      inputs:set[record first:record label:"Offer",input:unit end record,
        second:record label:"Accept",input:unit end record end record] end record
  end type
  type Scope:point product kind:String end product = record kind:"finite" end record end type
  refinement Simulation abstract simulation RefinementExample.Mapping end abstract scope RefinementExample.Scope end refinement
end module`;
}

export function runFiniteSimulation(root,verify,{extended = false} = {}) {
  const {put,run} = project(root,verify);
  const key = "RefinementExample.Simulation";
  const fixture = finiteSimulationFixture();
  let source = fixture;
  let witness;
  function refresh() {
    put("simulation.uv",witness ? source.replace("scope RefinementExample.Scope end refinement",
      `scope RefinementExample.Scope witness ${witness} end refinement`) : source);
  }
  function config(extra={}) { witness = extra.witness; refresh(); }
  function write(updated) { source = updated; refresh(); }
  config();
  const selected = run(key,"passed");
  assert.equal(selected.selection.key,"simulation");
  const generated = selected.result;
  assert.equal(generated.detail.prerequisites[0].query.claim.property.kind,"no-silent-divergence");
  assert.doesNotMatch(JSON.stringify(selected),/"(?:plugin|capability|engine)"|\b(?:Alloy|TLC)\b/u);
  config({witness:"RefinementExample.Good"});
  assert.equal(run(key,"passed").result.detail.evidence.proof.pairs,generated.detail.evidence.proof.pairs);
  put("saved.json",generated.detail.evidence);
  config();
  const replay = run(key,"passed",["--model-replay","spec/saved.json"]).result.detail;
  assert.equal(replay.mode,"replay");
  assert.deepEqual(replay.evidence,generated.detail.evidence);
  config({witness:"RefinementExample.NoTarget"});
  assert.match(run(key,"invalid").result.reason,/matching or coverage/u);
  if (!extended) return;
  config();
  write(fixture.replace("gluing:Good","gluing:NoTarget"));
  assert.equal(run(key,"refuted").result.detail.result.counterexample.kind,"absence");
  write(fixture);
  for (const [witness,pattern] of [["Extra",/outside the declared gluing/u],["NoInitial",/matching or coverage/u]]) {
    config({witness:`RefinementExample.${witness}`});
    assert.match(run(key,"invalid").result.reason,pattern);
  }
  config({witness:"RefinementExample.Good"});
  write(fixture.replace("requiredInitial:set[]","requiredInitial:set[20]"));
  assert.match(run(key,"invalid").result.reason,/matching or coverage/u);
  write(fixture.replace("terminal:set[13]","terminal:set[20]"));
  assert.match(run(key,"invalid").result.reason,/matching or coverage/u);
  write(fixture.replace('inputLabels:set["Offer"]','inputLabels:set[]').replace(/inputs:set\[record first:record label:"Offer",input:unit end record,\s*second:record label:"Accept",input:unit end record end record\]/,
    'inputs:set[]').replace('inputLabels:set["Accept"]','inputLabels:set["Other"]').replace('labels:set["Accept"]','labels:set["Accept","Other"]')
    .replace(`${simulationTau(12,13)}] end record`,`${simulationTau(12,13)},${simulationVisible(11,12,"Other")}] end record`));
  assert.match(run(key,"invalid").result.reason,/matching or coverage/u);
}
