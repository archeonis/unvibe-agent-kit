import assert from "node:assert/strict";
import { fork, spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const sequence = (ids) => `collect list e in t.events yield record label:e.label,input:e.input end record end collect =
  [${["Send","Timeout","Retry","Ack"].map((label,index)=>`record label:"${label}",input:${ids[index]} end record`).join(",")}]`;

const specification = `import Coverage.*
module Sampling
  requires Coverage.Call Coverage.Trace end requires
  type Inputs:point Set(Int) = set[0,1,2] end type
  type Inc(x:Int):point Int = x+1 end type
  type InputScope:point product kind:String,runs:Int end product = record kind:"inputs",runs:1 end record end type
  type Calls(xs:Set(Coverage.Call(Quote(Int),Quote(Int)))) =
    exists x in xs where x.arguments=2 and x.result=3 end exists
  end type
  refinement Operation abstract operation Sampling.Inc end abstract
    concrete "../inc.mjs" coverage Sampling.Calls carrier Sampling.Inputs scope Sampling.InputScope
  end refinement

  type Command = sum Send:Int, Timeout:Int, Retry:Int, Ack:Int end sum end type
  type Start:point Int = 0 end type
  type Step(s:Int,c:Command):point product next:Int,output:Int end product =
    record next:0,output:0 end record
  end type
  type Gluing(a:Int,b:Int) = a=b end type
  type Carrier:point product abstractStates:Set(Int),concreteStates:Set(Int),commands:Set(Command) end product =
    record abstractStates:set[0],concreteStates:set[0],commands:set[Variant("Send",1),Variant("Timeout",1),
      Variant("Retry",1),Variant("Ack",1),Variant("Ack",2)] end record
  end type
  type TraceScope:point product kind:String,maxSteps:Int,runs:Int,coverageSearch:Int end product =
    record kind:"traces",maxSteps:4,runs:1,coverageSearch:5000 end record
  end type
  type History(xs:Set(Coverage.Trace(Quote(Int),Quote(String),Quote(Int),Quote(Int)))) =
    exists t in xs where ${sequence([1,1,1,1])} end exists
  end type
  refinement Protocol abstract initial Sampling.Start step Sampling.Step end abstract
    concrete "../protocol.mjs" gluing Sampling.Gluing carrier Sampling.Carrier scope Sampling.TraceScope coverage Sampling.History
  end refinement
end module`;

export async function runSamplingCoverageScenario({root,cli}) {
  await mkdir(join(root,"spec"),{recursive:true});
  const save = (path,contents) => writeFile(join(root,path),contents);
  const load = (path) => readFile(join(root,path),"utf8");
  const source = (content) => save("spec/sampling.uv",content);
  await source(specification);
  await save("math.mjs","export const one = 1n;");
  await save("inc.mjs",`import { appendFileSync } from "node:fs";
    import { one } from "./math.mjs";
    export default function inc(n) { appendFileSync("inputs",n+"\\n"); return n+one; }`);
  await save("protocol.mjs",`import { appendFileSync } from "node:fs";
    export default () => {
      appendFileSync("traces","start\\n");
      return {
        [Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state")]() { return 0n; },
        step({tag,payload}) { appendFileSync("traces",tag+":"+payload+"\\n"); return 0n; }
      };
    };`);
  function verify(target,...options) {
    const child = spawnSync(process.execPath,[cli,"verify","--json","--obligation","Sampling."+target,...options],
      {cwd:root,encoding:"utf8",timeout:60_000});
    assert.ifError(child.error);
    assert.ok([0,1].includes(child.status),child.stderr);
    return JSON.parse(child.stdout);
  }
  function check(report,key) {
    assert.ok(report.obligations,JSON.stringify(report));
    const selected = report.obligations[0].checks.find(item=>item.key === key);
    assert.ok(selected?.result,JSON.stringify(report));
    return selected.result;
  }
  const property = check(verify("Operation"),"pbt");
  assert.equal(property.verdict,"inconclusive");
  assert.equal(property.detail.samplingCoverage.status,"satisfied");
  assert.equal(property.detail.samplingCoverage.targeted,1);
  assert.equal(property.detail.samplingCoverage.observed,3);
  assert.equal(property.detail.samplingCoverage.evidence.cases.length,4);
  assert.equal((await load("inputs")).split("\n")[0],"2");
  const report = verify("Protocol");
  for (const key of ["mbt","pbt"]) {
    const result = check(report,key);
    assert.equal(result.verdict,"inconclusive");
    assert.equal(result.detail.samplingCoverage.status,"satisfied",JSON.stringify(result));
    assert.equal(result.detail.samplingCoverage.targeted,1);
    assert.equal(result.detail.samplingCoverage.observed,2);
  }
  assert.match(await load("traces"),/^start\nSend:1\nTimeout:1\nRetry:1\nAck:1\n/u);
  const observed = check(report,"mbt").detail.samplingCoverage;
  const persisted = await new Promise((resolve,reject)=>{
    const child = fork(join(dirname(cli),"mcp-obligations.mjs"),{cwd:root,execArgv:[],stdio:["ignore","ignore","inherit","ipc"]});
    child.once("error",reject);
    child.once("message",resolve);
    child.once("exit",code=>reject(new Error("MCP obligation reader exited "+code)));
  });
  assert.deepEqual(persisted.report.obligations.find(({key})=>key === "Sampling.Protocol").checks[0].result.detail.samplingCoverage,observed);

  await save("saved-operation.json",JSON.stringify(property.detail.samplingCoverage.evidence));
  await save("saved-trace.json",JSON.stringify(observed.evidence));
  const before = await load("traces");
  const inputSchedule = await load("inputs");
  for (const [target,key,path] of [["Operation","pbt","saved-operation.json"],["Protocol","mbt","saved-trace.json"]]) {
    const repeated = check(verify(target,"--coverage-replay",path),key);
    assert.equal(repeated.detail.samplingCoverage.replayed,true,JSON.stringify(repeated));
    assert.equal(repeated.detail.samplingCoverage.status,"satisfied");
  }
  assert.equal((await load("inputs")).slice(inputSchedule.length),property.detail.samplingCoverage.evidence.cases
    .map(({input:[wire]})=>JSON.parse(wire)[1][1]+"\n").join(""));
  assert.equal((await load("traces")).slice(before.length),"start\nSend:1\nTimeout:1\nRetry:1\nAck:1\nstart\n");

  const forged = structuredClone(observed.evidence);
  forged.cases[0].input.reverse();
  await save("forged.json",JSON.stringify(forged));
  const changed = check(verify("Protocol","--coverage-replay","forged.json"),"mbt");
  assert.equal(changed.detail.samplingCoverage.status,"open");
  assert.match(changed.reason,/did not repeat/u);
  const wrongRequest = structuredClone(observed.evidence);
  wrongRequest.cases[0].input[3] = wrongRequest.cases[0].input[3].replace('"1"','"2"');
  await save("wrong-request.json",JSON.stringify(wrongRequest));
  assert.equal(check(verify("Protocol","--coverage-replay","wrong-request.json"),"mbt").detail.samplingCoverage.status,"open");
  await save("math.mjs","export const one = 1n; // changed source");
  assert.equal(check(verify("Operation","--coverage-replay","saved-operation.json"),"pbt").verdict,"invalid");

  // A new criterion changes the outcome with the same SUT and artifact bindings.
  await source(specification.replace("x.arguments=2 and x.result=3","cardinality(xs)=1"));
  const nonmonotone = check(verify("Operation"),"pbt").detail.samplingCoverage;
  assert.equal(nonmonotone.status,"open");
  assert.equal(nonmonotone.observed,3);
  await source(specification.replace("exists x in xs where x.arguments=2 and x.result=3 end exists","cardinality(xs)>=0"));
  assert.equal(check(verify("Operation"),"pbt").detail.samplingCoverage.status,"satisfied");
  const callsBeforeInvalid = await load("inputs");
  await source(specification.replace("Set(Coverage.Call(Quote(Int),Quote(Int)))","Set(Int)")
    .replace("exists x in xs where x.arguments=2 and x.result=3 end exists","cardinality(xs)>0"));
  assert.match(verify("Operation").reason,/observation shape/u);
  assert.equal(await load("inputs"),callsBeforeInvalid);
  await source(specification.replace("x.arguments=2 and x.result=3","x.result=9"));
  assert.equal(check(verify("Operation"),"pbt").detail.samplingCoverage.status,"impossible");
  await source(specification.replace(sequence([1,1,1,1]),sequence([1,1,1,2])).replace("coverageSearch:5000","coverageSearch:1"));
  const missed = check(verify("Protocol"),"mbt").detail.samplingCoverage;
  assert.equal(missed.status,"open");
  assert.equal(missed.searchLimited,true);
  await source(specification.replace("maxSteps:4","maxSteps:3"));
  assert.notEqual(check(verify("Protocol"),"mbt").detail.samplingCoverage.status,"satisfied");
  await source(specification.replace("maxSteps:4","maxSteps:0"));
  assert.equal(check(verify("Protocol"),"mbt").detail.samplingCoverage.status,"impossible");
  await source(specification);
  await save("math.mjs","export const one = 2n;");
  assert.equal(check(verify("Operation"),"pbt").verdict,"refuted");
  const implementation = await load("protocol.mjs");
  await save("protocol.mjs",implementation.replace("return {","let steps = 0; return {")
    .replace("return 0n; }\n      };","return ++steps === 4 ? 1n : 0n; }\n      };"));
  const brokenReport = verify("Protocol");
  for (const key of ["mbt","pbt"]) {
    const broken = check(brokenReport,key);
    assert.equal(broken.verdict,"refuted");
    assert.equal(broken.detail.samplingCoverage.status,"open");
    assert.equal(broken.detail.samplingCoverage.evidence,undefined);
    const traceFailure = check(verify("Protocol","--seed",String(broken.detail.seed),"--path",broken.detail.path),key);
    assert.equal(traceFailure.verdict,"refuted");
  }
}
