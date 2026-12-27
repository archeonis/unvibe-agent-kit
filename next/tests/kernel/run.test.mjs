import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { after, test } from "node:test";
import { run } from "./fixtures/run.mjs";

const packageName = "@archeonis/unvibe-";
const repo = fileURLToPath(new URL("../../../", import.meta.url));
const entry = "next/spec/kernel/run.uv";
const baseline = JSON.parse(readFileSync(new URL("../../baseline/registry-consumer/installed-packages.json", import.meta.url)));
assert(process.env.UNVIBE_BASELINE_CONSUMER, "Point UNVIBE_BASELINE_CONSUMER at the clean H01 registry consumer");
const consumer = realpathSync(process.env.UNVIBE_BASELINE_CONSUMER);
const lock = readFileSync(join(consumer, "package-lock.json"));
assert.equal(createHash("sha256").update(lock).digest("hex"), baseline.lockSha256, "H01 baseline lock digest");
const entries = JSON.parse(lock).packages;

function installed(name) {
    const packageId = packageName + name;
    const prefix = "node_modules/" + packageId;
    const expected = baseline.installedUnvibe[packageId];
    for (const field of ["version","resolved","integrity"]) {
        assert.equal(entries[prefix]?.[field], expected[field], packageId + " " + field);
    }
    const root = join(consumer, prefix);
    assert.equal(realpathSync(root), root, packageId + " must be installed inside the locked consumer");
    const manifest = JSON.parse(readFileSync(join(root, "package.json")));
    assert.equal(manifest.name, packageId);
    assert.equal(manifest.version, expected.version);
    return root;
}

function inside(path, root) {
    const fromRoot = relative(root, path);
    assert(fromRoot && fromRoot !== ".." && !fromRoot.startsWith(".."+sep) && !isAbsolute(fromRoot), path);
    return path;
}

const cli = inside(realpathSync(join(installed("cli"), "bin", "unvibe.mjs")), consumer);
const languageRoot = installed("language");
installed("kernel");
const languageManifest = JSON.parse(readFileSync(join(languageRoot,"package.json")));
const language = inside(realpathSync(join(languageRoot,languageManifest.exports["."].import)), languageRoot);
const { encodePoint, recordPoint, listPoint, variantPoint, unit } = await import(pathToFileURL(language));
const scratch = mkdtempSync(join(tmpdir(),"unvibe-h02-"));
after(() => rmSync(scratch,{recursive:true,force:true}));
const executionEnv = { PATH: process.env.PATH, LANG: "C.UTF-8", TZ: "UTC" };

function baselineCli(...args) {
    const result = spawnSync(process.execPath,[cli,...args],{cwd:repo,encoding:"utf8",env:executionEnv,timeout:30000});
    assert.ifError(result.error);
    assert.equal(result.signal,null);
    return result;
}

const formation = baselineCli("validate","--root",repo,"--entry",entry,"--semantics");
assert.equal(formation.status,0,formation.stdout+formation.stderr);
console.log("Pinned CLI validated "+entry+" for formation; execution observations follow.");

const tag = (kind,value=unit) => ({kind,value});
const request = Object.freeze({obligation:"example-claim",model:"model-v1",subject:"subject-v1",scope:"scope-v1"});
const wrongScope = Object.freeze({...request,scope:"scope-v2"});
const trusted = tag("Trusted","fixture-provider");
const unavailable = tag("Unavailable");
const noCandidate = tag("None");
const provider = new URL("./fixtures/provider.mjs",import.meta.url);

function points(value) {
    if (value === unit || typeof value !== "object") return value;
    if (Array.isArray(value)) return listPoint(value.map(points));
    if (Object.hasOwn(value,"kind")) return variantPoint(value.kind,points(value.value));
    return recordPoint(Object.fromEntries(Object.entries(value).map(([field,item])=>[field,points(item)])));
}

function judge(index,name,claim,observation,admissible) {
    const query = join(scratch,"case-"+index+".json");
    writeFileSync(query,JSON.stringify({target: "KernelRun."+claim,judgment:"truth",
        args:[JSON.parse(encodePoint(points(observation)))]}));
    const checked = baselineCli("verify","--root",repo,"--entry",entry,"--request",query);
    assert.equal(checked.status,admissible ? 0 : 1,checked.stdout+checked.stderr);
    const report=JSON.parse(checked.stdout);
    assert.equal(report.status,admissible ? "verified" : "refuted");
    assert.deepEqual(JSON.parse(report.declarationId),["KernelRun",claim]);
    console.log(JSON.stringify({fixture:name,claim:"KernelRun."+claim,artifact:"fixtures/run.mjs",
        projection:"route, observed load and recheck calls, candidate, obligation result",
        expected:admissible ? "verified" : "refuted",observed:report.status,exitCode:checked.status,
        outcome:observation.outcome}));
}

