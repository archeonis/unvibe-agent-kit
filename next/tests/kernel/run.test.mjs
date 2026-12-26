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
