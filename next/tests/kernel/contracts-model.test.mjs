import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { after, test } from "node:test";

const root=fileURLToPath(new URL("../../../",import.meta.url));
assert(process.env.UNVIBE_BASELINE_CONSUMER,"Use a clean H01 consumer for the model checks");
const consumer=realpathSync(process.env.UNVIBE_BASELINE_CONSUMER);
const receipt=JSON.parse(readFileSync(join(root,"next/baseline/registry-consumer/installed-packages.json")));
assert.equal(createHash("sha256").update(readFileSync(join(consumer,"package-lock.json"))).digest("hex"),receipt.lockSha256);
function installed(name,entry) {
    const directory=join(consumer,"node_modules/@archeonis/unvibe-"+name);
    const manifest=JSON.parse(readFileSync(join(directory,"package.json")));
    assert.equal(manifest.version,receipt.installedUnvibe[manifest.name]?.version);
    const target=join(directory,entry);
    assert.equal(realpathSync(target),target);
    return target;
}
const cli=installed("cli","bin/unvibe.mjs");
const {encodePoint,listPoint,recordPoint,setPoint,unit,variantPoint}=await import(pathToFileURL(installed("language","dist/index.js")));
const fixture=JSON.parse(readFileSync(new URL("./fixtures/k01/linked-view.json",import.meta.url))).view;
const folder=mkdtempSync(join(tmpdir(),"unvibe-k01-model-"));
after(()=>rmSync(folder,{recursive:true,force:true}));

function check(entry,target,expected,...args) {
    const query=join(folder,"request.json");
    writeFileSync(query,JSON.stringify({target,judgment:"truth",args:args.map(value=>JSON.parse(encodePoint(value)))}));
    const result=spawnSync(process.execPath,[cli,"verify","--root",root,"--entry",entry,"--request",query],{
        cwd:root,env:{PATH:process.env.PATH},encoding:"utf8",timeout:30000,
    });
    assert.ifError(result.error);
    assert.equal(result.status,expected?0:1,result.stdout+result.stderr);
    assert.equal(JSON.parse(result.stdout).status,expected?"verified":"refuted");
}

test("the pinned evaluator distinguishes boundary and lookup outcomes",()=>{
    const entry="next/spec/kernel/contracts.uv";
    for (const [version,tag,shape,expected] of [
        [1n,true,true,"valid"], [2n,true,true,"incompatible-version"], [1n,false,true,"invalid-tag"], [1n,true,false,"invalid-payload"],
    ]) check(entry,"KernelContracts.BoundaryReports",true,version,tag,shape,expected);
    check(entry,"KernelContracts.BoundaryReports",false,2n,true,true,"valid");
    const model=recordPoint({snapshot:fixture.model.snapshot,entries:setPoint(fixture.model.entrypoints),
        languageVersion:fixture.model.languageVersion,semanticsVersion:fixture.model.semanticsVersion});
    const view=recordPoint({model,declarations:setPoint(fixture.declarations.map(d=>d.id)),
        binders:setPoint(fixture.binders.map(b=>b.id))});
    const reference=fixture.lexicalReferences[0].target;
    check(entry,"KernelContracts.LookupReports",true,view,recordPoint(reference),"resolved");
    check(entry,"KernelContracts.LookupReports",true,view,recordPoint({...reference,snapshot:"different-model"}),"stale-snapshot");
    check(entry,"KernelContracts.LookupReports",true,view,recordPoint({...reference,symbol:"missing-symbol"}),"unknown-symbol");
});

test("architecture predicates reject an engine import and a nonfunctional declaration",()=>{
    const entry="next/spec/architecture.uv";
    const shared=setPoint(["@archeonis/unvibe-plugin-api"]);
    const excluded=setPoint(["z3-solver","@archeonis/unvibe-plugin-z3"]);
    check(entry,"UnvibeArchitecture.KernelDependenciesAllowed",true,shared,shared,excluded);
    check(entry,"UnvibeArchitecture.KernelDependenciesAllowed",false,setPoint(["z3-solver"]),shared,excluded);
    check(entry,"UnvibeArchitecture.FunctionalTypeScript",true,0n,0n);
    check(entry,"UnvibeArchitecture.FunctionalTypeScript",false,1n,0n);
});

