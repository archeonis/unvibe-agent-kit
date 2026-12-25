import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { inspectIntentEvidence, verify } from "@archeonis/unvibe-kernel";

const entry = "spec/demo.uv";
const name = (declaration: string) => ["Demo", declaration];
const source = `module Demo
  type Anchor = Unit end type
  type Zero(n:Int) = n=0 end type
  type One(n:Int) = n=1 end type
  type Nonnegative(n:Int) = n>=0 end type
  type Nobody(n:Int) = n>9 end type
  type AlsoZero(n:Int) = n<=0 end type
  type Selective(n:Int) = if n=0 then [0][1]=0 else Unit end type
  type Valuations:point Set(product n:Int end product) = set[record n:0 end record,record n:1 end record] end type
  type Pairs:point Set(product n:Int,m:Int end product) = set[record n:0,m:1 end record,record n:1,m:0 end record] end type
  type Integers:point Set(Int) = set[0,1] end type
  type Parameterized(n:Int):point Set(Int) = set[n] end type
  type Positive = Restricted(Int, n=>n>0) end type
  type Empty = Restricted(Int, n=>n>10) end type
  type Add(n:Int,m:Int):point Int = n+m+cardinality(Members(Int)) end type
  type Vacuous(n:Empty):point Int = n end type
  type InvalidResult(n:Int):point Positive = 0 end type
  type UndefinedResult(n:Int):point Int = [0][1] end type
  type Accept(n:Int):point Int = n+1 end type
end module`;

const scope = {population:name("Valuations"),complete:true,workLimit:100};
const setScope = {...scope,population:name("Integers")};
const pairScope = {...scope,population:name("Pairs"),evaluationCarrier:name("Integers"),evaluationComplete:true};
function surface(id: string, declaration: string, kind: string, settings: typeof scope, extra = {}) {
  return {id,declaration:name(declaration),kind,entry,decision:declaration,scope:settings,...extra};
}
function premises(id: string, declarations: string[], settings = scope) {
  return surface(id,"Anchor","premises",settings,{
    premises:declarations.map(declaration=>({id:declaration,declaration:name(declaration)})),
  });
}