const cases = [
    {name:"trusted matching evidence", route:trusted, evidence:request, recheck:true, outcome:tag("Accepted",request), admissible:true},
    {name:"changed scope", route:trusted, evidence:wrongScope, recheck:true, outcome:tag("Rejected",request), admissible:true},
    {name:"failed recheck", route:trusted, evidence:request, recheck:false, outcome:tag("Rejected",request), admissible:true},
    {name:"stale evidence admitted", route:trusted, evidence:wrongScope, recheck:true, defect:"accept-unchecked", outcome:tag("Accepted",request), admissible:false},
    {name:"selected provider returns no candidate", route:trusted, evidence:null, outcome:tag("Open",{identity:request,diagnostic:"no-candidate"}), admissible:true},
    {name:"untrusted provider", route:tag("Untrusted","fixture-provider"), outcome:tag("Open",{identity:request,diagnostic:"untrusted-route"}), admissible:true},
    {name:"missing automation route", route:unavailable, outcome:tag("Open",{identity:request,diagnostic:"no-eligible-route"}), claim:"NoRouteKeepsOpen", admissible:true},
    {name:"missing obligation replaced", route:unavailable, defect:"replace-obligation", outcome:tag("Open",{identity:{...request,obligation:"other-claim"},diagnostic:"no-eligible-route"}), claim:"NoRouteKeepsOpen", admissible:false},
];

for (const [index,example] of cases.entries()) {
    test(example.name,async()=>{
        const loads=[];
        const rechecks=[];
        let candidate=noCandidate;
        const outcome=await run(request,example.route,{
            async load(selected) {
                loads.push(selected);
                const {observe}=await import(provider);
                const evidence=await observe(example.evidence);
                if (evidence!==null) candidate=tag("Returned",evidence);
                return evidence;
            },
            recheck(identity) {
                rechecks.push(identity);
                return example.recheck;
            },
        },example.defect);
        assert.deepEqual(outcome,example.outcome,example.name+" outcome");
        assert.deepEqual(loads,example.route.kind==="Trusted"?["fixture-provider"]:[],example.name+" load trace");
        assert.deepEqual(rechecks,example.recheck!==undefined?[example.evidence]:[],example.name+" recheck input");
        judge(index,example.name,example.claim??"AdmissibleOutcome",{request,route:example.route,loads,candidate,
            rechecked:rechecks.length>0&&example.recheck===true,outcome},example.admissible);
    });
}

// K03-A1–A3. Project the fixed H02 identity onto the typed K01 view at the test boundary.
const k03View = JSON.parse(readFileSync(new URL("./fixtures/k01/linked-view.json",import.meta.url),"utf8")).view;
const k03Origin = {snapshot:k03View.model.snapshot,symbol:k03View.binders[0].id};
const k03Subject = {kind:"artifact",revision:request.subject,projection:"h02-bootstrap"};
const k03Scope = {kind:"derived",domain:k03Origin};
const k03Request = {apiVersion:1,model:k03View.model,route:"h02",inputs:[],obligation:{
    id:request.obligation,family:"EVD-01",origin:k03Origin,clause:"H02",judgment:"truth",operands:[],
    assumptions:[],dependencies:[],subgoals:[],scope:k03Scope,subject:k03Subject,requiredEvidence:"proof",
}};
const k03Selector = {kind:"proof",fragment:"h02-bootstrap"};
const k03Tool = {id:"h02-reference",version:baseline.installedUnvibe[packageName+"language"].version};
const k03Caps = [{apiVersion:1,id:"h02",kind:"proof",families:["EVD-01"],fragment:"h02-bootstrap",scopes:["derived"],evidence:["proof"]}];
const k03Trust = {packages:Object.fromEntries(["alpha","beta","broken","forged","interruptible"].map(name=>[name,{mode:"host",version:"1.0.0"}]))};

async function installK03(name,answer) {
    const directory=join(scratch,"node_modules",name);
    const {mkdir}=await import("node:fs/promises");
    await mkdir(directory,{recursive:true});
    const manifest={apiVersion:1,entry:"backend.mjs",tool:k03Tool,capabilities:k03Caps};
    writeFileSync(join(directory,"package.json"),JSON.stringify({name,version:"1.0.0",unvibe:manifest}));
    writeFileSync(join(directory,"backend.mjs"),`export const manifest=${JSON.stringify(manifest)};
        export async function check(request,context,host){
            await host.resolveModel(request.model);
            ${answer === null ? 'return {kind:"proof"};' : ''}
            return {kind:"proof",evidence:{format:"h02-bootstrap",payload:${JSON.stringify(JSON.stringify(answer))},identity:{
                obligation:request.obligation.id,model:request.model,subject:request.obligation.subject,scope:request.obligation.scope,
                assumptionsDigest:"h02-fixture",translator:{id:"fixture-bridge",version:"1"},
                provider:{id:${JSON.stringify(name)},version:"1.0.0"},tool:manifest.tool,
                replay:{recipe:"h02-fixture",digest:"fixture-only"},
            }}};
        }
    `);
}

