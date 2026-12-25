import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test, { type TestContext } from "node:test";
import { decodePoint, encodePoint, readChallengeQuery, replayChallenge, searchChallenge } from "@archeonis/unvibe-kernel";

const fixture = fileURLToPath(new URL("../../../../examples/permit-intent/fixtures/underspecified", import.meta.url));

async function setup(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(), "uv-challenge-traces-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  await cp(fixture,root,{recursive:true});
  const file = join(root,"spec/permit.uv");
  return { root, request:await readChallengeQuery(root,"challenge.json"), file, source:await readFile(file,"utf8") };
}

test("bounded challenge finds and independently replays the two approved permit witness candidates", async t => {
  const { root, request } = await setup(t);
  const found = await searchChallenge(root,request);
  assert.equal(found.status,"pair-found");
  assert.ok(found.status === "pair-found");
  assert.deepEqual(found.observations.map(wire=>decodePoint(wire)).sort(),["allowed","rejected"]);
  const [left,right] = found.witnesses.traces;
  assert.equal(left.start,right.start);
  assert.deepEqual(left.edges[0].event,right.edges[0].event);
  const normalized = { ...request, stimuli:request.stimuli.map(command => ({
    ...command,label:command.label.replace('["unvibe-point-v1",','[ "unvibe-point-v1", '),
  })) };
  assert.deepEqual(await replayChallenge(root,normalized,found.witnesses),{status:"rechecked",observations:found.observations});
  assert.equal((await replayChallenge(root,request,{...found.witnesses,traces:[left,left]})).status,"invalid");
  assert.equal((await replayChallenge(root,request,{...found.witnesses,traces:new Array(2)})).status,"invalid");
  assert.equal((await replayChallenge(root,request,{...found.witnesses,traces:[{...left,edges:new Array(2)},right]})).status,"invalid");
  assert.equal((await replayChallenge(root,request,{...found.witnesses,approval:"forged"})).status,"invalid");
  assert.equal((await replayChallenge(root,request,{...found.witnesses,traces:[{...left,commandCount:2},right]})).status,"invalid");
  const forged = {...right,edges:[...right.edges.slice(0,-1),{...right.edges.at(-1),to:encodePoint(-99n)}]};
  assert.equal((await replayChallenge(root,request,{...found.witnesses,traces:[left,forged]})).status,"invalid");
  const changed = {...request,scope:{...request.scope,workLimit:request.scope.workLimit+1}};
  assert.equal((await replayChallenge(root,changed,found.witnesses)).status,"stale");
});

test("scope completion, work and time exhaustion have distinct model search results", async t => {
  const { root, request } = await setup(t);
  const work = await searchChallenge(root,{ ...request, scope:{ ...request.scope, workLimit:1 } });
  assert.equal(work.status,"open");
  assert.ok(work.status === "open" && work.reason === "budget");
  const time = await searchChallenge(root,request,{timeoutMs:0});
  assert.ok(time.status === "open" && time.reason === "timeout");
  await assert.rejects(searchChallenge(root,request,{timeoutMs:-1}),{code:"invalid"});
  const shallow = await searchChallenge(root,{ ...request, scope:{ ...request.scope, maxSteps:1 } });
  assert.equal(shallow.status,"no-pair");
  assert.equal(shallow.scope.maxSteps,1);
});

test("silent edges count from the raw declared initial state", async t => {
  const { root, request, file, source } = await setup(t);
  await writeFile(file, source.replace("nodes:set[0,1,2,3,4],initial:set[0]","nodes:set[0,1,2,3,4,5],initial:set[5]")
    .replace("edges:set[","edges:set[record source:5,target:0,observation:Variant(\"Tau\",unit) end record,"));
  const atBound=await searchChallenge(root,request);
  assert.equal(atBound.status,"no-pair");
  const withSilent=await searchChallenge(root,{ ...request, scope:{ ...request.scope, maxSteps:3 } });
  assert.ok(withSilent.status === "pair-found");
  for (const trace of withSilent.witnesses.traces) {
    assert.equal(decodePoint(trace.start),5n);
    assert.equal(trace.edges.length,3);
    assert.equal(trace.edges[0].event.kind,"silent");
  }
  const [left,right] = withSilent.witnesses.traces;
  const forged = {...left,edges:[{...left.edges[0],event:{kind:"silent",output:encodePoint("forged")}},...left.edges.slice(1)]};
  assert.equal((await replayChallenge(root,{ ...request, scope:{ ...request.scope, maxSteps:3 } },{
    ...withSilent.witnesses,traces:[forged,right],
  })).status,"invalid");
});

test("a different visible result or passive event before the discriminator separates the histories", async t => {
  const { root, request, file, source } = await setup(t);
  const original=await searchChallenge(root,request);
  assert.ok(original.status==="pair-found");
  await writeFile(file,source.replace('source:0,target:3,observation:Variant("Visible",record label:"DenyReview",input:unit,output:"recorded"',
    'source:0,target:3,observation:Variant("Visible",record label:"DenyReview",input:unit,output:"other"'));
  const visible=await searchChallenge(root,request);
  assert.equal(visible.status,"no-pair");
  assert.equal(visible.completed,2);
  await writeFile(file,source.replace("nodes:set[0,1,2,3,4]","nodes:set[0,1,2,3,4,5]")
    .replace('labels:set["DenyReview","Use"]','labels:set["DenyReview","Use","Notice"]')
    .replace("source:3,target:4","source:5,target:4")
    .replace("edges:set[","edges:set[record source:3,target:5,observation:Variant(\"Visible\",record label:\"Notice\",input:unit,output:\"notice\" end record) end record,"));
  const longer={ ...request, scope:{ ...request.scope, maxSteps:3 } };
  const passive=await searchChallenge(root,longer);
  assert.equal(passive.status,"no-pair");
  assert.equal(passive.completed,2);
  const paths=original.witnesses.traces.map(trace=>{
    if (trace.edges[0].to!==encodePoint(3n)) return trace;
    const notice={from:encodePoint(3n),to:encodePoint(5n),event:{kind:"passive",label:encodePoint("Notice"),
      input:request.stimuli[0].input,output:encodePoint("notice")}};
    return {...trace,edges:[trace.edges[0],notice,{...trace.edges[1],from:encodePoint(5n)}]};
  });
  assert.deepEqual(await replayChallenge(root,longer,{version:1,modelDigest:passive.modelDigest,
    queryDigest:passive.queryDigest,traces:paths}), {status:"invalid",reason:"Saved traces do not distinguish the scenario"});
});
