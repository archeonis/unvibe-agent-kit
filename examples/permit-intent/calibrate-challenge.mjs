import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compareChallengeModel, decodePoint, readChallengeQuery, searchChallenge } from "@archeonis/unvibe-kernel";

const corrected = fileURLToPath(new URL(".",import.meta.url));
const before = join(corrected,"fixtures/underspecified");
const target = {projectRoot:corrected,graph:{entry:"spec/permit.uv",declaration:["Permit","Model"]}};
const output = process.argv[2];
if (!output || process.argv.length !== 3) throw new Error("Usage: node calibrate-challenge.mjs OUTPUT_DIRECTORY");
const directory = resolve(output);
await mkdir(directory,{recursive:true});
const sample = await readChallengeQuery(before,"challenge.json");
async function measured(run) {
  const start = performance.now();
  return {...await run(),wallMs:Math.round(performance.now()-start)};
}
const pending = await measured(()=>searchChallenge(before,sample));
assert.equal(pending.status,"pair-found");
assert.equal(pending.decision.state,"open");
const revised = await measured(()=>compareChallengeModel(before,sample,pending.witnesses,target));
assert.equal(revised.status,"compared");
const traceResults=Object.fromEntries(revised.observations.map(row=>[decodePoint(row.observation),row.status]));
assert.deepEqual(traceResults,{rejected:"admitted",allowed:"rejected"});

const scratch = await mkdtemp(join(tmpdir(),"unvibe-challenge-calibration-"));
let deliberate, contrary, single;
try {
  const alternate = join(scratch,"deliberate");
  await cp(before,alternate,{recursive:true});
  const approval = JSON.parse(await readFile(join(alternate,"intent.json"),"utf8"));
  const {note:_question,...identity} = approval.decisions[0];
  const evidence = "retained-alternatives.md";
  await writeFile(join(alternate,evidence),"For this control, the decision owner allows either response to a negative review.\n");
  approval.decisions[0] = {...identity,state:"confirmed",approval:{by:"calibration decision owner",evidence}};
  await writeFile(join(alternate,"intent.json"),JSON.stringify(approval));
  deliberate = await measured(()=>searchChallenge(alternate,sample));
  assert.equal(deliberate.status,"pair-found");
  assert.equal(deliberate.decision.approval.evidence,evidence);

  const confirmed = JSON.parse(await readFile(join(corrected,"intent.json"),"utf8"));
  const revocation = {...identity, state:"confirmed", approval:confirmed.decisions[0].approval};
  await writeFile(join(alternate,"intent.json"),JSON.stringify({ version:1,decisions:[revocation] }));
  contrary = await measured(()=>searchChallenge(alternate,sample));
  assert.equal(contrary.status,"pair-found");

  const approved = join(scratch,"corrected");
  await mkdir(join(approved,"spec"),{recursive:true});
  await cp(join(corrected,"spec"),join(approved,"spec"),{recursive:true});
  confirmed.decisions[0].links.push(target.graph);
  await writeFile(join(approved,"intent.json"),JSON.stringify(confirmed));
  single = await measured(()=>searchChallenge(approved,{...sample,graph:target.graph}));
  assert.equal(single.status,"no-pair");
  assert.equal(single.completed,1);
} finally { await rm(scratch,{recursive:true,force:true}); }

const save = (name,data)=>writeFile(join(directory,name),JSON.stringify(data,null,2)+"\n");
await save("witnesses-before.json",pending.witnesses);
await save("witnesses-after.json",{
  version:1,sourceQuery:pending.witnesses.queryDigest,previousModel:revised.previousModel,modelDigest:revised.modelDigest,
  target:revised.target,scope:revised.scope,observations:revised.observations,
});
function scored(id, expected, run, approved = []) {
  const outcome = run.status === "no-pair" ? "none-in-scope"
    : run.status !== "pair-found" ? "open"
    : run.decision.state === "open" ? "needs-clarification"
    : run.observations.every(wire=>approved.includes(decodePoint(wire))) ? "deliberate-alternatives" : "conflicts-with-approval";
  return {id,status:run.status,expected,outcome,
    work:run.work,elapsedMs:run.elapsedMs,wallMs:run.wallMs};
}
const cases = [
  scored("permit-underspecified-v1","needs-clarification",pending),
  scored("permit-deliberate-alternatives-v1","deliberate-alternatives",deliberate,["allowed","rejected"]),
  scored("permit-contrary-to-approval-v1","conflicts-with-approval",contrary,["rejected"]),
  scored("permit-corrected-v1","none-in-scope",single,["rejected"]),
];
await save("challenge-report.json",{
  version:1,corpus:"permit-challenge-calibration-v1",budget:sample.scope,cases,
  ambiguitiesFound:cases.filter(row=>row.expected==="needs-clarification" && row.outcome==="needs-clarification").length,
  approvedAlternatives:cases.filter(row=>row.expected==="deliberate-alternatives" && row.outcome==="deliberate-alternatives").length,
  conflictsWithApproval:cases.filter(row=>row.expected==="conflicts-with-approval" && row.outcome==="conflicts-with-approval").length,
  falsePrompts:cases.filter(row=>row.expected!=="needs-clarification" && row.outcome==="needs-clarification").length,
  comparison:{work:revised.work,elapsedMs:revised.elapsedMs,wallMs:revised.wallMs,traceResults},
});
