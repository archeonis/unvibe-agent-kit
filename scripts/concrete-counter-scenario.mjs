import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

export function runConcreteCounterScenario({root, verify, verifyWithAuthority, behavior, direct = false}) {
  const write = (file,text) => {
    mkdirSync(dirname(join(root,file)),{recursive:true});
    writeFileSync(join(root,file),text);
  };
  let specification = behavior ? `import Behavior.*
module Counter
  requires Behavior.ValidMachine Behavior.ValidLTS Behavior.Project end requires
  type CounterModel = Behavior.ValidMachine(Quote(Int),Quote(Unit),Quote(String),Quote(Union(Int,Unit)),Quote(Int)) end type
  type Machine: point CounterModel =
    let additions = collect set s in set[0,1,2] yield record context:record state:s, environment:unit end record,input:1 end record end collect in
    let reads = collect set s in set[0,1,2,3] yield record context:record state:s, environment:unit end record,input:unit end record end collect in
    record states:set[0,1,2,3],initial:set[0],terminal:set[],inputLabels:set["Add","Read"],
      actions:map "Add"->record silent:false,contract:record domain:additions,
        outcomes:collect set a in additions yield record first:a,second:record
          next:Variant("Replace",a.context.state+1),output:a.context.state+1 end record end record end collect end record end record,
      "Read"->record silent:false,contract:record domain:reads,
        outcomes:collect set a in reads yield record first:a,second:record
          next:Variant("Keep",unit),output:a.context.state end record end record end collect end record end record end map
    end record
  end type
  ${behavior === "lts" ? `type Model: point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Union(Int,Unit)),Quote(Int)) =
    Behavior.Project(Quote(Int),Quote(Unit),Quote(String),Quote(Union(Int,Unit)),Quote(Int),Machine)
  end type` : ""}
  type Gluing(a:Int, c:product base:Int,delta:Int end product) = a=c.base+c.delta end type
  refinement ImplementationRefines
    abstract behavior Counter.${behavior === "lts" ? "Model" : "Machine"} end abstract
    concrete "../bindings/counter.concrete.json"
    gluing Counter.Gluing
  end refinement
end module` : `module Counter
  type AbstractState = product value:Int end product end type
  type ConcreteState = product base:Int, delta:Int end product end type
  type Command = sum Add:Int, Read:Unit end sum end type
  type Initial:point AbstractState = record value:0 end record end type
  type Step(a:AbstractState, c:Command):point product next:AbstractState, output:Int end product =
    match c
      case Add(n) then record next:record value:a.value+n end record,output:a.value+n end record end case
      case Read(u) then record next:a,output:a.value end record end case
    end match
  end type
  type Gluing(a:AbstractState, c:ConcreteState) = a.value = c.base + c.delta end type
  refinement ImplementationRefines
    abstract initial Counter.Initial step Counter.Step end abstract
    concrete "../bindings/counter.concrete.json"
    gluing Counter.Gluing
  end refinement
end module`;
  if (direct) {
    assert.ok(behavior,"Use the shared direct Step scenario for initial/step refinements");
    specification = specification.replace("  refinement ImplementationRefines",`  type ConcreteCarrier:point product
        concreteStates:Set(product base:Int,delta:Int end product) end product =
        record concreteStates:collect set d in set[-10,-9,-8,-7] yield record base:10,delta:d end record end collect end record end type
      type Scope:point product kind:String,maxSteps:Int end product = record kind:"traces",maxSteps:3 end record end type
      refinement ImplementationRefines`)
      .replace('concrete "../bindings/counter.concrete.json"','concrete "../src/counter.mjs"')
      .replace("gluing Counter.Gluing","gluing Counter.Gluing carrier Counter.ConcreteCarrier scope Counter.Scope");
  }
  write("spec/counter.uv",specification);
  const correct = `import { appendFileSync } from "node:fs";
appendFileSync("counter.calls","import\\n");
export ${direct ? "default " : ""}function createCounter() {
  const base = 10n;
  let delta = -10n;
  appendFileSync("counter.calls","open\\n");
  return {
    add(amount) { appendFileSync("counter.calls","add\\n"); delta += amount; return base + delta; },
    read() { appendFileSync("counter.calls","read\\n"); return base + delta; },
    ${direct ? `[Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state")]() { return {base,delta}; },
    step({tag,payload}) { return tag === "Add" ? this.add(payload) : this.read(); },` : "snapshot() { return {base,delta}; },"}
  };
}`;
  write("src/counter.mjs",correct);
  const manifest = {
    sut:{kind:"node",artifact:"../src/counter.mjs",symbol:"createCounter",readState:{method:"snapshot"},
      commands:{Add:{method:"add",args:"payload"},Read:{method:"read",args:"none"}}},
    carrier:{concreteStates:[-10,-9,-8,-7].map((delta)=>({base:10,delta})),
      ...(behavior ? {} : {abstractStates:[0,1,2,3].map((value)=>({value})),commands:[{tag:"Add",payload:1},{tag:"Read"}]})},
    scope:{kind:"traces",maxSteps:3},
  };
  const manifestPath = "bindings/counter.concrete.json";
  if (!direct) write(manifestPath,JSON.stringify(manifest));
  const run = (status,...args) => {
    const child = verify(...args);
    assert.ifError(child.error);
    assert.equal(child.status,status,child.stderr+child.stdout);
    return JSON.parse(child.stdout);
  };
  const listed = run(0,"--list");
  assert.equal(listed.obligations.length,1);
  assert.equal(listed.obligations[0].key,"Counter.ImplementationRefines");
  assert.deepEqual(listed.obligations[0].checks.map(({key})=>key),["mbt","pbt"]);
  assert.equal(listed.obligations[0].checks[0].selection.basis,"empirical");
  assert.match(listed.obligations[0].checks[0].selection.scope,/maxSteps/u);
  assert.deepEqual(listed.obligations[0].checks[0].selection.observations,["commands","state"]);
  assert.equal(listed.obligations[0].checks[0].freshness,"not-run");
  assert.ok(!existsSync(join(root,"counter.calls")));
  assert.ok(!existsSync(join(root,"proof-obligations.lock")));
  const positive = run(1).obligations[0];
  assert.equal(positive.assessment,"open");
  assert.deepEqual([positive.checks[0].result.verdict,positive.checks[0].result.basis],["inconclusive","empirical"]);
  const targeted = positive.checks.find(({key})=>key === "pbt").result;
  assert.deepEqual([targeted.verdict,targeted.basis,targeted.detail.targets,targeted.detail.confirmed,targeted.detail.ambiguous],
    ["inconclusive","empirical",6,6,0]);
  const calls = readFileSync(join(root,"counter.calls"),"utf8");
  assert.match(calls,/open\nadd\nread\n/u);
  const lock = join(root,"proof-obligations.lock");
  const initialEvidence = readFileSync(lock,"utf8");
  if (direct) {
    for (const changed of [specification.replace("maxSteps:3","maxSteps:2"),specification.replace("set[-10,-9,-8,-7]","set[-10,-9,-8,-7,-6]")]) {
      write("spec/counter.uv",changed);
      assert.ok(run(0,"--list").obligations[0].checks.every(({freshness})=>freshness === "stale"));
      assert.equal(readFileSync(lock,"utf8"),initialEvidence);
    }
    write("spec/counter.uv",specification);
  } else {
    for (const change of [
      { ...manifest, scope:{ ...manifest.scope,maxSteps:2 } },
      { ...manifest, carrier:{ ...manifest.carrier,concreteStates:[...manifest.carrier.concreteStates,{base:10,delta:-6}] } },
      { ...manifest, sut:{ ...manifest.sut,commands:{ ...manifest.sut.commands,Read:{method:"missing",args:"none"} } } },
    ]) {
      write(manifestPath,JSON.stringify(change));
      assert.ok(run(0,"--list").obligations[0].checks.every(({freshness})=>freshness === "stale"));
      assert.equal(readFileSync(lock,"utf8"),initialEvidence);
    }
    write(manifestPath,JSON.stringify({...manifest,sut:{...manifest.sut,symbol:"missing"}}));
    assert.match(run(1,"--list").reason,/missing/u);
    assert.equal(readFileSync(join(root,"counter.calls"),"utf8"),calls);
    write(manifestPath,JSON.stringify(manifest));
  }
  write("src/counter.mjs",correct.replace("delta += amount; return base + delta;", "return base + delta + amount;"));
  assert.equal(run(0,"--list").obligations[0].checks[0].freshness,"stale");
  const negative = run(1).obligations[0].checks[0].result;
  assert.equal(negative.verdict,"refuted");
  assert.equal(negative.detail.failure,"gluing");
  assert.equal(negative.detail.trace.length,1);
  assert.equal(negative.detail.replayed,true);
  assert.equal(negative.detail.index,0);
  assert.match(negative.detail.observed,/"-10"/u);
  assert.match(negative.detail.expected,/"1"/u);
  assert.equal(negative.detail.actualOutput,'["unvibe-point-v1",["int","1"]]');
  const replay = run(1,"--seed",String(negative.detail.seed),"--path",negative.detail.path).obligations[0].checks[0].result;
  assert.equal(replay.verdict,"refuted");
  assert.deepEqual([replay.detail.failure,replay.detail.expected,replay.detail.observed,replay.detail.trace],
    [negative.detail.failure,negative.detail.expected,negative.detail.observed,negative.detail.trace]);
  write("src/counter.mjs",correct.replace("delta += amount; return base + delta;",
    "if (base + delta === 0n) delta += amount; else return base + delta + amount; return base + delta;"));
  const witnessChecks = run(1).obligations[0].checks;
  const traceResults = ["mbt","pbt"].map((key)=>witnessChecks.find((check)=>check.key === key).result);
  for (const [index,result] of traceResults.entries()) {
    const strategy = index === 0 ? "mbt" : "pbt";
    const {detail} = result;
    assert.equal(result.verdict,"refuted");
    assert.equal(detail.strategy,strategy);
    assert.equal(detail.failure,"gluing");
    assert.equal(detail.index,1);
    assert.equal(detail.trace.length,2);
    assert.equal(detail.actualOutput,'["unvibe-point-v1",["int","2"]]');
    assert.equal(detail.replayed,true);
    assert.match(detail.path,index === 0 ? /^\d/u : /^pbt:\d/u);
    if (strategy === "pbt") {
      assert.equal(detail.target.index,1);
      assert.equal(detail.target.abstractState,behavior ? '["unvibe-point-v1",["int","1"]]' : '["unvibe-point-v1",["record",[["value",["int","1"]]]]]');
    }
    const repeated = run(1,"--obligation","Counter.ImplementationRefines","--seed",String(detail.seed),"--path",detail.path).obligations[0];
    assert.deepEqual(repeated.checks.map(({key})=>key),[strategy]);
    assert.equal(repeated.checks[0].result.verdict,"refuted");
    assert.deepEqual(repeated.checks[0].result.detail,detail);
  }
  if (!direct) {
    const before = readFileSync(join(root,"counter.calls"),"utf8");
    write(manifestPath,JSON.stringify({...manifest,sut:{...manifest.sut,symbol:42}}));
    assert.match(run(1).reason,/schema at \/sut\/symbol/u);
    assert.equal(readFileSync(join(root,"counter.calls"),"utf8"),before);
    write(manifestPath,JSON.stringify(manifest));
  }
  write("src/counter.mjs",correct);
  if (behavior === "machine") {
    const calls = readFileSync(join(root,"counter.calls"),"utf8");
    const lookalike = specification
      .replace("requires Behavior.ValidMachine","requires Behavior.Machine Behavior.ValidMachine")
      .replace("type CounterModel = Behavior.ValidMachine","type CounterModel = Behavior.Machine");
    write("spec/counter.uv",lookalike);
    assert.match(run(1,"--list").reason,/bundled Behavior.ValidMachine or Behavior.ValidLTS/u);
    assert.equal(readFileSync(join(root,"counter.calls"),"utf8"),calls);
    write("spec/counter.uv",specification);
  }
  if (verifyWithAuthority) {
    const beforeCoverage = readFileSync(join(root,"counter.calls"),"utf8");
    const complete = verifyWithAuthority(correct);
    assert.equal(complete.key,"exhaustive");
    assert.equal(complete.result.verdict,"passed");
    assert.equal(complete.result.basis,"exhaustive");
    assert.equal(complete.result.detail.traces,8);
    assert.equal(complete.result.detail.prefixes,15);
    const recorded = readFileSync(join(root,"counter.calls"),"utf8").slice(beforeCoverage.length)
      .split("open\n").slice(1).map((trace)=>trace.trim().split("\n").join(","));
    const alphabet = ["add","read"];
    const expected = ["",...alphabet,
      ...alphabet.flatMap((first)=>alphabet.map((second)=>[first,second].join(","))),
      ...alphabet.flatMap((first)=>alphabet.flatMap((second)=>alphabet.map((third)=>[first,second,third].join(","))))];
    assert.deepEqual(recorded.sort(),expected.sort());
    const branching = specification.replace("point product next:AbstractState, output:Int end product =",
      "point Set(product next:AbstractState, output:Int end product) =")
      .replace("record next:record value:a.value+n end record,output:a.value+n end record end case",
        "set[record next:a,output:a.value+n end record,record next:record value:a.value+n end record,output:a.value+n end record] end case")
      .replace("record next:a,output:a.value end record end case","set[record next:a,output:a.value end record] end case");
    write("spec/counter.uv",branching);
    assert.equal(verifyWithAuthority(correct).result.verdict,"passed");
    const partial = branching.replace("set[record next:a,output:a.value end record] end case","set[] end case");
    write("spec/counter.uv",partial);
    const missing = verifyWithAuthority(correct);
    assert.equal(missing.result.verdict,"inconclusive");
    assert.match(missing.result.reason,/without a required abstract outcome/u);
    const beforePartial = readFileSync(join(root,"counter.calls"),"utf8");
    const sampled = run(1).obligations[0].checks.find(({key})=>key === "pbt").result;
    assert.equal(sampled.detail.targets,3);
    assert.equal(sampled.detail.confirmed,3);
    assert.doesNotMatch(readFileSync(join(root,"counter.calls"),"utf8").slice(beforePartial.length),/read/u);
    write("spec/counter.uv",specification);
  }
}