test("derives witnessed consistency, inhabitation, non-vacuity and valid construction in the declared finite scope",async t=>{
  const root = await mkdtemp(join(tmpdir(),"uv-derived-finite-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"spec"));
  await writeFile(join(root,entry),source);
  const surfaces = [
    premises("zero",["Zero"]),premises("one",["One"]),premises("disjoint",["Zero","One"]),
    premises("contradictory",["Nonnegative","Zero","One"]),
    premises("equivalent",["AlsoZero","Zero"]),
    premises("open-entailment",["One","Nonnegative"],{...scope,complete:false}),
    surface("compatible","Zero","composition",scope,{assumption:name("Nonnegative")}),
    surface("incompatible","One","composition",scope,{assumption:name("Zero")}),
    surface("composition-open","Zero","composition",{...scope,complete:false},{assumption:name("Nonnegative")}),
    premises("shared",["Zero","Nonnegative"]),premises("unknown-before-witness",["Selective"]),
    premises("partial",["Zero","One"],{...scope,complete:false}),
    premises("budget",["Zero"],{...scope,workLimit:1}),
    premises("invalid-scope",["Zero"],{...scope,population:name("Parameterized")}),
    surface("positive","Positive","initializer",setScope),
    surface("empty","Empty","initializer",setScope),
    surface("adder","Add","operation",pairScope),
    surface("inner-partial","Add","operation",{...pairScope,evaluationComplete:false} as typeof scope),
    surface("vacuous","Vacuous","operation",scope),
    surface("invalid-result","InvalidResult","operation",scope),
    surface("undefined-result","UndefinedResult","operation",scope),
    surface("accept","Accept","operation",scope),
    surface("helper","Anchor","operation",scope),
    {...premises("unapproved",["Zero"]),decision:"draft"},
    {...surface("unapproved-composition","Zero","composition",scope,{assumption:name("Nonnegative")}),decision:"draft-compose"},
    {...surface("unapproved-init","Positive","initializer",setScope),decision:"draft-init"},
  ];
  const decisions = [...new Map(surfaces.map(({decision,declaration})=>[decision,{
    id:decision,state:decision.startsWith("draft") ? "open" : "confirmed",source:"fixture",
    ...(decision.startsWith("draft") ? {note:"Pending approval"} : {approval:{by:"fixture owner",evidence:"review/1"}}),
    links:[{entry,declaration}],
  }])).values()];
  await writeFile(join(root,"intent.json"),JSON.stringify({version:1,decisions}));
  await writeFile(join(root,"obligation-surfaces.json"),JSON.stringify({version:1,surfaces,waivers:[]}));
  const report = await verify({projectRoot:root});
  const result = (id: string, judgment: string) =>
    report.obligations.find(({key})=>key.split(":").slice(1).join(":") === `${id}:${judgment}`)?.checks[0].result;
  const verdict = (id: string, judgment: string) => result(id,judgment)?.verdict;
  for (const id of ["zero","one","shared","unknown-before-witness"]) assert.equal(verdict(id,"consistency"),"passed",id);
  assert.equal(verdict("disjoint","consistency"),"refuted");
  assert.equal(verdict("partial","consistency"),"inconclusive");
  assert.match(result("partial","consistency")!.reason!,/population is incomplete/u);
  assert.equal(verdict("budget","consistency"),"inconclusive");
  assert.match(result("budget","consistency")!.reason!,/work limit/u);
  assert.equal(verdict("invalid-scope","consistency"),"invalid");
  assert.match(result("invalid-scope","consistency")!.reason!,/parameterless point/u);
  assert.equal(verdict("positive","inhabitation"),"passed");
  assert.equal(verdict("empty","inhabitation"),"refuted");
  assert.equal(verdict("adder","non-vacuity"),"passed");
  assert.equal(verdict("adder","constructivity"),"passed");
  assert.equal(verdict("inner-partial","constructivity"),"inconclusive");
  assert.equal(verdict("vacuous","non-vacuity"),"refuted");
  assert.equal(verdict("invalid-result","constructivity"),"refuted");
  assert.equal(verdict("undefined-result","constructivity"),"refuted");
  assert.deepEqual(result("invalid-result","constructivity")!.detail,{
    diagnostic:"inadmissible-result",outcome:"witness",output:'["unvibe-point-v1",["int","0"]]',
    point:'["unvibe-point-v1",["record",[["n",["int","0"]]]]]',work:4,
  });
  assert.match(JSON.stringify(result("undefined-result","constructivity")!.detail),/"diagnostic":"undefined-result"/u);
  assert.equal(verdict("accept","constructivity"),"passed");
  assert.equal(verdict("compatible","compatibility"),"passed");
  assert.equal(verdict("incompatible","compatibility"),"refuted");
  assert.equal(verdict("composition-open","compatibility"),"inconclusive");
  assert.equal(verdict("shared","independence:Zero"),"passed");
  assert.match(JSON.stringify(result("shared","independence:Nonnegative")!.detail),/"classification":"entailed"/u);
  assert.match(JSON.stringify(result("equivalent","independence:Zero")!.detail),/"classification":"equivalent"/u);
  assert.match(JSON.stringify(result("contradictory","independence:Nonnegative")!.detail),/"classification":"contradictory-premises"/u);
  assert.equal(verdict("contradictory","independence:Nonnegative"),"inconclusive");
  assert.equal(verdict("open-entailment","independence:Nonnegative"),"inconclusive");
  const intent = await inspectIntentEvidence({projectRoot:root});
  for (const [id,judgment] of [["disjoint","consistency"],["empty","inhabitation"],["vacuous","non-vacuity"],
    ["invalid-result","constructivity"],["undefined-result","constructivity"],["incompatible","compatibility"]]) {
    const candidate = report.derived?.find(item=>item.surface === id && item.judgment === judgment);
    assert.ok(candidate);
    const decision = intent.decisions.find(({id})=>id === candidate.decision);
    assert.ok(decision?.issues.some(({code,obligation})=>code === "refuted-obligation" && obligation === candidate.id),id);
  }
  for (const [id,slot,code,classification] of [
    ["shared","Nonnegative","refuted-obligation","entailed"],
    ["equivalent","Zero","refuted-obligation","equivalent"],
    ["contradictory","Nonnegative","open-obligation","contradictory-premises"],
  ]) {
    const candidate = report.derived?.find(item=>item.surface === id && item.judgment === "independence" && item.slot === slot);
    assert.ok(candidate);
    const decision = intent.decisions.find(({id})=>id === candidate.decision);
    assert.ok(decision?.issues.some(issue=>issue.code === code && issue.obligation === candidate.id),id);
    const evidence = decision.links[0].obligations.find(({id})=>id === candidate.id)?.checks[0].result?.detail;
    assert.equal((evidence as Record<string,unknown>).classification,classification);
  }
  assert.ok(report.derived?.filter(({surface})=>["helper","unapproved","unapproved-init","unapproved-composition"].includes(surface))
    .every(({disposition})=>disposition === "inapplicable"));
});
