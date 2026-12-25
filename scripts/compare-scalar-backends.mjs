import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { arch, platform, tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compareModelCheckers } from "./direct-finite-comparison.mjs";

const runner = fileURLToPath(import.meta.url);
const repo = resolve(dirname(runner),"..");
const engines = new Set(["alloy","z3"]);
const alloyPin = Object.freeze({version:"6.2.0",sha256:"6037cbeee0e8423c1c468447ed10f5fcf2f2743a2ffc39cb1c81f2905c0fdb9d"});
const verdicts = new Set(["verified","refuted","unsupported","inconclusive","invalid","execution-fault"]);
const digest = value=>createHash("sha256").update(value).digest("hex");

async function evaluate({item,engine}) {
  const { loadModel } = await import("../packages/language/dist/index.js");
  const { runModelCheck } = await import("../packages/kernel/dist/refinement/model-check.js");
  const projectRoot = await mkdtemp(join(tmpdir(),"unvibe-scalar-benchmark-"));
  try {
    await mkdir(join(projectRoot,"spec"));
    const entry = "spec/case.uv";
    await writeFile(join(projectRoot,entry),item.source);
    const loaded = await loadModel({projectRoot,specification:entry});
    assert.equal(loaded.status,"loaded");
    const {createPlugin} = await import(`../plugins/plugin-${engine}/check.mjs`);
    const plugin = engine === "z3" ? (() => {
      const scalar = createPlugin().modelChecks.scalar;
      return {engine:scalar.engine,async run({request,host,signal}) {
        return {kind:"model-check",result:await scalar.check(request,host,signal)};
      }};
    })() : compareModelCheckers(createPlugin({
      jar:resolve(process.env.UNVIBE_ALLOY_JAR),
      ...alloyPin,
    }),{}).alloy;
    const claim = {...item.claim,declaration:JSON.stringify(item.claim.declaration.split("."))};
    const query = {claim,scope:item.scope};
    const capability = engine === "z3" ? "scalar" : engine;
    const report = await runModelCheck(loaded.model,query,plugin,{capability});
    let replayed = report.result.status === "verified" && report.result.witness?.kind === "relation";
    if (report.assignment) {
      const replay = await runModelCheck(loaded.model,query,plugin,{capability,assignmentReplay:report.assignment});
      replayed = replay.result.status === report.result.status;
      if (!replayed) throw new Error("The produced assignment did not replay");
    }
    const proof = report.result.status === "verified" ? report.result.witness :
      report.result.status === "refuted" ? report.result.counterexample : undefined;
    if ((proof?.kind === "relation" || proof?.kind === "assignment") && !replayed) {
      throw new Error("The emitted witness did not pass its native judgment");
    }
    return {status:report.result.status,diagnostic:report.result.diagnostic ?? null,
      model:loaded.model.digest,replayed,proof:proof?.kind ?? null,
      trustedConclusion:report.solverEvidence?.translationRevision ?? null};
  } finally { await rm(projectRoot,{recursive:true,force:true}); }
}

const timeWorker = `
import os, resource, signal, subprocess, sys
with subprocess.Popen(sys.argv[2:], start_new_session=True) as worker:
    try:
        code = worker.wait(timeout=55)
    except subprocess.TimeoutExpired:
        try:
            os.killpg(worker.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        worker.wait()
        code = 124
with open(sys.argv[1], "w", encoding="utf-8") as output:
    output.write(str(resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss))
sys.exit(code)
`;

function trial(item,engine,file) {
  const start = performance.now();
  const child = spawnSync("python3",["-c",timeWorker,file,process.execPath,runner,"--worker"],{
    input:JSON.stringify({item,engine}),encoding:"utf8",timeout:60_000,maxBuffer:500_000,
  });
  const latencyMs = Math.round(performance.now()-start);
  if (child.error?.code === "ETIMEDOUT" || child.status === 124) return {status:"inconclusive",diagnostic:"benchmark-timeout",latencyMs,peakKiB:null};
  assert.ifError(child.error);
  if (child.status !== 0) return {status:"execution-fault",diagnostic:"worker-fault",latencyMs,peakKiB:null};
  return {...JSON.parse(child.stdout),latencyMs,peakKiBFile:file};
}

const p95 = values=>{
  if (!values.length) return null;
  const ordered = [...values].sort((a,b)=>a-b);
  return ordered[Math.ceil(ordered.length*0.95)-1];
};

function aggregate(rows) {
  return {
    trials:rows.length,
    outcomes:Object.fromEntries([...verdicts].map(status=>[status,rows.filter(row=>row.status === status).length])),
    unresolved:Object.fromEntries(Object.entries(Object.groupBy(
      rows.filter(row=>["unsupported","inconclusive","invalid","execution-fault"].includes(row.status)),
      row=>row.diagnostic ?? row.status,
    )).map(([reason,values])=>[reason,values.length])),
    witnessesRechecked:rows.filter(({replayed})=>replayed).length,
    solverConclusions:rows.filter(({trustedConclusion})=>trustedConclusion).length,
    latencyP95Ms:p95(rows.map(row=>row.latencyMs)),
    peakProcessKiB:rows.every(row=>row.peakKiB === null) ? null : Math.max(...rows.map(row=>row.peakKiB ?? 0)),
  };
}

function options(argv) {
  if (argv.length % 2 !== 0) throw new TypeError("Expected pairs of --cases, --approvals, or --repeat and their values");
  const result = {};
  for (let index=0;index<argv.length;index+=2) {
    const name = {"--cases":"cases","--approvals":"approvals","--repeat":"repeat"}[argv[index]];
    if (!name || Object.hasOwn(result,name)) throw new TypeError("Unknown or duplicate benchmark option");
    result[name] = argv[index+1];
  }
  const repeat = Number(result.repeat ?? 3);
  assert.ok(result.cases && Number.isSafeInteger(repeat) && repeat>=1 && repeat<=10,"Specify --cases and use 1–10 trials");
  return {...result,repeat};
}

