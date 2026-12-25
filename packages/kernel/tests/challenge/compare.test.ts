import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { compareChallengeModel, decodePoint, encodePoint, loadModel, readChallengeQuery, replayChallenge,
  resolveModelDescriptor, searchChallenge } from "@archeonis/unvibe-kernel";
import { decodable } from "../../dist/challenge/compare.js";

const corrected = fileURLToPath(new URL("../../../../examples/permit-intent",import.meta.url));
const original = join(corrected,"fixtures/underspecified");
const target = {projectRoot:corrected,graph:{entry:"spec/permit.uv",declaration:["Permit","Model"]} as const};

test("changed-model comparison rejects the old allowance and rechecks the approved portable path",async()=>{
  const request = await readChallengeQuery(original,"challenge.json");
  const pair = await searchChallenge(original,request);
  assert.ok(pair.status==="pair-found");
  const compared = await compareChallengeModel(original,request,pair.witnesses,target);
  assert.ok(compared.status==="compared");
  assert.notEqual(compared.modelDigest,compared.previousModel);
  const statuses=Object.fromEntries(compared.observations.map(row=>[decodePoint(row.observation),row.status]));
  assert.deepEqual(statuses,{allowed:"rejected",rejected:"admitted"});
  assert.equal(compared.observations.find(row=>row.status==="admitted")?.trace?.edges.length,2);
  const timeout=await compareChallengeModel(original,request,pair.witnesses,target,{timeoutMs:0});
  assert.ok(timeout.status==="comparison-open");
  assert.ok(timeout.observations.every(row=>row.status==="open" && row.reason==="timeout"));
});

test("pinned replay is stale after a source change, separate from a completed no-pair search",async t=>{
  const root=await mkdtemp(join(tmpdir(),"uv-challenge-revision-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await cp(original,root,{recursive:true});
  const request=await readChallengeQuery(root,"challenge.json");
  const pair=await searchChallenge(root,request);
  assert.ok(pair.status==="pair-found");
  const file=join(root,"spec/permit.uv");
  const revised=(await readFile(join(corrected,"spec/permit.uv"),"utf8"))
    .replace("module Permit requires","module PermitBeforeDecision requires")
    .replaceAll("Permit.","PermitBeforeDecision.")
    .replace(/    refinement Conforms[\s\S]*?end refinement\n/u,"");
  await writeFile(file,revised);
  assert.equal((await replayChallenge(root,request,pair.witnesses)).status,"stale");
  const newResult=await searchChallenge(root,request);
  assert.equal(newResult.status,"no-pair");
  assert.equal(newResult.scope.maxSteps,2);
  assert.equal(newResult.completed,1);

  const noUse=revised.replaceAll('set["DenyReview","Use"]','set["DenyReview"]')
    .replace(/,\n\s*record source:1,target:2,observation:Variant\("Visible",record label:"Use",input:unit,output:"rejected" end record\) end record/u, "");
  assert.notEqual(noUse,revised);
  await writeFile(file,noUse);
  await assert.rejects(searchChallenge(root,request),{code:"missing-observable"});
  assert.equal((await replayChallenge(root,request,pair.witnesses)).status,"stale");
});

test("comparison validates the historical pair before resolving the target, and checks outputs even when states match",async t=>{
  const root=await mkdtemp(join(tmpdir(),"uv-challenge-comparison-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const request = await readChallengeQuery(original,"challenge.json");
  const pair = await searchChallenge(original,request);
  assert.ok(pair.status==="pair-found");
  const graph={entry:"target.uv",declaration:["PermitBeforeDecision","Model"]} as const;
  const destination={projectRoot:root,graph};
  assert.equal((await compareChallengeModel(original,request,{},destination)).status,"invalid");
  assert.equal((await compareChallengeModel(original,request,{...pair.witnesses,modelDigest:"old"},destination)).status,"stale");
  const start=await readFile(join(original,"spec/permit.uv"),"utf8");
  await writeFile(join(root,"target.uv"),start.replace('output:"allowed"','output:"deferred"'));
  const compared=await compareChallengeModel(original,request,pair.witnesses,destination);
  assert.ok(compared.status==="compared");
  assert.deepEqual(Object.fromEntries(compared.observations.map(row=>[decodePoint(row.observation),row.status])),
    {allowed:"rejected",rejected:"admitted"});
  await writeFile(join(root,"target.uv"),"module PermitBeforeDecision type Model:point Int = 0 end type end module");
  await assert.rejects(compareChallengeModel(original,request,pair.witnesses,destination),{code:"unsupported"});
});

test("comparison decoding distinguishes an unavailable model-bound descriptor from legal scalar points",async()=>{
  const baseline=await loadModel({projectRoot:original,specification:"spec/permit.uv"});
  const candidate=await loadModel({projectRoot:corrected,specification:"spec/permit.uv"});
  assert.ok(baseline.status==="loaded" && candidate.status==="loaded");
  const descriptor=resolveModelDescriptor(baseline.model,{model:baseline.model.digest,
    symbol:{module:"PermitBeforeDecision",name:"Model"},arguments:[]}).quote();
  assert.ok(descriptor.kind==="point");
  const trace={start:encodePoint(descriptor.value),edges:[]};
  assert.equal(decodable(baseline.model,trace),true);
  assert.equal(decodable(candidate.model,trace),false);
  assert.equal(decodable(candidate.model,{start:encodePoint(0n),edges:[]}),true);
});
