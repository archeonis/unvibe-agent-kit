import { copyFile, mkdir, symlink } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { decodePoint } from "@archeonis/unvibe-kernel";
import { runChild } from "./child.mjs";

const cli = fileURLToPath(new URL("../../packages/cli/bin/unvibe.mjs",import.meta.url));
const observer = fileURLToPath(new URL("../../plugins/plugin-typescript/",import.meta.url));
const observerRequire = createRequire(new URL("../../plugins/plugin-typescript/package.json",import.meta.url));
const compiler = dirname(observerRequire.resolve("typescript/package.json"));

async function prepare(root) {
  await copyFile(join(root,"plugin-config.json"),join(root,"package.json"));
  await mkdir(join(root,"node_modules/@archeonis"),{recursive:true});
  await symlink(observer,join(root,"node_modules/@archeonis/unvibe-plugin-typescript"),"dir");
  await symlink(compiler,join(root,"node_modules/typescript"),"dir");
}

function matchesScope(scope,wire) {
  if (typeof wire !== "string") return false;
  let fields;
  try { fields = decodePoint(wire)?.fields; }
  catch { return false; }
  if (!fields) return false;
  switch (scope.kind) {
    case "pbt": return fields.kind === "inputs" && fields.runs === BigInt(scope.runs);
    case "mbt": return fields.kind === "traces" && fields.runs === BigInt(scope.runs) && fields.maxSteps === BigInt(scope.maxSteps);
    case "static": return fields.kind === "each" && fields.sources === scope.sources;
    default: return false;
  }
}

function counterexample(scope,detail) {
  if (scope.kind === "static") {
    const findings = Array.isArray(detail.findings) && detail.findings.filter(row=>row?.location?.file === scope.sources &&
      Number.isSafeInteger(row.location.line) && typeof row.point === "string");
    return findings?.length ? {findings} : undefined;
  }
  if (detail.replayed !== true) return;
  if (scope.kind === "mbt") {
    if (!["gluing","output","event"].includes(detail.failure) || !detail.trace?.length ||
        typeof detail.expected !== "string" || typeof detail.observed !== "string" || !replayPath(detail.path)) return;
    return {trace:detail.trace,failure:detail.failure,index:detail.index,expected:detail.expected,observed:detail.observed};
  }
  const domainCase = typeof detail.case === "string" && /^domain:[0-9]+$/u.test(detail.case);
  if (!Array.isArray(detail.args) || detail.expected === undefined || detail.actual === undefined ||
      (!domainCase && !replayPath(detail.path))) return;
  return {args:detail.args,expected:detail.expected,actual:detail.actual,...(detail.case ? {case:detail.case} : {})};
}

function replayPath(path) {
  return typeof path === "string" && /^(?:custom:|pbt:)?[0-9]+(?::[0-9]+)*$/u.test(path);
}
function sampleCount(kind,result) {
  const {detail,verdict,basis,reason} = result;
  if (kind === "static" && verdict === "passed" && basis === "static" && Array.isArray(detail?.findings) && !detail.findings.length) return detail?.checked;
  if (verdict !== "inconclusive" || basis !== "empirical" || reason !== "No counterexample in the observed sample") return;
  return kind === "mbt" ? detail?.attempts : detail?.coverage?.sampled?.executed;
}

export async function implementationAttempt(root,item,seed,replay) {
  const scope = item.scope;
  if (replay && !replayPath(replay.path)) return {state:"unresolved",reason:"missing-replay-path",elapsedMs:0};
  await prepare(root);
  const sampling = scope.kind !== "static";
  const changed = !replay?.path;
  const args = ["verify","--root",root,"--obligation",scope.obligation,"--json",
    ...(changed ? ["--changed"] : []),...(sampling ? ["--seed",String(seed)] : []),
    ...(replay?.path ? ["--path",replay.path] : [])];
  const attempt = runChild(root,cli,args,item.budgetMs);
  if (attempt.state !== "completed") return attempt;
  return implementationEvidence(item,seed,attempt.report,attempt.elapsedMs,replay);
}

export function implementationEvidence(item,seed,report,elapsedMs,replay) {
  const scope = item.scope;
  const sampling = scope.kind !== "static";
  const obligation = Array.isArray(report?.obligations) && report.obligations.find(entry=>entry?.key === scope.obligation);
  const row = Array.isArray(obligation?.checks) && obligation.checks.find(entry=>entry?.key === scope.kind);
  // Ordinary path replay runs in a newly materialized project and does not report a --changed execution reason.
  const freshExecution = replay ? row && (row.execution === undefined || row.execution === "ran") : row?.execution === "ran";
  if (!row?.result || row.freshness !== "current" || !freshExecution ||
      !matchesScope(scope,row.selection?.scope) || typeof obligation.claim?.modelDigest !== "string") {
    return {state:"unresolved",reason:"missing-fresh-scope-evidence",elapsedMs};
  }
  const {result} = row;
  const evidence = {model:obligation.claim.modelDigest,scope:row.selection.scope,verdict:result.verdict,basis:result.basis,
    ...(sampling ? {seed} : {})};
  if (result.verdict === "refuted" && result.detail &&
      (sampling ? result.basis === "empirical" && result.detail.seed === seed : result.basis === "static") &&
      (!replay || replay.path === result.detail.path)) {
    const found = counterexample(scope,result.detail);
    if (found) return {state:"violation",evidence:{...evidence,counterexample:found,
      ...(result.detail.path ? {path:result.detail.path} : {})},elapsedMs};
  }
  const observed = sampleCount(scope.kind,result);
  if (!replay && Number.isSafeInteger(observed) && observed > 0 &&
      (sampling ? result.detail.seed === seed && observed >= scope.runs : true) &&
      (scope.kind !== "pbt" || result.detail?.coverage?.domain?.executed === scope.carrier.length)) {
    return {state:"clear",evidence:{...evidence,observed},elapsedMs};
  }
  return {state:"unresolved",reason:result.reason ?? "missing-observation",evidence,elapsedMs};
}

export async function runImplementationTrials({item,seed,withProject}) {
  const baseline = await withProject(false,root=>implementationAttempt(root,item,seed));
  const baselineRepeat = await withProject(false,root=>implementationAttempt(root,item,seed));
  const mutant = await withProject(true,root=>implementationAttempt(root,item,seed));
  const repeat = await withProject(true,root=>implementationAttempt(root,item,seed));
  const replay = mutant.state === "violation" && replayPath(mutant.evidence.path)
    ? await withProject(true,root=>implementationAttempt(root,item,seed,{path:mutant.evidence.path})) : undefined;
  return {baseline,baselineRepeat,mutant,repeat,...(replay ? {replay} : {})};
}
