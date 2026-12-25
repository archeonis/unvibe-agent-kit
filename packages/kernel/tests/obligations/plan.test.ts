import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { buildVerificationPlan, parseObligationSurfaces, verify } from "@archeonis/unvibe-kernel";

test("planning exposes only authored decision surfaces, stable premise slots and explicit dispositions",async t=>{
  const root=await mkdtemp(join(tmpdir(),"uv-derived-plan-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"spec"));
  const file="spec/demo.uv";
  const put=(path:string,body:string)=>writeFile(join(root,path),body);
  await put(file,`module Demo
    type Anchor = Unit end type
    type Always = Unit end type
    type Helper(n:Int):point Int = n end type
    type ScopeValues:point Set(Int) = set[0,1] end type
    type PremiseOne(n:Int) = n=0 end type
    type PremiseTwo(n:Int) = n=1 end type
  end module`);
  const decisions=["Anchor","Always"].map(name=>({id:name,state:"confirmed",source:"fixture",
    approval:{by:"fixture owner",evidence:"review/1"},links:[{entry:file,declaration:["Demo",name]}]}));
  await put("intent.json",JSON.stringify({version:1,decisions}));
  const ruleScope={complete:true,workLimit:80,population:["Demo","ScopeValues"]};
  const lhs={id:"p1",declaration:["Demo","PremiseOne"]},rhs={id:"p2",declaration:["Demo","PremiseTwo"]};
  const primary={id:"requirements",decision:"Anchor",kind:"premises",entry:file,declaration:["Demo","Anchor"],
    premises:[lhs,rhs],scope:ruleScope};
  const inapplicable={id:"point",decision:"Always",kind:"operation",entry:file,declaration:["Demo","Always"],scope:ruleScope};
  const waiver={decision:"Anchor",surface:"requirements",judgment:"independence",slot:"p2",by:"fixture owner",reason:"intentional overlap"};
  const save=(surfaces:unknown[],waivers:unknown[]=[])=>put("obligation-surfaces.json",JSON.stringify({version:1,surfaces,waivers}));
  const list=()=>buildVerificationPlan({projectRoot:root});

  assert.equal((await list()).derived,undefined);
  await save([primary,inapplicable],[waiver]);
  const first=await list();
  const candidates=first.derived!;
  const bySlot=Object.fromEntries(candidates.filter(({slot})=>slot).map(candidate=>[candidate.slot!,candidate]));
  assert.notEqual(bySlot.p1.id,bySlot.p2.id);
  assert.equal(bySlot.p1.targets.find(({role})=>role==="selected-premise")?.declarationId,'["Demo","PremiseOne"]');
  assert.equal(bySlot.p2.targets.find(({role})=>role==="selected-premise")?.declarationId,'["Demo","PremiseTwo"]');
  assert.deepEqual(bySlot.p2.waiver,waiver);
  assert.equal(bySlot.p2.disposition,"waived");
  assert.equal(candidates.filter(({disposition})=>disposition==="inapplicable").length,2);
  assert.ok(candidates.every(candidate=>candidate.source.modelDigest.startsWith("unvibe-model-v1:")));
  assert.ok(!candidates.some(({source})=>source.declarationId==='["Demo","Helper"]'));
  assert.equal(first.obligations.length,2);
  assert.deepEqual((await verify({projectRoot:root,list:true})).derived,candidates);
  await save([inapplicable,{...primary,premises:[rhs,lhs]}],[waiver]);
  assert.deepEqual((await list()).derived,candidates);
  await save([primary],[{...waiver,slot:"absent"}]);
  await assert.rejects(list,/Waiver names no derived obligation/u);
  await save([{...primary,declaration:["Demo","Helper"]}]);
  await assert.rejects(list,/unrelated to the decision/u);

  await save([primary]);
  await put("intent.json",JSON.stringify({version:1,decisions:[{...decisions[0],retirement:{
    reason:"Rule was withdrawn",approval:{by:"fixture owner",evidence:"review/2"},
  }},decisions[1]]}));
  await rm(join(root,file));
  const retired=await list();
  assert.equal(retired.obligations.length,0);
  assert.ok(retired.derived!.every(candidate=>candidate.disposition==="inapplicable" &&
    candidate.reason==="Decision is retired" && "status" in candidate.source && candidate.source.status==="retired"));
});

test("obligation metadata requires authored scopes and unique premise and waiver slots",()=>{
  const base={id:"group",decision:"reviewed",kind:"premises",entry:"spec/claims.uv",declaration:["Rules","Root"],
    scope:{complete:false,workLimit:20},premises:[{id:"first",declaration:["Rules","Fact"]}]};
  const parse=(surfaces:unknown[],waivers:unknown[]=[])=>parseObligationSurfaces(JSON.stringify({version:1,surfaces,waivers}));
  assert.throws(()=>parse([{...base,premises:[...base.premises,...base.premises]}]),/Duplicate premise ID/u);
  assert.throws(()=>parse([base,base]),/Duplicate decision surface/u);
  assert.throws(()=>parse([{...base,scope:{workLimit:20}}]),/explicit completeness/u);
  assert.throws(()=>parse([{...base,scope:{...base.scope,workLimit:0}}]),/work limit/u);
  const carrier={...base.scope,complete:true,evaluationCarrier:["Rules","Integers"]};
  assert.throws(()=>parse([{...base,scope:carrier}]),/own completeness/u);
  const parsed=parse([{...base,scope:{...carrier,evaluationComplete:false}}]);
  assert.equal(parsed.surfaces[0].scope.complete,true);
  assert.equal(parsed.surfaces[0].scope.evaluationComplete,false);
  const {premises:_premises,...graphBase} = base;
  assert.throws(()=>parse([{...graphBase,kind:"behavior",target:["Rules","Fact"],
    scope:{...base.scope,population:["Rules","Integers"]}}]),/population from the linked model/u);
  const waived={decision:"reviewed",surface:"group",judgment:"independence",slot:"first",by:"lead",reason:"documented"};
  assert.throws(()=>parse([base],[waived,waived]),/Duplicate obligation waiver/u);
});
