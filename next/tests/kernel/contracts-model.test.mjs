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
const {encodePoint,recordPoint,setPoint}=await import(pathToFileURL(installed("language","dist/index.js")));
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
