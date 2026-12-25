import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runChild } from "./child.mjs";
import { compareChallengeModel, decodePoint, loadModel, readChallengeQuery, verifySelection } from "@archeonis/unvibe-kernel";

const worker = fileURLToPath(new URL("./specification-worker.mjs",import.meta.url));

export async function inspectSpecification(root,item) {
  const oracle = item.oracle;
  const corpus = JSON.parse(await readFile(join(root,"cases.json"),"utf8"));
  const retained = corpus.cases.find(row=>row.id === oracle.case);
  if (!retained || join(retained.root,retained.entry) !== oracle.entry ||
      retained.declaration !== oracle.declaration || JSON.stringify(retained.args) !== JSON.stringify(oracle.args) ||
      retained.budgetMs !== item.budgetMs) return {state:"unresolved",reason:"retained-case-mismatch"};
  const loaded = await loadModel({projectRoot:root,specification:oracle.entry});
  if (loaded.status !== "loaded") return {state:"unresolved",reason:"formation"};
  const result = verifySelection(loaded.model.specification,{
    target:oracle.declaration,judgment:"point-contract",
    args:oracle.args.map(value=>typeof value === "number" ? BigInt(value) : value),
  });
  const pointStatus = result.status;
  const evidence = {model:loaded.model.digest,pointStatus,observation:result.observation,approval:oracle.approval,case:oracle.case};
  if (pointStatus !== "verified" || !["true","false"].includes(result.observation)) {
    return {state:"unresolved",reason:result.diagnostic?.kind ?? "point-contract",pointStatus};
  }
  if (oracle.approvedTrace) {
    const source = join(root,"fixtures/underspecified");
    const approval = JSON.parse(await readFile(join(root,"decision-history.json"),"utf8"))[oracle.approval]?.after;
    if (approval?.approvedObservation !== oracle.approvedTrace || approval.source !== oracle.entry) {
      return {state:"unresolved",reason:"approval-mismatch",pointStatus};
    }
    const query = await readChallengeQuery(source,"challenge.json");
    if (JSON.stringify(query.stimuli.map(({label})=>decodePoint(label))) !== JSON.stringify(approval.commands)) {
      return {state:"unresolved",reason:"approval-command-mismatch",pointStatus};
    }
    const witnesses = JSON.parse(await readFile(join(root,"fixtures/challenge-evidence/witnesses-before.json"),"utf8"));
    const trace = await compareChallengeModel(source,query,witnesses,{
      projectRoot:root,graph:{entry:oracle.entry,declaration:oracle.graph},
    });
    if (trace.status !== "compared") return {state:"unresolved",reason:`challenge-${trace.status}`,pointStatus};
    const observed = Object.fromEntries(trace.observations.map(row=>[decodePoint(row.observation),row.status]));
    if (!["admitted","rejected"].includes(observed[oracle.approvedTrace]) ||
        trace.observations.some(row=>!["admitted","rejected"].includes(row.status))) {
      return {state:"unresolved",reason:"challenge-incomplete",pointStatus};
    }
    return {state:observed[oracle.approvedTrace] === "admitted" &&
      Object.entries(observed).every(([response,status])=>response === oracle.approvedTrace || status === "rejected") &&
      result.observation === String(oracle.expected) ? "clear" : "violation",
    route:"portable-approved-trace",evidence:{...evidence,trace:observed,work:trace.work,query:query.scope}};
  }
  if (!/^[a-z0-9-]+\.json$/u.test(oracle.approvedFile ?? "")) return {state:"unresolved",reason:"invalid-approval-file",pointStatus};
  const recorded = await readFile(join(root,oracle.approvedFile));
  const approvalDigest = createHash("sha256").update(recorded).digest("hex");
  if (approvalDigest !== oracle.approvalDigest) return {state:"unresolved",reason:"approval-digest-mismatch",pointStatus};
  const approval = JSON.parse(recorded);
  if (approval.version !== 1 || approval.id !== oracle.approval || approval.case !== oracle.case ||
      typeof approval.expected !== "boolean" || JSON.stringify(approval.args) !== JSON.stringify(oracle.args)) {
    return {state:"unresolved",reason:"approval-mismatch",pointStatus};
  }
  return {state:result.observation === String(approval.expected) ? "clear" : "violation",
    route:"retained-numerical-boundary",evidence:{...evidence,approvalDigest,args:oracle.args,expected:approval.expected}};
}

export function specificationAttempt(root,item) {
  const attempt = runChild(root,worker,[],item.budgetMs,JSON.stringify(item));
  return attempt.state === "completed" ? {...attempt.report,elapsedMs:attempt.elapsedMs} : attempt;
}
