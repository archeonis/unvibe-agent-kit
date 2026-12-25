import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { inspectIntentEvidence, verify } from "@archeonis/unvibe-kernel";

test("joins derived results to their governing decision and reruns only the checks with changed inputs", async t => {
  const root = await mkdtemp(join(tmpdir(),"uv-derived-evidence-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"spec"));
  const write = (file: string, value: string) => writeFile(join(root,file),value);
  const dependency = (value: string) => write("spec/policy.uv",`module Policy provides Allowed end provides
    type Allowed = ${value} end type end module`);
  await dependency("Unit");
  const entry = "spec/subject.uv", independent = "spec/independent.uv";
  const draft = "draft";
  await write(entry,`import "./policy.uv"
module Subject requires Policy.Allowed end requires
    type Contract(flag:Unit):point Policy.Allowed = flag end type
    type Inputs:point Set(product flag:Unit end product) = set[record flag:unit end record] end type
    type Anchor = Unit end type
    type Fact = Unit end type
end module`);
  await write(independent,`module Independent
    type Contract(flag:Unit):point Int = 0 end type
    type Inputs:point Set(product flag:Unit end product) = set[record flag:unit end record] end type
end module`);
  const decision = (id: string, file: string, declaration: string[])=>({id,state:id === draft ? "open" : "confirmed",
    source:"fixture",...(id === draft ? {note:"Pending"} : {approval:{by:"fixture owner",evidence:"review/1"}}),
    links:[{entry:file,declaration}]});
  const decisions = [
    decision("policy",entry,["Subject","Contract"]),
    decision("separate",independent,["Independent","Contract"]),
    decision("other-owner",entry,["Subject","Contract"]),
    decision("waived",entry,["Subject","Anchor"]),
    decision(draft,entry,["Subject","Contract"]),
  ];
  await write("intent.json",JSON.stringify({version:1,decisions}));
  await write("alternate.json",JSON.stringify({version:1,decisions:[decisions[0]]}));
  const row = (decision: string, file: string, module: string, declaration: string, kind: string)=>({
    id:"derived",decision,entry:file,declaration:[module,declaration],kind,
    scope:{complete:true,population:[module,"Inputs"],workLimit:100},
  });
  const primary = row("policy",entry,"Subject","Contract","operation");
  const separate = row("separate",independent,"Independent","Contract","operation");
  const waived = {...row("waived",entry,"Subject","Anchor","premises"),
    premises:[{id:"fact",declaration:["Subject","Fact"]}]};
  const waive = (judgment: string, slot?:string)=>({decision:"waived",surface:"derived",judgment,slot,
    by:"fixture owner",reason:"The baseline intentionally keeps the premise"});
  await write("obligation-surfaces.json",JSON.stringify({version:1,surfaces:[
    primary,separate,waived,{...primary,decision:draft},
  ],waivers:[waive("consistency"),waive("independence","fact")]}));

  const report = async ()=>Object.fromEntries((await inspectIntentEvidence({projectRoot:root})).decisions.map(item=>[item.id,item]));
  const first = await verify({projectRoot:root,changed:true});
  assert.equal(first.status,"accepted");
  assert.equal(first.obligations.length,4);
  assert.equal(new Set(first.derived?.map(({id})=>id)).size,first.derived?.length);
  assert.ok(first.obligations.every(({checks})=>checks[0].execution === "ran"));
  const checked = await report();
  assert.ok(checked.policy.links[0].obligations.every(({checks})=>checks[0].freshness === "current"));
  assert.equal(checked["other-owner"].links[0].obligations.length,0);
  assert.equal(checked.waived.derived?.[0].waiver?.by,"fixture owner");
  assert.equal(checked.draft.derived?.[0].disposition,"inapplicable");
  assert.match(checked.draft.derived?.[0].reason ?? "",/no governing approval/u);
  const alternative = (await inspectIntentEvidence({projectRoot:root,decisionFile:"alternate.json"})).decisions[0];
  assert.equal(alternative.derived,undefined);
  assert.equal(alternative.links[0].obligations.length,0);

  const rerun = await verify({projectRoot:root,changed:true});
  assert.ok(rerun.obligations.every(({checks})=>checks[0].execution === "reused"));
  await dependency("Never");
  const stale = await report();
  assert.ok(stale.policy.links[0].obligations.every(({checks})=>checks[0].freshness === "stale"));
  assert.deepEqual(stale.separate,checked.separate);
  const changed = await verify({projectRoot:root,changed:true});
  assert.deepEqual(changed.derived?.map(({id})=>id),first.derived?.map(({id})=>id));
  for (const check of changed.obligations) {
    assert.equal(check.checks[0].execution,check.key.startsWith("policy:") ? "ran" : "reused");
  }
  const refreshed = await report();
  const failure = refreshed.policy.links[0].obligations.find(({key})=>key.endsWith("constructivity"));
  assert.equal(failure?.checks[0].result?.verdict,"refuted");
  assert.ok(refreshed.policy.issues.some(({code,obligation})=>code === "refuted-obligation" && obligation === failure?.id));
  await rm(join(root,"intent.json"));
  const afterRemoval = (await inspectIntentEvidence({projectRoot:root,decisionFile:"alternate.json"})).decisions[0];
  assert.equal(afterRemoval.derived,undefined);
  assert.equal(afterRemoval.links[0].obligations.length,0);
});