function k03Identity(result) {
    assert.equal(result.obligation,request.obligation);
    assert.deepEqual(result.model,k03Request.model);
    assert.deepEqual(result.subject,k03Subject);
    assert.deepEqual(result.scope,k03Scope);
    return request;
}

function checkH02Candidate(original,candidate) {
    assert.deepEqual(original,k03Request);
    const value=JSON.parse(candidate.evidence.payload);
    if (!value || ["obligation","model","subject","scope"].some(field=>value[field]!==request[field])) return false;
    judge("k03-h02-self", "K03 trusted fixture", "AdmissibleOutcome", {
        request,route:trusted,loads:[trusted.value],candidate:tag("Returned",value),rechecked:true,outcome:tag("Accepted",request),
    },true);
    return candidate.evidence.format==="h02-bootstrap";
}

function judgeAttempt(name,result,cause,candidate=noCandidate,rechecked=false) {
    judge("k03-"+name,name,"AttemptReports",{
        request,report:k03Identity(result.report),candidate,rechecked,cause,verdict:result.report.verdict,
        diagnostic:result.report.diagnostic??"",phases:result.phases,
    },true);
}

const loadK03 = () => import("../../packages/kernel/dist/verification-run.js");
const loadCatalog = async names => (await import("../../packages/kernel/dist/plugin-loader.js")).discoverPlugins(scratch,names);
const k03Context = (wallTimeMs,signal=new AbortController().signal) => ({attempt:"h02-bootstrap",limits:{wallTimeMs},signal});

test("K03 checks the fixed H02 obligation independently of the plugin's claim",async()=>{
    const {runVerification,replayVerification}=await loadK03();
    await installK03("alpha",request);
    await installK03("beta",request);
    await installK03("forged",wrongScope);
    const catalog=await loadCatalog(["beta","alpha"]);
    const run=(plugins,time)=>runVerification(plugins,k03Request,k03Selector,k03View,k03Context(time),k03Trust,checkH02Candidate);
    const first=await run(catalog,4000);
    const second=await run([...catalog].reverse(),8000);
    assert.equal(first.report.verdict,"accepted");
    assert.equal(first.report.basis,"proof");
    assert.deepEqual(second.report,first.report);
    judgeAttempt("accepted",first,"candidate",tag("Returned",request),true);
    for (const result of [first,second]) {
        const replay=replayVerification(result,true);
        assert.deepEqual(replay,{backend:{id:"alpha",version:"1.0.0"},tool:k03Tool});
        assert.equal(replayVerification(result,false),undefined);
        assert.equal(JSON.stringify(result.report).includes("h02-reference"),false);
    }
    const forged=await run(await loadCatalog(["forged"]),4000);
    assert.equal(forged.report.verdict,"rejected");
    assert.equal(forged.report.diagnostic,"evidence-rejected");
    judgeAttempt("forged",forged,"candidate",tag("Returned",wrongScope));
});

test("K03 distinguishes cancellation, invalid results and unavailable plugins",async()=>{
    const {runVerification}=await loadK03();
    await installK03("broken",null);
    await installK03("interruptible",request);
    const ready=await loadCatalog(["interruptible"]);
    const abort=new AbortController();
    const run=(catalog,signal,recheck=()=>assert.fail("The evidence checker should not run"))=>
        runVerification(catalog,k03Request,k03Selector,k03View,k03Context(4000,signal),k03Trust,recheck);
    abort.abort();
    const stopped=await run(ready,abort.signal);
    const invalid=await run(await loadCatalog(["broken"]));
    const unavailable=await run([]);
    assert.equal(stopped.report.diagnostic,"cancelled");
    assert.equal(invalid.report.diagnostic,"invalid-result");
    assert.equal(unavailable.report.diagnostic,"unavailable-plugin");
    judgeAttempt("cancelled",stopped,"cancelled");
    judgeAttempt("invalid",invalid,"invalid");
    judgeAttempt("unavailable",unavailable,"unavailable");

    const inFlight=new AbortController();
    const interrupted=await run(ready,inFlight.signal,()=>{
        inFlight.abort();
        return new Promise(()=>{});
    });
    judgeAttempt("recheck-cancelled",interrupted,"cancelled",tag("Returned",request));
});
