import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { runManifestlessCounterScenario } from "../../../scripts/manifestless-counter-scenario.mjs";
import { runConcreteOperationScenario } from "../../../scripts/concrete-operation-scenario.mjs";
import { runConcreteCounterScenario, runExhaustiveTraceScenario, verifyTrustedCounter } from "../../../scripts/concrete-counter-scenario.mjs";

test("a manifestless Step derives and replays PBT and MBT on the same SUT", async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-counter-direct-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  await runManifestlessCounterScenario({root,cli});
});

test("one concrete refinement derives and replays both MBT and targeted PBT counterexamples", async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-counter-concrete-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  runConcreteCounterScenario({root,verify:(...args:string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd:root,encoding:"utf8",timeout:30_000}),
  verifyWithAuthority: (source: string) => verifyTrustedCounter({
    root,source,verifier:new URL("../../kernel/dist/legacy.js",import.meta.url).href,
  })});
});

for (const behavior of ["machine","lts"]) test(`a direct ${behavior} refinement derives and replays both counterexamples`,async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-counter-behavior-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  runConcreteCounterScenario({root,behavior,verify:(...args: string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd:root,encoding:"utf8",timeout:60_000})});
  const generated = spawnSync(process.execPath,[cli,"generate-sut","--entry","spec/counter.uv","--refinement","Counter.ImplementationRefines"],
    {cwd:root,encoding:"utf8",timeout:60_000});
  assert.ifError(generated.error);
  assert.equal(generated.status,0,generated.stderr);
  assert.match(generated.stdout,/readonly label: string/u);
  assert.match(generated.stdout,/export type Output = bigint/u);
});

test("operation refinement selects PBT and the .uv contract gates every generated call",async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-concrete-operation-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  await runConcreteOperationScenario({root,verify:(...args: string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd:root,encoding:"utf8",timeout:30_000})});
});

const {runStdlibClaimScenario,stdlibClaimCases} = await import("../../../scripts/stdlib-claim-scenario.mjs");
for (const [module,name] of stdlibClaimCases) test(`stdlib claim ${module}.${name}`,async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-stdlib-claims-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  runStdlibClaimScenario(root,()=>spawnSync(process.execPath,[cli,"verify","--json"],{cwd:root,encoding:"utf8",timeout:30_000}),
    module+"."+name);
});

test("behavior traces preserve initial alternatives, silent transitions and passive events",async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-passive-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  const {runLtsObservationScenario} = await import("../../../scripts/lts-observation-scenario.mjs");
  runLtsObservationScenario(root,(...args:string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],{cwd:root,encoding:"utf8",timeout:30_000}));
});

test("session, role and composition projections drive concrete protocol verification",async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-communication-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  const {runCommunicationScenario} = await import("../../../scripts/communication-scenario.mjs");
  runCommunicationScenario(root,(cwd: string)=>spawnSync(process.execPath,[cli,"verify","--json"],{cwd,encoding:"utf8",timeout:180_000}));
});

test("direct model scope selects a finite check without a manifest", async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-finite-model-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"spec"));
  await writeFile(join(root,"spec/model.uv"),`module Fixture
    type Model:point Int = 0 end type
    type Safe(value:Int) = value=0 end type
    type Bounds:point product kind:String end product = record kind:"finite" end record end type
    type Values:point Set(Int) = set[0] end type
    refinement Check abstract safety Fixture.Model end abstract
      scope Fixture.Bounds carrier Fixture.Values invariant Fixture.Safe end refinement
  end module`);
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  const verify = (...args:string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd:root,encoding:"utf8",timeout:30_000});
  const inventory = verify("--list");
  assert.equal(inventory.status,0,inventory.stdout+inventory.stderr);
  const [{key,selection}] = JSON.parse(inventory.stdout).obligations[0].checks;
  assert.equal(key,"safety");
  assert.match(selection.reason,/No model checker supports/);
  assert.equal(JSON.parse(selection.scope).kind,"finite");
  assert.equal(JSON.parse(selection.scope).evaluationCarrier.declaration,"Fixture.Values");
  const check = verify();
  assert.equal(check.status,1,check.stdout+check.stderr);
  assert.equal(JSON.parse(check.stdout).obligations[0].checks[0].result.verdict,"inconclusive");
});


