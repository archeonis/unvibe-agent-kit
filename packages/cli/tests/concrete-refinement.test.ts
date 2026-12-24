import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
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
    root,source,verifier:new URL("../../verification/dist/index.js",import.meta.url).href,
  })});
});

for (const behavior of ["machine","lts"]) test(`a direct ${behavior} refinement derives and replays both counterexamples`,async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-counter-behavior-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  runConcreteCounterScenario({root,behavior,direct:true,verify:(...args: string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd:root,encoding:"utf8",timeout:30_000})});
  const generated = spawnSync(process.execPath,[cli,"generate-sut","--entry","spec/counter.uv","--refinement","Counter.ImplementationRefines"],
    {cwd:root,encoding:"utf8",timeout:30_000});
  assert.ifError(generated.error);
  assert.equal(generated.status,0,generated.stderr);
  assert.match(generated.stdout,/readonly label: string/u);
  assert.match(generated.stdout,/export type Output = bigint/u);
});

test("operation refinement selects PBT and the .uv contract gates every generated call",async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-concrete-operation-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  await runConcreteOperationScenario({root,direct:true,verify:(...args: string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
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
  runLtsObservationScenario(root,()=>spawnSync(process.execPath,[cli,"verify","--json"],{cwd:root,encoding:"utf8",timeout:30_000}));
});

test("session, role and composition projections drive concrete protocol verification",async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-communication-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  const {runCommunicationScenario} = await import("../../../scripts/communication-scenario.mjs");
  runCommunicationScenario(root,(cwd: string)=>spawnSync(process.execPath,[cli,"verify","--json"],{cwd,encoding:"utf8",timeout:90_000}));
});

test("model claims remain open without a registered engine", async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-finite-model-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"spec"));
  await writeFile(join(root,"spec/model.uv"),`module Fixture
    type Model:point Int = 0 end type
    type Safe(value:Int) = value=0 end type
    refinement Check abstract safety Fixture.Model end abstract scope "./model.json" end refinement
  end module`);
  await writeFile(join(root,"spec/model.json"),JSON.stringify({scope:{kind:"finite"},invariant:"Fixture.Safe"}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  const verify = (...args:string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd:root,encoding:"utf8",timeout:30_000});
  const inventory = verify("--list");
  assert.equal(inventory.status,0,inventory.stdout+inventory.stderr);
  assert.match(JSON.parse(inventory.stdout).obligations[0].checks[0].selection.reason,/No registered model-check plugin/);
  const check = verify();
  assert.equal(check.status,1,check.stdout+check.stderr);
  assert.equal(JSON.parse(check.stdout).obligations[0].checks[0].result.verdict,"inconclusive");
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
  assert.match(selection.reason,/No registered model-check plugin/);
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
