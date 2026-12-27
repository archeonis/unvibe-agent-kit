import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { candidateScope, checkInventory } from "../../../.github/scripts/candidate-inventory.mjs";

test("candidate scope is independent of root and distinguishes candidate prose", () => {
    assert.equal(candidateScope(["packages/cli/bin/unvibe.mjs"]), "legacy");
    assert.equal(candidateScope(["next/work-packages/00-harness/h03.md"]), "candidate-prose");
    assert.equal(candidateScope(["next/tests/kernel/run.test.mjs", "README.md"]), "candidate");
    assert.equal(candidateScope([".github/candidate-inventory.json"]), "candidate");
});

test("inventory rejects unlisted runners and package manifests", t => {
    const directory=mkdtempSync(join(tmpdir(),"candidate-inventory-"));
    t.after(()=>rmSync(directory,{recursive:true,force:true}));
    execFileSync("git",["init","--quiet",directory]);
    mkdirSync(join(directory,".github"));
    mkdirSync(join(directory,"next"));
    writeFileSync(join(directory,".github/candidate-inventory.json"),JSON.stringify({runners:["next/run.mjs"],manifests:["next/package.json"]}));
    writeFileSync(join(directory,"next/run.mjs"),"");
    writeFileSync(join(directory,"next/package.json"),"{}");
    checkInventory(directory);
    for (const suffix of ["mjs","lean"]) {
        const unknown=join(directory,"next/unregistered."+suffix);
        writeFileSync(unknown,"");
        assert.throws(()=>checkInventory(directory),/Unlisted or missing candidate runners/);
        rmSync(unknown);
    }
    writeFileSync(join(directory,"next/evidence-manifest.json"),"{}");
    assert.throws(()=>checkInventory(directory),/Unlisted or missing candidate manifests/);
});

test("authentic provenance rejects rehashed archives and independently substituted reviews", async () => {
    const {assertArtifactDigest,assertReviewed,assertTrustedRun,sha256}=await import("../../../.github/scripts/candidate-provenance.mjs");
    const repository={full_name:"archeonis/unvibe-agent-kit"};
    const candidate="a".repeat(40);
    const original=Buffer.from("trusted runner archive");
    const workflow={id:12,path:".github/workflows/candidate.yml"};
    const run={workflow_id:12,path:workflow.path,repository,head_repository:repository,head_branch:"main",
        event:"push",head_sha:candidate,conclusion:"success",run_attempt:1};
    const artifact={name:"candidate-smoke-1",expired:false,digest:"sha256:"+sha256(original)};
    const jobs=["candidate-smoke","baseline-acceptance"].map(name=>({name,conclusion:"success"}));
    assertTrustedRun({run,workflow,artifact,jobs,gate:"smoke"});
    assert.throws(()=>assertTrustedRun({run:{...run,event:"pull_request"},workflow,artifact,jobs,gate:"smoke"}),/Untrusted runner event/);
    assert.throws(()=>assertTrustedRun({run,workflow,artifact,jobs:jobs.slice(0,1),gate:"smoke"}),/Missing or ambiguous job/);
    assertArtifactDigest(original,artifact);
    const handBuilt=Buffer.from("locally consistent replacement");
    assertArtifactDigest(handBuilt,{digest:"sha256:"+sha256(handBuilt)});
    assert.throws(()=>assertArtifactDigest(handBuilt,artifact),/Downloaded artifact digest/);

    const binding={gate:"smoke",candidate,packageSha256:sha256(original),receiptSha256:sha256("receipt")};
    const record={user:{type:"User",login:"reviewer"}};
    const approval={...binding,reviewer:"reviewer",decision:"accept"};
    assertReviewed({record,approval,binding,permission:"write",owners:["author"]});
    assert.throws(()=>assertReviewed({record,approval:{...approval,reviewer:"other-reviewer"},binding,permission:"write",owners:["author"]}),/Substituted reviewer/);
    assert.throws(()=>assertReviewed({record,approval:{...approval,receiptSha256:sha256("replacement receipt")},binding,permission:"write",owners:["author"]}),/Unreviewed receiptSha256/);
    assert.throws(()=>assertReviewed({record,approval,binding,permission:"write",owners:["reviewer"]}),/Independent review required/);
});

test("checked obligations reuse evidence only for identical semantic dependencies", async () => {
    const {assertReceiptReuse,reuseCheckedReceipt}=await import("../../../.github/scripts/candidate-provenance.mjs");
    const dependencies={obligation:"O1",judgment:"safety",model:"model-v1",subject:"subject-v1",scope:"scope-v1",
        assumptions:"assumptions-v1",dependencies:"dependency-v1",translator:"translator-v1",engine:"engine-v1",trustPolicy:"trust-v1"};
    const previous={kind:"obligation",criterion:"example",candidate:"a".repeat(40),packageSha256:"b".repeat(64),
        dependencies,checkStatus:"passed",command:"check O1",subject:"fixture",scope:"finite",outcome:"verified"};
    const current={kind:"obligation",criterion:"example",candidate:"c".repeat(40),packageSha256:"d".repeat(64),dependencies};
    const reused=reuseCheckedReceipt(previous,current);
    assert.equal(reused.candidate,current.candidate);
    assert.equal(reused.reuse.originalCandidate,previous.candidate);
    assert.equal(reused.reuse.originalPackageSha256,previous.packageSha256);
    assert.match(reused.reuse.semanticIdentity,/^[a-f0-9]{64}$/);
    const recorded={...reused,reuse:{...reused.reuse,gate:"Q03",runId:"42"}};
    assertReceiptReuse(previous,recorded);
    assert.throws(()=>assertReceiptReuse(previous,{...recorded,outcome:"different outcome"}),/Changed reused outcome/);
    assert.throws(()=>assertReceiptReuse(previous,{...recorded,reuse:{...recorded.reuse,originalCandidate:"f".repeat(40)}}),/Recorded reuse basis/);
    for (const field of ["assumptions","trustPolicy","scope"]) {
        assert.equal(reuseCheckedReceipt(previous,{...current,dependencies:{...dependencies,[field]:"changed"}}),undefined,field);
    }
    for (const kind of ["final-package","final-integration"]) {
        assert.equal(reuseCheckedReceipt(previous,{...current,kind}),undefined);
    }
});
