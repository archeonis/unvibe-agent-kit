import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, mkdtempSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

const repository = "archeonis/unvibe-agent-kit";
const workflowPath = ".github/workflows/candidate.yml";
const commit = /^[0-9a-f]{40}$/;
const digest = /^[0-9a-f]{64}$/;
const id = /^[1-9][0-9]*$/;

export const sha256 = input => createHash("sha256").update(input).digest("hex");

export function assertArtifactDigest(bytes, artifact) {
    assert.equal("sha256:"+sha256(bytes),artifact.digest,"Downloaded artifact digest");
}

export function assertTrustedRun({run, workflow, artifact, jobs, gate}) {
    assert(["smoke","Q03","D05"].includes(gate), "Unknown evidence gate");
    assert.equal(workflow.path, workflowPath, "Wrong trusted workflow");
    assert.equal(run.workflow_id, workflow.id, "Wrong run workflow");
    assert.equal(run.path, workflowPath, "Wrong run path");
    assert.equal(run.repository?.full_name, repository, "Wrong run repository");
    assert.equal(run.head_repository?.full_name, repository, "Wrong run head repository");
    assert.equal(run.head_branch, "main", "Receipt must come from the trusted branch");
    assert(["push","workflow_dispatch"].includes(run.event), "Untrusted runner event");
    assert.match(run.head_sha, commit, "Run must have a pinned candidate revision");
    assert.equal(run.conclusion, "success", "Unsuccessful run");
    assert.equal(artifact.name, `candidate-${gate}-${run.run_attempt}`, "Wrong receipt artifact");
    assert.equal(artifact.expired, false, "Receipt artifact has expired");
    assert.match(artifact.digest, /^sha256:[0-9a-f]{64}$/, "Missing GitHub archive digest");
    const required = gate==="smoke" ? ["candidate-smoke", "baseline-acceptance"] : ["candidate-"+gate];
    for (const name of required) {
        const matching=jobs.filter(job=>job.name===name);
        assert.equal(matching.length, 1, "Missing or ambiguous job "+name);
        assert.equal(matching[0].conclusion, "success", "Unsuccessful job "+name);
    }
}

export function assertReviewed({record, approval, permission, binding, owners}) {
    assert(["admin","maintain","write"].includes(permission), "Reviewer lacks repository write access");
    assert(record.user?.type==="User" && typeof record.user.login==="string", "Review must identify an authenticated user");
    assert.equal(approval.reviewer,record.user.login, "Substituted reviewer");
    assert(!owners.some(owner=>owner.toLowerCase()===approval.reviewer.toLowerCase()), "Independent review required");
    assert.equal(approval.decision,"accept");
    for (const [field, expected] of Object.entries(binding)) assert.equal(approval[field],expected,"Unreviewed "+field);
}

const dependencyFields = ["obligation","judgment","model","subject","scope","assumptions","dependencies","translator","engine","trustPolicy"];

export function semanticIdentity(dependencies) {
    assert.deepEqual(Object.keys(dependencies).sort(),[...dependencyFields].sort(),"Semantic dependency keys");
    const stable=dependencyFields.map(field=>{
        const value=dependencies[field];
        assert(typeof value==="string" && value.trim(), "Missing semantic dependency "+field);
        return [field,value];
    });
    return sha256(JSON.stringify(stable));
}

// The caller supplies only receipts whose original runner provenance was authenticated.
export function reuseCheckedReceipt(checked, current) {
    if (!checked || checked.checkStatus!=="passed" || current.kind!=="obligation") return undefined;
    if (checked.kind!=="obligation" || checked.criterion!==current.criterion) return undefined;
    const match=semanticIdentity(current.dependencies);
    if (semanticIdentity(checked.dependencies)!==match) return undefined;
    assert.match(checked.candidate,commit);
    assert.match(checked.packageSha256,digest);
    assert.match(current.candidate,commit);
    assert.match(current.packageSha256,digest);
    return {...current,checkStatus:"passed",command:checked.command,subject:checked.subject,scope:checked.scope,outcome:checked.outcome,
        reuse:{semanticIdentity:match,originalCandidate:checked.candidate,originalPackageSha256:checked.packageSha256,
            originalReceiptSha256:sha256(JSON.stringify(checked))}};
}

