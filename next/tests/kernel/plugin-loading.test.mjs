import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { admitPluginEvidence, discoverPlugins, executePlugin, replayPluginDiagnostics } from "../../packages/kernel/dist/plugin-loader.js";

const root = await mkdtemp(join(tmpdir(), "unvibe-k02-"));
after(() => rm(root, {recursive:true,force:true}));
const view = JSON.parse(await readFile(new URL("./fixtures/k01/linked-view.json",import.meta.url),"utf8")).view;
const symbol = {snapshot:view.model.snapshot,symbol:view.binders[0].id};
const request = {apiVersion:1,model:view.model,inputs:[],route:"check",obligation:{
    id:"fixture-claim",family:"SEM-01",origin:symbol,clause:"fixture",judgment:"truth",operands:[],
    assumptions:[],dependencies:[],subgoals:[],scope:{kind:"derived",domain:symbol},
    subject:{kind:"model",snapshot:view.model.snapshot},requiredEvidence:"proof",
}};
const selector = {kind:"proof",fragment:"fixture-fragment"};
const tool = {id:"fixture-checker",version:"2.0.0"};
const capability = {apiVersion:1,id:"check",kind:"proof",families:["SEM-01"],fragment:selector.fragment,
    scopes:["derived"],evidence:["proof"]};
const docker = {host:"unix:///var/run/docker.sock",image:"node@sha256:4a5807762790d6e489c993634938788d597859e636be4c5219f4f3690119ba2f"};
const context = () => ({attempt:"k02-fixture",limits:{wallTimeMs:15000},signal:new AbortController().signal});
const host = {mode:"host",version:"1.0.0"};
const isolated = {mode:"isolated",version:"1.0.0"};

async function install(name,{version=1,disagree=false,missing=false,sentinel}={}) {
    const directory = join(root,"node_modules",name);
    const marker = join(root,`${name}.log`);
    await mkdir(directory,{recursive:true});
    const declared = {apiVersion:version,entry:"backend.mjs",tool,capabilities:[{...capability,apiVersion:version}]};
    await writeFile(join(directory,"package.json"),JSON.stringify({name,version:"1.0.0",unvibe:declared}));
    await writeFile(join(directory,"allowed.txt"),"allowed-input");
    if (!missing) await writeFile(join(directory,"backend.mjs"),`
        import {appendFileSync,readFileSync} from "node:fs";
        ${sentinel ? "" : `appendFileSync(${JSON.stringify(marker)}, "load\\n");`}
        export const manifest = ${JSON.stringify({...declared,tool:disagree?{...tool,version:"3.0.0"}:tool})};
        export async function check(request,context,host) {
            ${sentinel ? "" : `appendFileSync(${JSON.stringify(marker)}, "run\\n");`}
            const linked = await host.resolveModel(request.model);
            if (linked.model.snapshot !== request.model.snapshot) throw new Error("Wrong model");
            let payload = "forged";
            ${sentinel ? `
                const input = readFileSync(new URL("./allowed.txt",import.meta.url),"utf8");
                try { readFileSync(${JSON.stringify(sentinel)},"utf8"); payload = "outside-readable"; }
                catch (error) { payload = input + ":" + error.code; }
            ` : ""}
            return {kind:"proof",evidence:{format:"fixture-proof",payload,identity:{
                obligation:request.obligation.id,model:request.model,subject:request.obligation.subject,
                scope:request.obligation.scope,assumptionsDigest:"fixture-premises",
                translator:{id:"fixture-translator",version:"1"},
                provider:{id:${JSON.stringify(name)},version:"1.0.0"},tool:manifest.tool,
                replay:{recipe:"fixture",digest:"fixture-replay"},
            }}};
        }`);
    return marker;
}

async function run(names,policy,options={}) {
    const catalog = await discoverPlugins(root,names);
    return executePlugin(catalog,request,selector,view,context(),{packages:policy,...options});
}

async function absent(path) {
    await assert.rejects(readFile(path),{code:"ENOENT"});
}

test("metadata discovery runs nothing and selection runs only one trusted install",async()=>{
    const a=await install("provider-a");
    const b=await install("provider-b");
    const catalog=await discoverPlugins(root,["provider-b","provider-a"]);
    assert.deepEqual(catalog.map(plugin=>plugin.name),["provider-a","provider-b"]);
    await absent(a);
    await absent(b);
    const result=await executePlugin(catalog,request,selector,view,context(),{packages:{"provider-a":host,"provider-b":host}});
    assert.equal(result.outcome.kind,"candidate");
    assert.equal(result.outcome.authority,"host");
    assert.equal(await readFile(a,"utf8"),"load\nrun\n");
    await absent(b);
    assert.equal(await admitPluginEvidence(result,request,view,()=>false),false);
    assert.equal(replayPluginDiagnostics(result,false),undefined);
    assert.deepEqual(replayPluginDiagnostics(result,true),{backend:{id:"provider-a",version:"1.0.0"},tool});
});

test("load errors leave the claim open and deny imports before execution",async()=>{
    const wrong=await install("wrong-version",{version:2});
    const denied=await install("denied");
    const missing=await install("missing",{missing:true});
    const mismatch=await install("disagrees",{disagree:true});
    for (const [name,policy,code] of [
        ["wrong-version",{"wrong-version":host},"incompatible-version"],
        ["denied",{},"untrusted-route"],
        ["missing",{missing:host},"missing-backend"],
        ["disagrees",{disagrees:host},"manifest-export-mismatch"],
    ]) {
        const result=await run([name],policy);
        assert.deepEqual(result.outcome,{kind:"open",obligation:request.obligation.id,code});
    }
    assert.deepEqual((await run([],{})).outcome,{kind:"open",obligation:request.obligation.id,code:"no-eligible-route"});
    await absent(wrong);
    await absent(denied);
    await absent(missing);
    assert.equal(await readFile(mismatch,"utf8"),"load\n");
});

test("an isolation-required backend sees declared inputs and cannot read the host sentinel",async()=>{
    const sentinel=join(root,"outside.txt");
    await writeFile(sentinel,"host-only");
    await install("isolated",{sentinel});
    assert.equal(await readFile(sentinel,"utf8"),"host-only");
    assert.deepEqual((await run(["isolated"],{isolated})).outcome,{kind:"open",obligation:request.obligation.id,code:"isolation-unavailable"});
    const result=await run(["isolated"],{isolated},{docker});
    assert.equal(result.outcome.kind,"candidate",JSON.stringify(result));
    assert.equal(result.outcome.authority,"isolated");
    assert.equal(result.outcome.candidate.evidence.payload,"allowed-input:ENOENT");
    assert.equal(await admitPluginEvidence(result,request,view,()=>false),false);
    assert.deepEqual(replayPluginDiagnostics(result,true),{backend:{id:"isolated",version:"1.0.0"},tool});
});
