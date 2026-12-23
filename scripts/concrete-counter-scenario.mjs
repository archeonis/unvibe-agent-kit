import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

export function runConcreteCounterScenario({root, verify}) {
  const write = (file,text) => {
    mkdirSync(dirname(join(root,file)),{recursive:true});
    writeFileSync(join(root,file),text);
  };
  write("spec/counter.uv",`module Counter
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
end module`);
  const correct = `import { appendFileSync } from "node:fs";
appendFileSync("counter.calls","import\\n");
export function createCounter() {
  const base = 10n;
  let delta = -10n;
  appendFileSync("counter.calls","open\\n");
  return {
    add(amount) { appendFileSync("counter.calls","add\\n"); delta += amount; return base + delta; },
    read() { return base + delta; },
    snapshot() { return {base,delta}; },
  };
}`;
  write("src/counter.mjs",correct);
  const manifest = {
    sut:{kind:"node",artifact:"../src/counter.mjs",symbol:"createCounter",readState:{method:"snapshot"},
      commands:{Add:{method:"add",args:"payload"},Read:{method:"read",args:"none"}}},
    carrier:{abstractStates:[0,1,2,3].map((value)=>({value})),
      concreteStates:[-10,-9,-8,-7].map((delta)=>({base:10,delta})),commands:[{tag:"Add",payload:1},{tag:"Read"}]},
    scope:{kind:"traces",maxSteps:3},
  };
  const manifestPath = "bindings/counter.concrete.json";
  write(manifestPath,JSON.stringify(manifest));
  const run = (status,...args) => {
    const child = verify(...args);
    assert.ifError(child.error);
    assert.equal(child.status,status,child.stderr+child.stdout);
    return JSON.parse(child.stdout);
  };
  const listed = run(0,"--list");
  assert.equal(listed.obligations.length,1);
  assert.equal(listed.obligations[0].key,"Counter.ImplementationRefines");
  assert.equal(listed.obligations[0].checks[0].key,"mbt");
  assert.equal(listed.obligations[0].checks[0].freshness,"not-run");
  assert.ok(!existsSync(join(root,"counter.calls")));
  assert.ok(!existsSync(join(root,"proof-obligations.lock")));
  const positive = run(1).obligations[0];
  assert.equal(positive.assessment,"open");
  assert.deepEqual([positive.checks[0].result.verdict,positive.checks[0].result.basis],["inconclusive","empirical"]);
  const calls = readFileSync(join(root,"counter.calls"),"utf8");
  assert.match(calls,/open\nadd/u);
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
  const before = readFileSync(join(root,"counter.calls"),"utf8");
  write(manifestPath,JSON.stringify({...manifest,sut:{...manifest.sut,symbol:42}}));
  assert.match(run(1).reason,/schema at \/sut\/symbol/u);
  assert.equal(readFileSync(join(root,"counter.calls"),"utf8"),before);
}