test("plugin discovery, selection and authority have separate observable conditions",()=>{
    const entry="next/spec/kernel/plugins.uv";
    const verify=(declaration,expected,...args)=>check(entry,`KernelPlugins.${declaration}`,expected,
        ...args.map(value=>Array.isArray(value)?listPoint(value):value));
    verify("ListsWithoutLoading",true,[],[]);
    verify("ListsWithoutLoading",false,["provider-a"],[]);
    verify("RunsOnlySelected",true,"provider-a",["provider-a"],["provider-a"]);
    verify("RunsOnlySelected",false,"provider-a",["provider-a","provider-b"],["provider-a"]);
    verify("RunsOnlySelected",false,"provider-a",["provider-a"],["provider-b"]);
    for (const [eligible,version,allowed,installed,agrees,noLoad,noRun,result] of [
        [false,1n,true,true,true,true,true,"no-eligible-route"],
        [true,2n,true,true,true,true,true,"incompatible-version"],
        [true,1n,false,true,true,true,true,"untrusted-route"],
        [true,1n,true,false,true,true,true,"missing-backend"],
        [true,1n,true,true,false,false,true,"manifest-export-mismatch"],
        [true,1n,true,true,true,false,false,"candidate"],
    ]) verify("OutcomeReports",true,eligible,version,allowed,installed,agrees,noLoad,noRun,true,result);
    verify("OutcomeReports",false,false,1n,true,true,true,true,true,false,"no-eligible-route");
    verify("OutcomeReports",false,true,1n,false,true,true,false,true,true,"untrusted-route");
    verify("AuthorityMatches",true,false,false,true,"host");
    verify("AuthorityMatches",true,true,true,false,"isolated");
    verify("AuthorityMatches",false,true,false,false,"isolated");
    verify("AuthorityMatches",false,true,true,true,"isolated");
    verify("EvidenceAdmission",true,true,true,true);
    verify("EvidenceAdmission",true,true,false,false);
    verify("EvidenceAdmission",false,true,false,true);
    verify("EvidenceAdmission",false,false,true,true);
    verify("ReplayVisibility",true,true,true,true);
    verify("ReplayVisibility",true,false,false,false);
    verify("ReplayVisibility",false,false,true,false);
});


test("kernel attempt reports separate cancellation, unavailability and invalid evidence",()=>{
    const entry="next/spec/kernel/run.uv";
    const request=recordPoint({obligation:"example-claim",model:"model-v1",subject:"subject-v1",scope:"scope-v1"});
    const changedScope=recordPoint({...request.fields,scope:"scope-v2"});
    const absent=variantPoint("None",unit);
    const returned=variantPoint("Returned",request);
    const noRun=listPoint(["planned","finished"]);
    const ran=listPoint(["planned","running","finished"]);
    const recheck=listPoint(["planned","running","rechecking","finished"]);
    const verify=(expected,cause,verdict,diagnostic,candidate,rechecked,phases,report=request)=>
        check(entry,"KernelRun.AttemptReports",expected,recordPoint({request,report,candidate,rechecked,cause,verdict,diagnostic,phases}));
    verify(true,"cancelled","open","cancelled",absent,false,ran);
    verify(true,"unavailable","open","unavailable-plugin",absent,false,noRun);
    verify(true,"invalid","rejected","invalid-result",absent,false,ran);
    verify(true,"no-candidate","open","no-candidate",absent,false,ran);
    verify(true,"candidate","accepted","",returned,true,recheck);
    verify(true,"candidate","rejected","evidence-rejected",returned,false,recheck);
    verify(false,"candidate","accepted","",returned,false,recheck);
    verify(false,"candidate","accepted","",variantPoint("Returned",changedScope),true,recheck);
    verify(false,"candidate","accepted","",returned,true,recheck,changedScope);
    verify(false,"candidate","accepted","",returned,true,ran);
    verify(false,"cancelled","open","unavailable-plugin",absent,false,ran);
    verify(false,"invalid","open","no-candidate",absent,false,ran);
    const route=variantPoint("Trusted","fixture-provider");
    check(entry,"KernelRun.RepeatableRoute",true,route,route);
    check(entry,"KernelRun.RepeatableRoute",false,route,variantPoint("Trusted","other-provider"));
});
