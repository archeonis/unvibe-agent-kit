import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { inspectIntentEvidence, parseIntentDecisions, verify } from "@archeonis/unvibe-kernel";

const approval = { by: "permit owner", evidence: "session/approval" };
const decision = (id: string, entry?: string, module?: string, name?: string) => ({
  id, source: "workshop/permitting", state: "confirmed", approval,
  links: entry ? [{ entry, declaration: [module, name] }] : [],
});

test("intent report joins refinements, keeps retired decisions and reuses actual freshness checks", async t => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-intent-evidence-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "spec"));
  const put = (path: string, source: string) => writeFile(join(root, path), source);
  await put("spec/policy.uv", "module Policy provides Revoked end provides type Revoked = Unit end type end module");
  await put("spec/permit.uv", `import "./policy.uv"
module Permit requires Policy.Revoked end requires
  type DeniedReview = Policy.Revoked end type
  type AuditReason = String end type
  refinement Check abstract truth Permit.DeniedReview end abstract end refinement
end module`);
  await put("spec/independent.uv", `module Other
  type Safe = Unit end type
  refinement Check abstract truth Other.Safe end abstract end refinement
end module`);
  const model = "spec/permit.uv";
  const retirement = { reason: "Replaced with a narrower rule", approval: { by: "permit owner", evidence: "session/retirement" } };
  await put("intent.json", JSON.stringify({ version: 1, decisions: [
    decision("unlinked"), decision("no-check", model, "Permit", "AuditReason"),
    decision("dangling", model, "Permit", "Renamed"), decision("aka", model, "Permit", "Check"),
    decision("permit", model, "Permit", "DeniedReview"), decision("other", "spec/independent.uv", "Other", "Safe"),
    { ...decision("retired", model, "Permit", "PriorRule"), retirement },
  ] }));
  const report = async () => Object.fromEntries((await inspectIntentEvidence({ projectRoot: root })).decisions.map(row => [row.id, row]));
  const before = await report();
  assert.deepEqual(before.unlinked.issues.map(row => row.code), ["unlinked"]);
  assert.deepEqual(before["no-check"].issues.map(row => row.code), ["no-obligation"]);
  assert.deepEqual(before.dangling.issues.map(row => row.code), ["dangling"]);
  assert.deepEqual(before.permit.issues.map(row => row.code), ["open-obligation"]);
  assert.deepEqual(before.retired.retirement, retirement);
  assert.deepEqual(before.retired.issues, []);
  assert.equal(before.aka.links[0].obligations[0].key, "Permit.Check");
  assert.equal(before.permit.links[0].obligations[0].checks[0].freshness, "not-run");

  assert.equal((await verify({ projectRoot: root })).status, "accepted");
  const checked = await report();
  assert.deepEqual(checked.permit.issues, []);
  assert.equal(checked.permit.links[0].obligations[0].checks[0].result?.basis, "selected-specification");

  await put("spec/policy.uv", "module Policy provides Revoked end provides type Revoked = Never end type end module");
  const after = await report();
  assert.deepEqual(after.permit.issues.map(row => row.code), ["stale-evidence", "open-obligation"]);
  assert.equal(after.permit.links[0].obligations[0].checks[0].freshness, "stale");
  assert.equal(after.permit.links[0].obligations[0].checks[0].result?.verdict, "passed");
  assert.deepEqual(after.other, checked.other);

  await verify({ projectRoot: root, changed: true });
  assert.deepEqual((await report()).permit.issues.map(row => row.code), ["refuted-obligation"]);
});

test("intent decision retirement requires a reason and approval without replacing the original approval", async () => {
  const row = decision("history");
  const text = (retirement: unknown) => JSON.stringify({ version: 1, decisions: [{ ...row, retirement }] });
  assert.throws(() => parseIntentDecisions(text({ reason: "No longer in force" })), /approval for retirement of history/u);
  const register = parseIntentDecisions(text({ reason: "No longer in force", approval: { by: "owner", evidence: "session/later" } }));
  assert.deepEqual(register.decisions[0].approval, approval);
  assert.equal(register.decisions[0].retirement?.approval.evidence, "session/later");
});

