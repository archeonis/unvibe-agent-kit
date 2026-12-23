import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { piJudge } from "../dist/pi-judge.js";
import type { JudgeRequest } from "../dist/response.js";

const sha = (text:string)=>createHash("sha256").update(text).digest("hex");
const answer = (status:"accepted"|"rejected"="accepted",material="readme.md")=>({status,criteria:[{id:"behavior",verdict:status === "accepted" ? "met" : "unmet",
  reason:"The supplied text addresses the named criterion.",references:[{material,quote:"Reports rejection."}]}]});

test("Pi judge opens bounded, fresh, tool-free sessions only after authorization",async()=>{
  const endpoint="https://fixture.invalid/", model = {provider:"openai",id:"model",api:"openai-responses",baseUrl:endpoint,input:["text"],contextWindow:32000,maxTokens:4000};
  const request:JudgeRequest = {claim:"Claim",criteria:[{id:"behavior",requirement:"Check it"}],
    materials:[{id:"readme.md",digest:sha("Reports rejection."),text:"Reports rejection."}]};
  const runtime={getPhysicalModel:()=>model,async prepareRequest(model:unknown,options:unknown){
    return {model,options,provider:{streamSimple(_model:unknown,_context:unknown,options:{signal:AbortSignal}){starts++;lastSignal=options.signal;return {};}}};
  }};
  let open = 0, dispose = 0, starts = 0, lastSignal:AbortSignal|undefined;
  let creation:Promise<void>|undefined, preflight:Promise<void>|undefined, promptExited:(()=>void)|undefined;
  let allow = false, foreignTool = false, hang = false, substitute = false;
  const dirs:string[] = [];
  const sdk = async()=>({SessionManager:{inMemory:()=>({inMemory:true})},SettingsManager:{inMemory:(value:unknown)=>value},createExtensionRuntime:()=>({}),
    async createAgentSession(options:Record<string,unknown>) {
      open++; dirs.push(String(options.cwd));
      await creation;
      assert.deepEqual(options.tools,[]); assert.equal(options.noTools,"all");
      const resources = options.resourceLoader as {getExtensions():{extensions:unknown[]};getAgentsFiles():{agentsFiles:unknown[]}};
      assert.deepEqual(resources.getExtensions().extensions,[]); assert.deepEqual(resources.getAgentsFiles().agentsFiles,[]);
      assert.deepEqual(options.sessionManager,{inMemory:true});
      const agent={async streamFunction(_model:unknown,_context?:unknown){assert.fail("unguarded transport");}};
      return {session:{agent,model:substitute ? {...model,id:"different"} : model,getActiveToolNames:()=>foreignTool ? ["read"] : [],async prompt(prompt:string) {
        assert.match(prompt,/Reports rejection/);
        assert.doesNotMatch(prompt,/unselected\.md/);
        try {
          await preflight;
          await agent.streamFunction(model,{});
          if(hang) await new Promise<void>((done)=>lastSignal?.addEventListener("abort",()=>done(),{once:true}));
        } finally { promptExited?.(); }
      }, messages:[{role:"assistant",stopReason:"stop",content:[{type:"text",text:JSON.stringify(answer())}]}],dispose(){dispose++;}}};
    },
  });
  const provider = piJudge({model:{provider:model.provider,id:model.id,endpoint},runtime,revision:"fixture",authorize:()=>allow,sdk,timeoutMs:100});
  assert.deepEqual(await provider.judge(request),{status:"insufficient"}); assert.equal(open,0);
  allow = true;
  assert.deepEqual(await provider.judge(request),answer());
  assert.deepEqual(await provider.judge(request),answer());
  assert.equal(dispose,2); assert.notEqual(dirs[0],dirs[1]);
  for (const cwd of dirs) await assert.rejects(stat(cwd),{code:"ENOENT"});
  foreignTool = true;
  await assert.rejects(provider.judge(request),/capabilities/);
  foreignTool = false; substitute = true;
  await assert.rejects(provider.judge(request),/route/);
  substitute = false; hang = true;
  await assert.rejects(provider.judge(request),/deadline/);
  assert.equal(dispose,5);
  assert.equal(lastSignal?.aborted,true);
  await assert.rejects(stat(dirs[4]),{code:"ENOENT"});

  hang=false;
  let release!:()=>void;
  preflight=new Promise<void>((done)=>{release=done;});
  const exited=new Promise<void>((done)=>{promptExited=done;});
  const before=starts;
  await assert.rejects(provider.judge(request),/deadline/);
  release(); await exited;
  assert.equal(starts,before);
  assert.equal(dispose,6);
  await assert.rejects(stat(dirs[5]),{code:"ENOENT"});

  preflight=undefined;
  let releaseCreation!:()=>void;
  creation=new Promise<void>((done)=>{releaseCreation=done;});
  await assert.rejects(provider.judge(request),/deadline/);
  assert.equal(dispose,6);
  releaseCreation();
  await new Promise<void>((done)=>setImmediate(done));
  assert.equal(dispose,7);
  assert.equal(starts,before);
  await assert.rejects(stat(dirs[6]),{code:"ENOENT"});
});

