import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { encodePoint, parseChallengeQuery, readChallengeQuery, resolveChallengeQuery } from "@archeonis/unvibe-kernel";

const fixture = fileURLToPath(new URL("../../../../examples/permit-intent/fixtures/underspecified", import.meta.url));

test("challenge identifies a visible linked decision and typed command result", async () => {
  const request = await readChallengeQuery(fixture, "challenge.json");
  const resolved = await resolveChallengeQuery(fixture, request);
  assert.equal(resolved.decision.id, "permit.revoked-on-denial");
  assert.equal(resolved.decision.state, "open");
  assert.equal(resolved.declarationId, '["PermitBeforeDecision","Model"]');
  assert.equal(resolved.stimuli[request.discriminator].label, encodePoint("Use"));
  assert.equal(request.scope.maxSteps, 2);
});

test("challenge distinguishes query and model diagnostics and requires an explicit canonical graph link", async t => {
  const root = await mkdtemp(join(tmpdir(), "uv-challenge-query-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  await cp(fixture, root, {recursive:true});
  const request = await readChallengeQuery(root,"challenge.json");
  assert.throws(()=>parseChallengeQuery(JSON.stringify({ ...request, discriminator: 9 })),{code:"missing-observable"});
  assert.throws(()=>parseChallengeQuery(JSON.stringify({ ...request, scope:{ ...request.scope, workLimit:0 } })),{code:"invalid"});
  await assert.rejects(resolveChallengeQuery(root,{ ...request, scope:{ ...request.scope, fairness:"strong" } }),{code:"unsupported"});
  await assert.rejects(resolveChallengeQuery(root,{ ...request, stimuli:[{...request.stimuli[0],label:encodePoint("Unknown")},request.stimuli[1]] }),{code:"missing-observable"});
  const file=join(root,"spec/permit.uv");
  const source=await readFile(file,"utf8");
  await writeFile(file, source.replace(/end module\s*$/u,
    "type Other:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(String)) = Model end type\nend module"));
  await assert.rejects(resolveChallengeQuery(root,{ ...request, graph:{ ...request.graph, declaration:["PermitBeforeDecision","Other"] } }),{code:"unlinked"});
});

test("projection work limits are open, distinct from unsupported and missing models", async t => {
  const root = await mkdtemp(join(tmpdir(), "uv-challenge-projection-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  await cp(fixture, root, {recursive:true});
  const request = await readChallengeQuery(root,"challenge.json");
  const file=join(root,"spec/permit.uv");
  await writeFile(file,"module PermitBeforeDecision type Model:point Int = 0 end type end module");
  await assert.rejects(resolveChallengeQuery(root,request),{code:"unsupported"});
  const nodes=Array.from({length:2001},(_,index)=>index).join(",");
  await writeFile(file,`import Behavior.*
module PermitBeforeDecision requires Behavior.* end requires
  type Model:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Unit)) =
    record nodes:set[${nodes}],initial:set[0],terminal:set[0],labels:set[],inputLabels:set[],edges:set[] end record
  end type
end module`);
  await assert.rejects(resolveChallengeQuery(root,request),{code:"open",message:/budget/u});
  await assert.rejects(resolveChallengeQuery(root,request,"missing.json"),{code:"unlinked"});
});