export function assertReceiptReuse(checked, current) {
    assert(!checked.reuse,"Reuse must identify the original executed receipt");
    const expected=reuseCheckedReceipt(checked,current);
    assert(expected,"Semantic dependencies differ or receipt requires fresh execution");
    const {gate,runId,...basis}=current.reuse;
    assert(["Q03","D05"].includes(gate) && id.test(String(runId)),"Reuse needs an original trusted run");
    assert.deepEqual(basis,expected.reuse,"Recorded reuse basis does not match the original receipt");
    for (const field of ["command","subject","scope","outcome"]) assert.equal(current[field],expected[field],"Changed reused "+field);
}

function api(path, args=[]) {
    return execFileSync("gh",["api","--hostname","github.com","repos/"+repository+"/"+path,...args],{
        maxBuffer:4*1024*1024,stdio:["ignore","pipe","inherit"],
    });
}

const jsonApi = path => JSON.parse(api(path));
const pages = path => JSON.parse(api(path,["--paginate","--slurp"]));

function safePath(path) {
    assert(typeof path==="string" && path.split("/").every(part=>/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(part)),"Invalid archive path");
    return path;
}

function downloadArtifact(artifact, directory) {
    const archive=join(directory,"verified.zip");
    // Stream from GitHub to a file so the archive can be larger than exec's JSON metadata buffer.
    const fd=openSync(archive,"wx",0o600);
    try {
        execFileSync("gh",["api","--hostname","github.com",`repos/${repository}/actions/artifacts/${artifact.id}/zip`],
            {stdio:["ignore",fd,"inherit"]});
    } finally { closeSync(fd); }
    assertArtifactDigest(readFileSync(archive),artifact);
    const entries=execFileSync("unzip",["-Z1",archive],{encoding:"utf8"}).trim().split("\n");
    assert.equal(new Set(entries).size,entries.length,"Duplicate archive paths");
    const files=join(directory,"evidence");
    for (const entry of entries) {
        safePath(entry.endsWith("/") ? entry.slice(0,-1) : entry);
        if (entry.endsWith("/")) continue;
        const path=join(files,entry);
        mkdirSync(dirname(path),{recursive:true});
        // Read each member as bytes so zip modes (including symlinks) cannot affect extraction.
        writeFileSync(path,execFileSync("unzip",["-p",archive,entry],{maxBuffer:128*1024*1024}),{flag:"wx"});
    }
    return files;
}

function trustedArtifact(gate, runId, directory) {
    assert(id.test(String(runId)),"Trusted run ID is required");
    assert(["smoke","Q03","D05"].includes(gate), "Unknown evidence gate");
    const run=jsonApi("actions/runs/"+runId);
    const workflow=jsonApi("actions/workflows/candidate.yml");
    assert.equal(String(run.id),runId);
    const artifacts=pages(`actions/runs/${runId}/artifacts?per_page=100`).flatMap(page=>page.artifacts);
    const named=artifacts.filter(item=>item.name===`candidate-${gate}-${run.run_attempt}`);
    assert.equal(named.length,1,"Missing or ambiguous authenticated runner artifact");
    const artifact=named[0];
    assert(id.test(String(artifact.id)),"Invalid artifact ID");
    const jobs=pages(`actions/runs/${runId}/attempts/${run.run_attempt}/jobs?per_page=100`).flatMap(page=>page.jobs);
    assertTrustedRun({run,workflow,artifact,jobs,gate});
    return {run, files:downloadArtifact(artifact,directory)};
}

function evidenceFile(files, reference) {
    const bytes=readFileSync(join(files,safePath(reference.path)));
    assert.equal(sha256(bytes),reference.sha256,"Evidence digest for "+reference.path);
    return bytes;
}

function readGateBundle(gate,{run,files}) {
    const manifest=JSON.parse(readFileSync(join(files,"evidence.json"),"utf8"));
    assert.equal(manifest.gate,gate);
    assert.equal(manifest.candidate,run.head_sha);
    evidenceFile(files,manifest.packageArchive);
    return manifest;
}

