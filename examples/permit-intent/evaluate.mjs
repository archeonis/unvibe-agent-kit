import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { loadModel, verifySelection } from "@archeonis/unvibe-kernel";

const folder = fileURLToPath(new URL(".", import.meta.url));
const runner = fileURLToPath(import.meta.url);
const publicCases = new URL("cases.json", import.meta.url);
const sha256 = value => createHash("sha256").update(value).digest("hex");

async function observe(item) {
  const model = await loadModel({ projectRoot: resolve(folder, item.root), specification: item.entry });
  if (model.status !== "loaded") {
    return { status: model.status, reason: model.diagnostics[0]?.kind ?? "unavailable" };
  }
  const checked = verifySelection(model.model.specification, {
    target: item.declaration, judgment: "point-contract",
    args: item.args.map(value => typeof value === "number" ? BigInt(value) : value),
  });
  return { status: checked.status, reason: checked.diagnostic?.kind, observation: checked.observation,
    model: model.model.digest };
}

function readCase(item) {
  const start = performance.now();
  const result = spawnSync(process.execPath, [runner, "--worker"], {
    input: JSON.stringify(item), encoding: "utf8", timeout: item.budgetMs, maxBuffer: 64_000,
  });
  const elapsedMs = Math.round(performance.now() - start);
  if (result.error?.code === "ETIMEDOUT") return { elapsedMs, status: "timeout" };
  if (result.error || result.status !== 0) return { elapsedMs, status: "execution-fault" };
  try { return { ...JSON.parse(result.stdout), elapsedMs }; }
  catch { return { elapsedMs, status: "execution-fault" }; }
}

function outcomes(rows, field) {
  const positives = rows.filter(row => row.approved === "accepted");
  const negatives = rows.filter(row => row.approved === "rejected");
  return {
    wrongAcceptances: { count: negatives.filter(row => row[field] === "accepted").length, denominator: negatives.length },
    wrongRejections: { count: positives.filter(row => row[field] === "rejected").length, denominator: positives.length },
    unresolved: Object.groupBy(rows.filter(row => row[field] === "open"), row => row.reason ?? row.status),
  };
}

async function evaluatorFile(input) {
  const path = await realpath(input);
  const rel = relative(await realpath(folder), path);
  if (!isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep)) {
    throw new Error("Keep evaluator files outside the fixture project");
  }
  return readFile(path, "utf8");
}

function manifestCases(manifest) {
  const { version, cases } = JSON.parse(manifest);
  const local = path => typeof path === "string" && !isAbsolute(path) && !path.split(/[\\/]/u).includes("..");
  const valid = item => item && typeof item.id === "string" && typeof item.declaration === "string" &&
    local(item.root) && local(item.entry) && Array.isArray(item.args) && item.args.every(value =>
      typeof value === "boolean" || typeof value === "string" || Number.isSafeInteger(value)) &&
    Number.isSafeInteger(item.budgetMs) && item.budgetMs > 0 && item.budgetMs <= 60_000;
  if (version !== 1 || !Array.isArray(cases) || !cases.length || !cases.every(valid) ||
      new Set(cases.map(item => item.id)).size !== cases.length) throw new Error("Invalid version 1 evaluation cases");
  return cases;
}

async function evaluate(approvalFile, heldOutFile) {
  const manifest = heldOutFile ? await evaluatorFile(heldOutFile) : await readFile(publicCases, "utf8");
  const cases = manifestCases(manifest);
  const input = await evaluatorFile(approvalFile);
  const approvals = JSON.parse(input);
  const valid = row => row && (row.approved === "accepted" || row.approved === "rejected") &&
    typeof row.expected === "boolean";
  if (approvals.version !== 1 || typeof approvals.id !== "string" ||
      !approvals.cases || Object.keys(approvals.cases).length !== cases.length || !cases.every(item => valid(approvals.cases[item.id]))) {
    throw new Error("Expected versioned evaluator approvals for every pinned baseline case");
  }
  const rows = cases.map(item => {
    const { expected, approved } = approvals.cases[item.id];
    const { observation, ...run } = readCase(item);
    const available = observation === "true" || observation === "false";
    const contract = run.status === "verified" ? "accepted" : run.status === "refuted" ? "rejected" : "open";
    const reviewed = contract === "accepted" ?
      (available ? (observation === String(expected) ? "accepted" : "rejected") : "open") : contract;
    return { id: item.id, budgetMs: item.budgetMs, approved, contract, reviewed, ...run };
  });
  const clean = stats => ({ ...stats, unresolved: Object.fromEntries(
    Object.entries(stats.unresolved).map(([reason, list]) => [reason, list.length]),
  ) });
  return {
    version: 1, manifest: sha256(manifest), approvalSet: approvals.id, approvalDigest: sha256(input),
    modelDigest: sha256(JSON.stringify(rows.map(({ id, model }) => [id, model ?? null]))),
    node: process.version, contract: clean(outcomes(rows, "contract")), reviewed: clean(outcomes(rows, "reviewed")),
    elapsedMs: rows.reduce((time, row) => time + row.elapsedMs, 0),
    ...(heldOutFile ? { heldOutCases: cases.length } : { rows: rows.map(({ approved: _approved, reviewed: _reviewed, ...row }) => row) }),
  };
}

const [mode, input, extra, heldOut, ...rest] = process.argv.slice(2);
let response;
if (mode === "--worker" && !input) {
  let request = "";
  for await (const chunk of process.stdin) request += chunk;
  const [item] = manifestCases(JSON.stringify({version:1,cases:[JSON.parse(request)]}));
  response = await observe(item);
} else if (mode === "--case" && input && !extra) {
  const item = manifestCases(await readFile(publicCases,"utf8")).find(candidate => candidate.id === input);
  if (!item) throw new Error("Unknown baseline case");
  response = await observe(item);
} else if (mode === "--approvals" && input && (!extra || extra === "--cases" && heldOut && !rest.length)) {
  response = await evaluate(resolve(input), heldOut && resolve(heldOut));
} else {
  throw new Error("Usage: node evaluate.mjs --approvals EVALUATOR_FILE [--cases HELD_OUT_MANIFEST]");
}
console.log(JSON.stringify(response, null, 2));
