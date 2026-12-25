import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { monitorRuntimePrefix } from "@archeonis/unvibe-kernel/model";
import { unit } from "@archeonis/unvibe-language";
import { environmentSchedule, environmentTape } from "../packages/kernel/dist/bindings/environment-tape.js";

const event = (from,to,label) => `record source:${from},target:${to},observation:Variant("Visible",
  record label:"${label}",input:unit,output:unit end record) end record`;
export const runtimeSpec = `import Behavior.*
module Lifecycle requires Behavior.* end requires
  type LifecycleModel:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Unit)) =
    record nodes:set[0,1,2],initial:set[0],terminal:set[2],
      labels:set["Request","Retry","Reply"],inputLabels:set["Request"],edges:set[
        ${event(0,1,"Request")},${event(1,1,"Retry")},${event(1,2,"Reply")}
      ] end record
  end type
end module`;

export function observed(sequence,label,state,clock = 0) {
  return {sequence,kind:label === "Request" ? "command" : "passive",label,input:unit,output:unit,state,clock};
}

export async function makeRuntimeMonitor(root) {
  await mkdir(join(root,"spec"),{recursive:true});
  await writeFile(join(root,"spec/lifecycle.uv"),runtimeSpec);
  return (observations,options={})=>monitorRuntimePrefix({
    projectRoot:root,specification:"spec/lifecycle.uv",declaration:"Lifecycle.LifecycleModel",
    capture:"complete",initialState:0n,observations,...options,
  });
}

function controlledClock() {
  const schedule = environmentSchedule({version:1,startMs:0,steps:[
    {kind:"clock",label:"deadline",atMs:10},{kind:"clock",label:"after-deadline",atMs:11},
  ]});
  const tape = environmentTape(schedule);
  tape.begin();
  tape.host.advance("deadline");
  tape.host.advance("after-deadline");
  return {schedule,transcript:tape.seal()};
}

export async function auditRuntimeMonitor(root) {
  const monitor = await makeRuntimeMonitor(root);
  const deadline = {trigger:"Request",response:"Reply",withinMs:10,clock:controlledClock()};
  const request = observed(0,"Request",1n);
  const retry = observed(1,"Retry",1n);
  const response = observed(2,"Reply",2n,1);
  const matched = await monitor([request,retry,response],{deadline});
  assert.equal(matched.status,"observed");
  assert.deepEqual(matched.observedPrefix.map(row=>row.timeMs),[0,0,10]);
  assert.match(matched.modelDigest,/^unvibe-model-v1:/u);
  assert.equal(matched.declaration,'["Lifecycle","LifecycleModel"]');
  assert.match(matched.assumptions.join(" "),/controlled execution/u);
  const cannotReply = await monitor([request,{...retry,state:2n},response]);
  assert.equal(cannotReply.status,"refuted");
  assert.equal(cannotReply.reason,"illegal-transition");
  assert.deepEqual(cannotReply.observedPrefix.map(row=>row.sequence),[0,1]);
  const clockRow = {sequence:1,kind:"clock",clock:2};
  const missed = await monitor([request,clockRow],{deadline});
  assert.equal(missed.status,"refuted");
  assert.equal(missed.reason,"missed-deadline");
  assert.equal(missed.deadlineMs,10);
  assert.equal(missed.observedPrefix.at(-1).timeMs,11);
  const pending = await monitor([request,{...clockRow,clock:1}],{deadline});
  assert.equal(pending.status,"open");
  assert.equal(pending.reason,"response-pending");
  for (const [rows,options,reason] of [
    [[request,{...clockRow,sequence:2}],{deadline},"observation-gap"],
    [[request,{...clockRow,sequence:0}],{deadline},"unordered-observation"],
    [[request,clockRow,{...response,clock:1}],{deadline},"unordered-clock"],
    [[request,clockRow,{...response,sequence:3}],{deadline},"observation-gap"],
    [[request,clockRow],{deadline,capture:"partial"},"partial-capture"],
    [[request,{...retry,state:undefined},clockRow],{deadline},"missing-state"],
    [[request,clockRow],{deadline,initialState:undefined},"missing-initial-state"],
    [[request,{...clockRow,clock:3}],{deadline},"clock-unavailable"],
    [[request,clockRow],{deadline:{...deadline,clock:{...deadline.clock,transcript:deadline.clock.transcript.replace("11","12")}}},"clock-unavailable"],
  ]) {
    const open = await monitor(rows,options);
    assert.equal(open.status,"open",reason);
    assert.equal(open.reason,reason);
  }
}