function verifyReusedEvidence(manifest, files, directory) {
    const originals=new Map();
    for (const [taskId,task] of Object.entries(manifest.tasks)) {
        for (const reference of Object.values(task.criteria)) {
            const current=JSON.parse(evidenceFile(files,reference));
            if (!current.reuse) continue;
            const {gate,runId}=current.reuse;
            assert(["Q03","D05"].includes(gate) && id.test(String(runId)),"Reuse needs an original trusted run");
            assert(!["Q02","D05"].includes(taskId),"Final package and integration evidence must be freshly executed");
            const key=gate+"/"+runId;
            if (!originals.has(key)) {
                const original=trustedArtifact(gate,String(runId),mkdtempSync(join(directory,"original-")));
                originals.set(key,{files:original.files,manifest:readGateBundle(gate,original)});
            }
            const original=originals.get(key);
            const oldReference=original.manifest.tasks[taskId]?.criteria?.[current.criterion];
            assert(oldReference,"Original runner did not record this criterion");
            const checked=JSON.parse(evidenceFile(original.files,oldReference));
            assert.equal(checked.candidate,original.manifest.candidate);
            assert.equal(checked.packageSha256,original.manifest.packageArchive.sha256);
            assertReceiptReuse(checked,current);
        }
    }
}

function verifyFromGitHub(gate, runId, commentId) {
    assert(id.test(commentId), "Review comment ID is required");
    const record=jsonApi("issues/comments/"+commentId);
    assert.equal(String(record.id),commentId);
    const approval=JSON.parse(record.body);
    assert(/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(record.user.login),"Invalid reviewer identifier");
    const {permission}=jsonApi("collaborators/"+record.user.login+"/permission");
    const directory=mkdtempSync(join(tmpdir(),"unvibe-trusted-evidence-"));
    try {
        const {run,files}=trustedArtifact(gate,runId,directory);
        if (gate==="smoke") {
            const receiptBytes=readFileSync(join(files,"smoke-receipt.json"));
            const receipt=JSON.parse(receiptBytes);
            assert.equal(receipt.runner,"candidate-smoke");
            const packageSha256=sha256(readFileSync(join(files,"candidate-smoke.tar")));
            assert.equal(receipt.candidate,run.head_sha);
            assert.equal(receipt.packageSha256,packageSha256);
            assert.equal(receipt.candidateLockSha256,sha256(readFileSync(join(files,"candidate-lock.json"))));
            assertReviewed({record,approval,permission,owners:[run.actor.login,run.triggering_actor.login],
                binding:{gate,candidate:run.head_sha,packageSha256,receiptSha256:sha256(receiptBytes)}});
        } else {
            const manifestPath=join(files,"evidence.json");
            const manifest=readGateBundle(gate,{run,files});
            const review=JSON.parse(evidenceFile(files,manifest.review));
            assert.equal(review.reviewer,approval.reviewer);
            assertReviewed({record,approval,permission,owners:[
                run.actor.login, run.triggering_actor.login, ...Object.values(manifest.tasks).map(task=>task.owner),
            ],binding:{gate,candidate:run.head_sha,packageSha256:manifest.packageArchive.sha256,
                inventorySha256:manifest.inventory.sha256,tasksSha256:sha256(JSON.stringify(manifest.tasks)),
                reviewSha256:manifest.review.sha256}});
            verifyReusedEvidence(manifest,files,directory);
            assert.equal(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),run.head_sha,
                "Gate must execute from the verified candidate");
            const env={PATH:process.env.PATH,HOME:process.env.HOME};
            execFileSync(process.execPath,["next/check-plan.mjs","--gate",gate,manifestPath],{stdio:"inherit",env});
        }
        console.log("Authenticated "+gate+" evidence for "+run.head_sha+" from run "+runId);
    } finally {
        rmSync(directory,{recursive:true,force:true});
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    verifyFromGitHub(...process.argv.slice(2));
}
