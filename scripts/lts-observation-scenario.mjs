import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function runLtsObservationScenario(root, verify) {
  mkdirSync(join(root,"spec"),{recursive:true});
  const write = (file,text) => writeFileSync(join(root,file),text);
  const tau = (source,target) =>
    `record source:${source},target:${target},observation:Variant("Tau",unit) end record`;
  const visible = (source,label,output,target) =>
    `record source:${source},target:${target},observation:Variant("Visible",record label:"${label}",input:unit,output:${output} end record) end record`;
  const edges = [0,10].flatMap((base)=>[
    tau(base,base+1),
    visible(base+1,"Go",9,base+2),visible(base+1,"Go",9,base+3),
    visible(base+2,"Done",9,base+4),visible(base+3,"Done",9,base+5),
    visible(base+4,"Read",base+4,base+4),visible(base+5,"Ghost",base+5,base+5),
  ]);
  write("spec/process.uv",`import Behavior.*
module Process requires Behavior.ValidLTS end requires
  type Model:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Int)) =
    record nodes:set[0,1,2,3,4,5,10,11,12,13,14,15],initial:set[0,10],terminal:set[],
      labels:set["Go","Done","Read","Ghost"],inputLabels:set["Go","Read","Ghost"],edges:set[${edges.join(",")}]
    end record
  end type
  type Gluing(a:Int,c:Int) = a=c end type
  type Carrier:point product concreteStates:Set(Int) end product =
    record concreteStates:set[1,4,11,14] end record end type
  type Scope:point product kind:String,maxSteps:Int end product = record kind:"traces",maxSteps:3 end record end type
  refinement Implementation abstract behavior Process.Model end abstract
    concrete "../process.mjs" gluing Process.Gluing carrier Process.Carrier scope Process.Scope end refinement
end module`);
  const correct = `import {appendFileSync} from "node:fs";
let serial = 0;
const note = (event) => appendFileSync("process.calls",event+"\\n");
export default function open() {
  const base = serial++ % 2 === 0 ? 0n : 10n;
  let state = base + 1n, pending = false;
  note("initial "+state);
  return {
    [Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state")]() { return state; },
    step({tag}) { return this[tag.toLowerCase()](); },
    go() { note("go"); state = base + 2n; pending = true; return 9n; },
    read() { note("read"); return state; },
    ghost() { throw new Error("An unavailable command was invoked"); },
    poll() {
      if (!pending) return undefined;
      pending = false;
      state = base + 4n;
      note("done");
      return {label:"Done",input:undefined,output:9n};
    },
  };
}`;
  write("process.mjs",correct);
  const run = () => {
    const child = verify();
    assert.ifError(child.error);
    assert.equal(child.status,1,child.stderr+child.stdout);
    const report = JSON.parse(child.stdout);
    assert.ok(report.obligations,child.stdout+child.stderr);
    return report.obligations[0].checks.map(({result})=>result);
  };
  const results = run();
  assert.ok(results.every(({verdict,basis})=>verdict === "inconclusive" && basis === "empirical"),JSON.stringify(results));
  const calls = readFileSync(join(root,"process.calls"),"utf8");
  assert.match(calls,/initial 1\n/u);
  assert.match(calls,/initial 11\n/u);
  assert.match(calls,/go\ndone\nread\n/u);
  write("process.mjs",correct.replace('output:9n','output:8n'));
  assert.ok(run().every(({verdict,detail})=>verdict === "refuted" && detail.failure === "event"));
  const before = readFileSync(join(root,"process.calls"),"utf8");
  write("process.mjs",correct.replace("poll() {","notObserved() {"));
  assert.ok(run().every(({verdict,basis,reason})=>verdict === "inconclusive" && basis === "none" && /passive visible events/u.test(reason)));
  assert.doesNotMatch(readFileSync(join(root,"process.calls"),"utf8").slice(before.length),/go|done|read/u);
}