test("CLI exhausts admitted prefixes using pinned trace coverage",async(t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-exhaustive-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  runExhaustiveTraceScenario(root,(...args:string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd:root,encoding:"utf8",timeout:60_000}));
});

test("specification coverage guides, measures and replays PBT and MBT observations", async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-sampling-coverage-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  const {runSamplingCoverageScenario} = await import("../../../scripts/sampling-coverage-scenario.mjs");
  await runSamplingCoverageScenario({root,cli});
});

test("SUT sessions reuse evidence and isolate real PostgreSQL and stubbed components",async(t)=>{
  const root = await mkdtemp(join(tmpdir(),"uv-sut-sessions-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  const {runSutSessionScenario} = await import("../../../scripts/sut-session-scenario.mjs");
  const available = await runSutSessionScenario({root,cli});
  if (!available) t.diagnostic("PostgreSQL unavailable; set UNVIBE_POSTGRES_BIN for the real database scenario");
});

test("interrupting a managed SUT closes its session without recording a result",async(t)=>{
  const root = await mkdtemp(join(tmpdir(),"uv-abort-sut-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"spec"));
  await writeFile(join(root,"package.json"),JSON.stringify({unvibe:{sut:[{refinement:"Demo.Run",configuration:"fixture"}]}}));
  await writeFile(join(root,"spec/interrupt.uv"),`module Demo
    type Operation(n:Int):point Int = n end type
    type Carrier:point Set(Int) = set[0] end type
    type Scope:point product kind:String,runs:Int end product = record kind:"inputs",runs:1 end record end type
    refinement Run abstract operation Demo.Operation end abstract concrete "../subject.mjs"
      carrier Demo.Carrier scope Demo.Scope
    end refinement
  end module`);
  await writeFile(join(root,"subject.mjs"),String.raw`
    import {appendFileSync} from "node:fs";
    export default function subject() {}
    subject[Symbol.for("@archeonis/unvibe-sut-api/v1/open-session")] = ({signal})=>({
      async reset() {
        appendFileSync("ledger","reset\n");
        await new Promise(resolve=>{
          const waiting = setInterval(()=>{},1000);
          signal.addEventListener("abort",()=>{clearInterval(waiting);resolve();},{once:true});
        });
        return n=>n;
      },
      close() { appendFileSync("ledger","closed\n"); },
    });
  `);
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  const child = spawn(process.execPath,[cli,"verify","--changed","--json"],{cwd:root,stdio:["ignore","pipe","pipe"]});
  let output="", errors="";
  child.stdout.on("data",chunk=>{output+=chunk;});
  child.stderr.on("data",chunk=>{errors+=chunk;});
  const result = new Promise<number|null>((resolve,reject)=>{
    child.once("error",reject);
    child.once("close",resolve);
  });
  const timer = setTimeout(()=>child.kill("SIGKILL"),15_000);
  t.after(()=>{clearTimeout(timer);if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");});
  const ledger = join(root,"ledger");
  let reset = false;
  for (let attempt=0;attempt<400;attempt++) {
    reset = (await readFile(ledger,"utf8").catch(()=>undefined)) === "reset\n";
    if (reset || child.exitCode !== null || child.signalCode !== null) break;
    await delay(25);
  }
  assert.ok(reset,output+errors);
  assert.ok(child.kill("SIGTERM"));
  assert.equal(await result,1,output+errors);
  assert.match(JSON.parse(output).reason,/Verification interrupted/u);
  assert.equal(await readFile(ledger,"utf8"),"reset\nclosed\n");
  await assert.rejects(readFile(join(root,"proof-obligations.lock")),{code:"ENOENT"});
});

test("linked sampling scopes drive host observations, correlated setups and exact case replay",async(t)=>{
  const root = await mkdtemp(join(tmpdir(),"uv-shared-scope-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  const {runSharedSutScopeScenario} = await import("../../../scripts/shared-sut-scope-scenario.mjs");
  await runSharedSutScopeScenario({root,cli});
});