async function compare({cases,approvals,repeat}) {
  const bytes = await readFile(cases);
  const manifest = JSON.parse(bytes);
  const judgments = ["truth","inhabitation","inclusion","constructive","simulation"];
  assert.ok(manifest.version === 1 && Array.isArray(manifest.cases) && manifest.cases.length>0 && manifest.cases.length<=100);
  const ids = new Set();
  for (const item of manifest.cases) {
    assert.ok(typeof item.id === "string" && item.id && !ids.has(item.id));
    ids.add(item.id);
    assert.ok(typeof item.source === "string" && item.source.length<=100_000);
    assert.ok(judgments.includes(item.claim?.kind) && typeof item.claim.declaration === "string" &&
      item.claim.declaration.split(".").length === 2);
    assert.ok(["finite","unbounded"].includes(item.scope?.kind) && item.engines?.length>0 &&
      item.engines.every(name=>engines.has(name)) && new Set(item.engines).size === item.engines.length);
  }
  if (manifest.cases.some(item=>item.engines.includes("alloy"))) {
    assert.ok(process.env.UNVIBE_ALLOY_JAR,"Set UNVIBE_ALLOY_JAR to the repository-pinned artifact");
    assert.equal(digest(await readFile(process.env.UNVIBE_ALLOY_JAR)),alloyPin.sha256,"Alloy must match the repository pin");
  }
  const lock = await readFile(join(repo,"package-lock.json"));
  const z3 = JSON.parse(lock).packages["node_modules/z3-solver"];
  const provenance = {packageLock:digest(lock),alloy:alloyPin,z3:{version:z3.version,integrity:z3.integrity}};
  let labels, approvalDigest;
  if (approvals) {
    const path = resolve(approvals);
    assert.match(relative(repo,path),/^\.\.(?:\/|$)/u,"Keep independent approvals outside the repository");
    const raw = await readFile(path);
    approvalDigest = digest(raw);
    labels = JSON.parse(raw);
    for (const item of manifest.cases) for (const engine of item.engines) {
      assert.ok(verdicts.has(labels[item.id]?.[engine]),"Missing independently adjudicated engine verdict");
    }
  }
  const temporary = await mkdtemp(join(tmpdir(),"unvibe-solver-benchmark-"));
  try {
    const rows = [];
    let agreement = 0, reviewed = 0;
    for (const item of manifest.cases) {
      for (let repetition=0;repetition<repeat;repetition++) {
        const order = repetition % 2 ? [...item.engines].reverse() : item.engines;
        for (const engine of order) {
          const outcome = trial(item,engine,join(temporary,"peak"+rows.length));
          const {peakKiBFile,...result} = outcome;
          const peakKiB = peakKiBFile ? Number((await readFile(peakKiBFile,"utf8")).trim()) : null;
          if (peakKiBFile) assert.ok(Number.isSafeInteger(peakKiB) && peakKiB>0);
          rows.push({id:item.id,judgment:item.claim.kind,scope:item.scope.kind,engine,...result,peakKiB});
          if (labels) {
            reviewed++;
            if (result.status === labels[item.id][engine]) agreement++;
          }
        }
      }
    }
    const routes = Object.groupBy(rows,row=>[row.engine,row.judgment,row.scope].join("/"));
    const overlap = manifest.cases.filter(item=>item.engines.length === 2).map(item=>{
      const observed = rows.filter(row=>row.id === item.id);
      if (new Set(observed.filter(row=>row.engine === "alloy").map(row=>row.status)).size !== 1 ||
          new Set(observed.filter(row=>row.engine === "z3").map(row=>row.status)).size !== 1) return "unstable";
      const first = observed.find(({engine})=>engine === "alloy").status;
      const second = observed.find(({engine})=>engine === "z3").status;
      return `${first}/${second}`;
    });
    const pairedCases = manifest.cases.filter(item=>{
      if (item.engines.length !== 2) return false;
      const outcomes = new Set(rows.filter(row=>row.id === item.id).map(row=>row.status));
      return outcomes.size === 1 && [...outcomes].every(status=>status === "verified" || status === "refuted");
    });
    const pairedIds = new Set(pairedCases.map(item=>item.id));
    const paired = Object.fromEntries([...engines].map(engine=>[
      engine,aggregate(rows.filter(row=>row.engine === engine && pairedIds.has(row.id))),
    ]));
    console.log(JSON.stringify({version:1,node:process.version,platform:platform(),arch:arch(),provenance,manifest:digest(bytes),cases:manifest.cases.length,repeat,
      ...(labels ? {approvalDigest,reviewed,agreement} : {}),
      engines:Object.fromEntries([...engines].map(engine=>[engine,aggregate(rows.filter(row=>row.engine === engine))])),
      routes:Object.fromEntries(Object.entries(routes).map(([key,value])=>[key,aggregate(value)])),
      pairedConclusive:{cases:pairedCases.length,engines:paired},
      pairedOutcomes:Object.fromEntries(Object.entries(Object.groupBy(overlap,cell=>cell)).map(([key,value])=>[key,value.length])),
    },null,2));
    if (rows.some(row=>row.status === "execution-fault" || row.diagnostic === "benchmark-timeout") ||
        labels && agreement !== reviewed) process.exitCode = 1;
  } finally {
    await rm(temporary,{recursive:true,force:true});
  }
}

if (process.argv[2] === "--worker") {
  let input = "";
  for await (const part of process.stdin) input += part;
  console.log(JSON.stringify(await evaluate(JSON.parse(input))));
} else {
  await compare(options(process.argv.slice(2)));
}