test("intent joins scoped invariants, observation fixtures and concrete operation contracts under their stated roles", async t => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-intent-refinements-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "spec"));
  await writeFile(join(root, "subject.mjs"), "export default n => n;");
  const entry = "spec/subject.uv";
  await writeFile(join(root, entry), `import Behavior.*
module Sample requires Behavior.* end requires
  type Graph:point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Unit)) =
    record nodes:set[0],initial:set[0],terminal:set[0],labels:set[],inputLabels:set[],edges:set[] end record
  end type
  type Invariant(n:Int) = n=0 end type
  type Unchecked(n:Int) = n>=0 end type
  type Depth:point product kind:String,maxSteps:Int end product = record kind:"depth",maxSteps:1 end record end type
  refinement Safety abstract safety Sample.Graph end abstract scope Sample.Depth invariant Sample.Invariant end refinement
  type Identity(n:Int):point Int = n end type
  type Carrier:point Set(Int) = set[0,1] end type
  type Calls:point product kind:String,runs:Int end product = record kind:"inputs",runs:2 end record end type
  refinement Operation abstract operation Sample.Identity end abstract concrete "../subject.mjs" carrier Sample.Carrier scope Sample.Calls end refinement
  type Observation = Int end type
  type Predicate(n:Int) = n>=0 end type
  type Finite:point product kind:String end product = record kind:"finite" end record end type
  refinement Liveness abstract leadsTo Sample.Graph Sample.Predicate Sample.Invariant end abstract scope Sample.Finite end refinement
  type Findings:point List(product file:String,line:Int,column:Int,message:String end product) = [] end type
  type Sources:point product kind:String,sources:String,expect:product declaration:String end product end product =
    record kind:"each",sources:"subject.mjs",expect:record declaration:"Sample.Findings" end record end record
  end type
  refinement Static abstract predicate Sample.Predicate end abstract observation Sample.Observation scope Sample.Sources end refinement
end module`);
  await writeFile(join(root, "intent.json"), JSON.stringify({ version: 1, decisions:
    ["Graph","Invariant","Unchecked","Identity","Predicate"].map(name => decision(name,entry,"Sample",name)),
  }));
  const rows = Object.fromEntries((await inspectIntentEvidence({ projectRoot: root })).decisions.map(row => [row.id, row]));
  assert.deepEqual(rows.Graph.issues.map(({code})=>code), ["subject-only"]);
  assert.deepEqual(rows.Graph.links[0].obligations[0].roles, ["subject"]);
  assert.equal(rows.Invariant.links[0].obligations[0].key,"Sample.Safety");
  assert.deepEqual(rows.Invariant.links[0].obligations[0].roles, ["rule"]);
  assert.match(rows.Invariant.links[0].obligations[0].checks[0].scope!, /"maxSteps":1/u);
  assert.equal(rows.Invariant.links[0].obligations[0].checks[0].result, undefined);
  assert.deepEqual(rows.Unchecked.issues.map(({code})=>code), ["no-obligation"]);
  const operation = rows.Identity.links[0].obligations[0];
  assert.equal(operation.key, "Sample.Operation");
  assert.equal(operation.subject?.kind, "executable");
  assert.ok(operation.checks.some(check => check.key === "pbt" && check.plannedBasis === "empirical"));
  const observed = rows.Predicate.links[0].obligations.find(({key})=>key === "Sample.Static");
  assert.equal(observed?.subject?.kind, "source");
  assert.equal(observed?.expectedFindings, "Sample.Findings");
  assert.deepEqual(rows.Predicate.links[0].obligations.find(({key})=>key === "Sample.Liveness")?.roles, ["condition"]);
  assert.ok(rows.Predicate.issues.some(({code})=>code === "fixture-only"));
});

test("TypeScript binding evidence cannot cross two different sources with the same qualified declaration", async t => {
  const { refinement, specification, source } = await import("@archeonis/unvibe-kernel");
  const { examples } = await import("@archeonis/unvibe-kernel/examples");
  const root = await mkdtemp(join(tmpdir(), "unvibe-intent-same-name-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "refinements"));
  for (const name of ["a.uv","b.uv"]) await writeFile(join(root,name), "module Same type Rule:point Int = 0 end type end module");
  await writeFile(join(root,"refinements/a.refinement.ts"), "export default {};");
  await writeFile(join(root,"run.mjs"), "export default () => 0n;");
  await writeFile(join(root,"intent.json"), JSON.stringify({ version: 1, decisions: [
    decision("a", "a.uv", "Same", "Rule"), decision("b", "b.uv", "Same", "Rule"),
  ] }));
  const result = await inspectIntentEvidence({ projectRoot:root, bindingFiles:["refinements/a.refinement.ts"],
    loadBindings:async()=>({ a:refinement(specification("../a.uv").claim("Same.Rule"),
      source("../run.mjs",{kind:"executable",export:"default"}),{verifiers:{examples:examples([[]])}}) }) });
  assert.equal(result.decisions[0].links[0].obligations[0].key,"a");
  assert.deepEqual(result.decisions[1].issues.map(({code})=>code),["no-obligation"]);
});