export function verifyTrustedCounter({root,verifier,source,env}) {
  const child = spawnSync(process.execPath,["--input-type=module","--eval",`
    import { buildVerificationPlan, executeVerificationPlan } from ${JSON.stringify(verifier)};
    import { createHash } from "node:crypto";
    const expected = createHash("sha256").update(process.argv[1]).digest("hex");
    const plan = () => buildVerificationPlan({traceCoverage:{
      id:"counter-test-oracle",digest:"counter-test-oracle-v1",
      justifyDeterminism({sourceDigests,symbol}) {
        if (Object.keys(sourceDigests).length === 1 && sourceDigests["src/counter.mjs"] === expected && symbol === "createCounter") {
          return "The pinned counter uses exact integer arithmetic with local state";
        }
      },
    }});
    const [row] = await executeVerificationPlan({plan});
    const [obligation] = (await plan()).obligations;
    console.log(JSON.stringify({key:obligation.verifiers[0].key,result:row.result}));
  `,source],{cwd:root,encoding:"utf8",timeout:30_000,env});
  if (child.status !== 0) throw new Error(child.stderr+child.stdout,{cause:child.error});
  return JSON.parse(child.stdout);
}

export function runExhaustiveTraceScenario(root, verify) {
  function write(path,value) {
    mkdirSync(dirname(join(root,path)),{recursive:true});
    writeFileSync(join(root,path),typeof value === "string" ? value : JSON.stringify(value));
  }
  const key = "Prefix.Implements";
  const spec = `module Prefix
    type Command = sum Stop:Unit, Go:Unit, Next:Unit, Forbidden:Unit end sum end type
    type Initial:point Int = 0 end type
    type Step(state:Int, cmd:Restricted(Command,c=>
      (state=0 and (TagIs(c,"Stop") or TagIs(c,"Go"))) or (state=1 and TagIs(c,"Next")))):
        point product next:Int,output:Int end product =
      match cmd
        case Stop(u) then record next:3,output:3 end record end case
        case Go(u) then record next:1,output:1 end record end case
        case Next(u) then record next:2,output:2 end record end case
        case Forbidden(u) then record next:0,output:0 end record end case
      end match
    end type
    type Glue(model:Int,actual:Int) = model=actual end type
    type Carrier:point product abstractStates:Set(Int),concreteStates:Set(Int),commands:Set(Command) end product =
      record abstractStates:set[0,1,2,3],concreteStates:set[0,1,2,3],commands:
        set[Variant("Stop",unit),Variant("Go",unit),Variant("Next",unit),Variant("Forbidden",unit)] end record
    end type
    type Scope:point product kind:String,maxSteps:Int end product = record kind:"traces",maxSteps:2 end record end type
    refinement Implements abstract initial Prefix.Initial step Prefix.Step end abstract
      concrete "../src/prefix.mjs" gluing Prefix.Glue carrier Prefix.Carrier scope Prefix.Scope
    end refinement
  end module`;
  const source = `import { appendFileSync } from "node:fs";
    const log = event => appendFileSync("prefix.calls",event+"\\n");
    log("load");
    export default function create() {
      let state = 0n;
      log("reset");
      return {
        [Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state")]() { log("snapshot"); return state; },
        step({tag}) { return this[tag.toLowerCase()](); },
        stop() { log("stop"); return state=3n; },
        go() { log("go"); return state=1n; },
        next() { log("next"); return state=2n; },
        forbidden() { log("forbidden"); return 0n; }
      };
    }
  `;
  write("spec/prefix.uv",spec);
  write("src/prefix.mjs",source);
  function run(status,...args) {
    const child = verify("--obligation",key,...args);
    assert.ifError(child.error);
    assert.equal(child.status,status,child.stdout+child.stderr);
    return JSON.parse(child.stdout).obligations[0];
  }
  const hash = (file)=>createHash("sha256").update(readFileSync(join(root,file))).digest("hex");
  function attest() {
    const {claim} = run(0,"--list");
    return {claim:claim.declarationId,modelDigest:claim.modelDigest,symbol:"default",artifact:"../src/prefix.mjs",
      manifestDigest:hash("spec/prefix.uv"),sourceDigests:{"src/prefix.mjs":hash("src/prefix.mjs")},
      reset:"The factory initializes all state to 0; the ledger has no effect on observations or transitions.",
      determinism:"Commands and observations use only the fresh local state.",passiveEvents:"none"};
  }
  const authority = attest();
  const proof = (attestation) => write("trace-coverage.json",{id:"exact-counter",attestations:[attestation]});
  const flag = ["--trace-coverage","trace-coverage.json"];
  for (const invalid of [
    {...authority,modelDigest:"changed"}, {...authority,manifestDigest:"0".repeat(64)},
    {...authority,artifact:"elsewhere.mjs"}, {...authority,symbol:"different"},
    {...authority,sourceDigests:{...authority.sourceDigests,"extra.mjs":"0".repeat(64)}},
  ]) {
    proof(invalid);
    assert.equal(run(1,...flag).checks[0].result.verdict,"inconclusive");
    assert.ok(!existsSync(join(root,"prefix.calls")));
  }
  proof(authority);
  assert.equal(run(0,"--list",...flag).checks[0].selection.key,"exhaustive");
  assert.ok(!existsSync(join(root,"prefix.calls")));
  const passed = run(0,...flag).checks[0].result;
  assert.equal(passed.basis,"exhaustive");
  assert.equal(passed.detail.prefixes,4);
  assert.equal(passed.detail.traces,2);
  assert.doesNotMatch(readFileSync(join(root,"prefix.calls"),"utf8"),/forbidden/u);
  const old = readFileSync(join(root,"prefix.calls"),"utf8");
  write("src/prefix.mjs",source.replace('return state=2n','state=2n; return 3n'));
  assert.equal(run(1,...flag).checks[0].result.verdict,"inconclusive");
  assert.equal(readFileSync(join(root,"prefix.calls"),"utf8"),old);
  proof(attest());
  const refuted = run(1,...flag).checks[0].result;
  assert.equal(refuted.verdict,"refuted");
  assert.equal(refuted.detail.trace.length,2);
  assert.equal(refuted.detail.failure,"output");
  write("spec/prefix.uv",spec.replace("maxSteps:2","maxSteps:0"));
  proof(attest());
  assert.equal(run(0,...flag).checks[0].result.detail.prefixes,1);
}