test("T09-01/02/07: the installed Pi session gates the effective offline transport and terminal result",async(t)=>{
  const {ModelRuntime}=await import("@earendil-works/pi-coding-agent");
  const {createAssistantMessageEventStream}=await import("@earendil-works/pi-ai");
  const root=await mkdtemp(join(tmpdir(),"uv-pi-offline-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const runtime=await ModelRuntime.create({authPath:join(root,"auth.json"),modelsPath:null,allowModelNetwork:false,refreshOnCreate:false});
  const model=runtime.getPhysicalModel("openai","gpt-4o")!;
  assert.ok(model);
  const endpoint=model.baseUrl;
  let override:string|undefined, stopReason="stop", readMode=false, readTurn=0, realTransport=false;
  const requests:{url:string;redirect:RequestRedirect|undefined}[]=[];
  t.mock.method(globalThis,"fetch",async(input:RequestInfo|URL,init?:RequestInit)=>{
    const url=input instanceof Request ? input.url : String(input);
    requests.push({url,redirect:init?.redirect});
    // Stop at the actual HTTP boundary; never use the network.
    return new Response("Offline fixture",{status:400});
  });
  const longText="BOUND MATERIAL "+"a".repeat(33000);
  const sends:string[]=[];
  const seam=runtime as unknown as {prepareRequest(...args:unknown[]):Promise<{provider:object;model:{baseUrl:string};options:object}>};
  const prepare=seam.prepareRequest.bind(runtime);
  t.mock.method(runtime,"hasConfiguredAuth",()=>true);
  t.mock.method(runtime,"getAuth",async()=>({auth:{headers:{"X-Fixture":"offline"},...(override ? {baseUrl:override} : {})}}));
  t.mock.method(seam,"prepareRequest",async(...args:unknown[])=>{
    const request=await prepare(...args);
    if (realTransport) return {...request,options:{...request.options,apiKey:"offline-test-placeholder"}};
    return {...request,provider:{streamSimple(effective:typeof model,context:{messages:{role:string;content:unknown;toolsAdded?:{name:string}[]}[]}){
      sends.push(effective.baseUrl);
      const stream=createAssistantMessageEventStream();
      let reason=stopReason, content:unknown[]=[{type:"text",text:JSON.stringify(answer())}];
      if (readMode) {
        assert.deepEqual(context.messages.flatMap(({toolsAdded})=>toolsAdded ?? []).map(({name})=>name),["read_judge_material"]);
        assert.doesNotMatch(JSON.stringify(context.messages),/a{100}/);
        if (++readTurn === 1) {
          reason="toolUse";
          content=[{type:"toolCall",id:"bounded",name:"read_judge_material",arguments:{id:"large.md",offset:0,length:14}},
            {type:"toolCall",id:"unselected",name:"read_judge_material",arguments:{id:"other.md",offset:0,length:1}},
            {type:"toolCall",id:"range",name:"read_judge_material",arguments:{id:"large.md",offset:longText.length,length:1}}];
        } else {
          const results=context.messages.filter(({role})=>role === "toolResult") as unknown as {toolCallId:string;isError:boolean;content:unknown}[];
          assert.equal(results.length,3);
          assert.equal(results.find(({toolCallId})=>toolCallId === "bounded")?.isError,false);
          assert.match(JSON.stringify(results.find(({toolCallId})=>toolCallId === "bounded")?.content),/BOUND MATERIAL/);
          for (const id of ["unselected","range"]) assert.equal(results.find(({toolCallId})=>toolCallId === id)?.isError,true);
        }
      }
      stream.end({role:"assistant",content:content as never,api:effective.api,provider:effective.provider,model:effective.id,
        usage:{input:0,output:0,cacheRead:0,cacheWrite:0,totalTokens:0,cost:{input:0,output:0,cacheRead:0,cacheWrite:0,total:0}},stopReason:reason as "stop",timestamp:Date.now()});
      return stream;
    }}};
  });
  const selected={provider:model.provider,id:model.id,endpoint}, request:JudgeRequest={claim:"Claim",criteria:[{id:"behavior",requirement:"Check it"}],
    materials:[{id:"readme.md",digest:sha("Reports rejection."),text:"Reports rejection."}]};
  const judge=piJudge({model:selected,runtime,revision:"offline-fixture",authorize:(captured,destination)=>{
    assert.deepEqual(captured,request);
    assert.equal(destination.endpoint,new URL(endpoint).href);
    return true;
  }});
  assert.deepEqual(await judge.judge(request),answer());
  assert.deepEqual(sends,[endpoint]);
  for (const reason of ["error","aborted","length"]) {
    stopReason=reason;
    assert.deepEqual(await judge.judge(request),{status:"insufficient"},reason);
  }
  stopReason="stop";
  const before=sends.length;
  override="https://unapproved.invalid/v1";
  assert.deepEqual(await judge.judge(request),{status:"insufficient"});
  assert.equal(sends.length,before);
  override=undefined; readMode=true;
  const large={...request,materials:[{id:"large.md",digest:sha(longText),text:longText}]};
  const bounded=piJudge({model:selected,runtime,revision:"offline-reader",authorize:(captured)=>{assert.deepEqual(captured,large);return true;}});
  assert.deepEqual(await bounded.judge(large),answer());
  assert.equal(readTurn,2);
  const excessive="a".repeat(262145);
  assert.deepEqual(await bounded.judge({...large,materials:[{id:"large.md",digest:sha(excessive),text:excessive}]}),{status:"insufficient"});
  assert.equal(readTurn,2);
  let routed=0;
  runtime.registerVirtualModel({provider:model.provider,id:"fixture-route",name:"Fixture route",route(){
    routed++;
    return {model:runtime.getPhysicalModel("anthropic","claude-sonnet-4-6")!,thinkingLevel:"off"};
  }});
  assert.throws(()=>piJudge({model:{...selected,id:"fixture-route"},runtime,revision:"offline",authorize:()=>true}),/catalog/);
  assert.equal(routed,0);
  assert.equal(readTurn,2);
  realTransport=true;
  assert.deepEqual(await judge.judge(request),{status:"insufficient"});
  assert.deepEqual(requests,[{url:new URL(endpoint.replace(/\/$/u,"")+"/responses").href,redirect:"error"}]);
  const azure={...model,provider:"azure",api:"azure-openai-responses"};
  assert.throws(()=>piJudge({model:{...selected,provider:azure.provider},runtime:{getPhysicalModel:()=>azure,
    prepareRequest:()=>assert.fail("unsupported transport was prepared")},revision:"offline",authorize:()=>true}),/Unsupported Pi judge transport/);
  assert.equal(requests.length,1);
  assert.throws(()=>piJudge({model:selected,runtime:{getPhysicalModel:()=>model},revision:"offline",authorize:()=>true}),/configuration/);
});
