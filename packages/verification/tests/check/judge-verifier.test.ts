import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, writeFile, rm, stat, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { assessObligation, buildVerificationPlan, executeVerificationPlan, readVerificationState, runVerifier, specification, specificationObligation } from "@archeonis/unvibe-verification";
import { llmJudge, type JudgeProvider, type JudgeRequest } from "@archeonis/unvibe-verification/judge";
import { piJudge } from "@archeonis/unvibe-verification/pi-judge";

const sha = (text:string)=>createHash("sha256").update(text).digest("hex");
const answer = (status:"accepted"|"rejected"="accepted",material="readme.md")=>({status,criteria:[{id:"behavior",verdict:status === "accepted" ? "met" : "unmet",
  reason:"The supplied text addresses the named criterion.",references:[{material,quote:"Reports rejection."}]}]});

test("judge assessment resolves a named rubric, validates citations and tracks model, material and rubric freshness",async(t)=>{
  const root = await mkdtemp(join(tmpdir(),"uv-judge-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"refinements"));
  await writeFile(join(root,"refinements/judge.refinement.ts"),"export default {};");
  const material = "readme.md";
  await writeFile(join(root,material),"Reports rejection.");
  await writeFile(join(root,"!notes.md"),"Reports rejection.");
  const unused:JudgeProvider = {identity:{id:"fixture",model:"fake",version:"1"},async judge(){assert.fail("invalid material reached provider");}};
  for (const materials of [["!notes.md"],[material,"!notes.md"]]) {
    assert.throws(()=>llmJudge({provider:unused,materials}),/Invalid judge material/);
  }
  let expectedRequirement = "Describe rejections.";
  const rubric = (requirement:string)=>{expectedRequirement=requirement;return writeFile(join(root,"qualitative.uv"),`module Docs
    type Criterion = product id:String,requirement:String end product end type
    type Rejection:point List(Criterion) = [record id:"behavior",requirement:"${requirement}" end record,
      record id:"wording",requirement:"Identify the rejection wording." end record] end type
  end module`);};
  const assessmentAnswer = (status:"accepted"|"rejected"="accepted",materialId=material)=>{
    const response=answer(status,materialId);
    response.criteria.push({...response.criteria[0],id:"wording",reason:"The rejection wording is explicit."});
    return response;
  };
  await rubric("Describe rejections.");
  let response:unknown = assessmentAnswer(), calls = 0, version = "1", cap = 4096, transient = false;
  const provider = ():JudgeProvider=>({identity:{...{id:"fixture",model:"fake",version,canary:"not-evidence"}},async judge(request) {
    calls++;
    assert.deepEqual(request.materials.map(({id})=>id),[material]);
    assert.deepEqual(request.criteria,[{id:"behavior",requirement:expectedRequirement},{id:"wording",requirement:"Identify the rejection wording."}]);
    if (response instanceof Error) throw response;
    return response;
  }});
  const verifier = ()=>{
    const judge=llmJudge({provider:provider(),materials:[material],maxBytes:cap});
    return {...judge,async verify(request: Parameters<typeof judge.verify>[0]) {
      if (!transient) return judge.verify(request);
      await writeFile(join(root,material),"Transient material.");
      try { return await judge.verify(request); }
      finally { await writeFile(join(root,material),"Reports rejection."); }
    }};
  };
  const plan = () => buildVerificationPlan({projectRoot:root,loadBindings:async()=>({assessment:specificationObligation(
    specification("../qualitative.uv").claim("Docs.Rejection"),{verifiers:{judge:verifier()}}),
  })});
  const run = async()=>{
    const {obligations:[binding]} = await plan();
    const [check] = binding.verifiers;
    const result = await runVerifier(binding,check,{projectRoot:root});
    return {result,status:assessObligation(binding,new Map([[check.id,result]]))};
  };
  assert.equal((await run()).status,"accepted");
  assert.equal((await run()).result.basis,"qualitative");
  for (const [value,verdict] of [[assessmentAnswer("rejected"),"refuted"],[{status:"insufficient"},"inconclusive"],
    [assessmentAnswer("accepted","unselected.md"),"invalid"],[{},"invalid"],[new Error("offline"),"execution-fault"]] as const) {
    response = value;
    assert.equal((await run()).result.verdict,verdict);
  }
  for (const field of ["criteria","references"] as const) {
    const malformed=assessmentAnswer();
    const list=field === "criteria" ? malformed.criteria : malformed.criteria[0].references;
    Object.defineProperty(list, Symbol.iterator, {value:function*(){}});
    response=malformed;
    assert.equal((await run()).result.verdict,"invalid");
  }
  response = assessmentAnswer();
  const {obligations:[binding]}=await plan();
  assert.doesNotMatch(JSON.stringify(binding.verifiers[0].verifier),/canary|not-evidence/);
  await executeVerificationPlan({plan});
  const lock=join(root,"unvibe-verification.lock.json"), beforeDrift=await readFile(lock);
  const [stored]=await readVerificationState(await plan());
  assert.equal(stored.id,binding.verifiers[0].id);
  assert.equal(stored.obligationId,binding.id);
  assert.deepEqual([stored.freshness,stored.result?.verdict,stored.result?.basis],["current","passed","qualitative"]);
  assert.deepEqual(stored.result?.detail,{
    ...assessmentAnswer(),provider:{id:"fixture",model:"fake",version:"1"},
    rubric:sha(JSON.stringify([{id:"behavior",requirement:expectedRequirement},{id:"wording",requirement:"Identify the rejection wording."}])),
    materials:[{id:material,digest:sha("Reports rejection.")}],
  });
  const state=JSON.parse(beforeDrift.toString());
  assert.deepEqual(Object.keys(state).sort(),["format","records","revision"]);
  assert.deepEqual(Object.keys(state.records),[stored.id]);
  assert.doesNotMatch(beforeDrift.toString(),/canary|not-evidence/);
  const priorCalls=calls;
  transient=true;
  await assert.rejects(executeVerificationPlan({plan}),/changed during verification/);
  transient=false;
  assert.deepEqual(await readFile(lock),beforeDrift);
  assert.equal(calls,priorCalls);
  for (const change of [()=>writeFile(join(root,material),"Reports rejection. Edited."),()=>rubric("Describe rejection handling."),()=>{version="2"}]) {
    await change();
    assert.equal((await readVerificationState(await plan()))[0].freshness,"stale");
    await executeVerificationPlan({plan});
  }
  let before = calls;
  cap = 2;
  assert.equal((await run()).result.verdict,"inconclusive"); assert.equal(calls,before);
  const oversized=await readVerificationState(await plan());
  assert.equal(oversized[0].freshness,"stale");
  assert.equal((await executeVerificationPlan({plan}))[0].result?.verdict,"inconclusive");
  assert.equal(calls,before);
  cap = 4096;
  const outside = await mkdtemp(join(tmpdir(),"uv-judge-outside-"));
  t.after(()=>rm(outside,{recursive:true,force:true}));
  await writeFile(join(outside,"file.md"),"Reports rejection.");
  await rm(join(root,material)); await symlink(join(outside,"file.md"),join(root,material));
  before=calls;
  assert.equal((await run()).result.verdict,"inconclusive"); assert.equal(calls,before);
});

test("Pi judge opens bounded, fresh, tool-free sessions only after authorization",async()=>{
  const model = {provider:"fixture",id:"model"}, request:JudgeRequest = {claim:"Claim",criteria:[{id:"behavior",requirement:"Check it"}],
    materials:[{id:"readme.md",digest:"fixture",text:"Reports rejection."}]};
  let open = 0, dispose = 0;
  let allow = false, foreignTool = false, hang = false, substitute = false;
  const dirs:string[] = [];
  const sdk = async()=>({SessionManager:{inMemory:()=>({inMemory:true})},SettingsManager:{inMemory:(value:unknown)=>value},createExtensionRuntime:()=>({}),
    async createAgentSession(options:Record<string,unknown>) {
      open++; dirs.push(String(options.cwd));
      assert.deepEqual(options.tools,[]); assert.equal(options.noTools,"all");
      const resources = options.resourceLoader as {getExtensions():{extensions:unknown[]};getAgentsFiles():{agentsFiles:unknown[]}};
      assert.deepEqual(resources.getExtensions().extensions,[]); assert.deepEqual(resources.getAgentsFiles().agentsFiles,[]);
      assert.deepEqual(options.sessionManager,{inMemory:true});
      return {session:{model:substitute ? {...model,id:"different"} : model,getActiveToolNames:()=>foreignTool ? ["read"] : [],async prompt(prompt:string) {
        assert.match(prompt,/Reports rejection/);
        assert.doesNotMatch(prompt,/unselected\.md/);
        if(hang) await new Promise<void>(()=>{});
      }, getLastAssistantText:()=>JSON.stringify(answer()),dispose(){dispose++;}}};
    },
  });
  const provider = piJudge({model,runtime:{},revision:"fixture",authorize:()=>allow,sdk,timeoutMs:100});
  assert.deepEqual(await provider.judge(request),{status:"insufficient"}); assert.equal(open,0);
  allow = true;
  assert.deepEqual(await provider.judge(request),answer());
  assert.deepEqual(await provider.judge(request),answer());
  assert.equal(dispose,2); assert.notEqual(dirs[0],dirs[1]);
  for (const cwd of dirs) await assert.rejects(stat(cwd),{code:"ENOENT"});
  foreignTool = true;
  await assert.rejects(provider.judge(request),/capabilities/);
  foreignTool = false; substitute = true;
  await assert.rejects(provider.judge(request),/model/);
  substitute = false; hang = true;
  await assert.rejects(provider.judge(request),/deadline/);
  assert.equal(dispose,5);
  await assert.rejects(stat(dirs[4]),{code:"ENOENT"});
});
