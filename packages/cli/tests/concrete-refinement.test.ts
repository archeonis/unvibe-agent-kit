import { spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runConcreteOperationScenario } from "../../../scripts/concrete-operation-scenario.mjs";
import { runConcreteCounterScenario, verifyTrustedCounter } from "../../../scripts/concrete-counter-scenario.mjs";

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
  runConcreteCounterScenario({root,behavior,verify:(...args: string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd:root,encoding:"utf8",timeout:30_000})});
});

test("operation refinement selects PBT and the .uv contract gates every generated call",async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-concrete-operation-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  await runConcreteOperationScenario({root,verify:(...args: string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd:root,encoding:"utf8",timeout:30_000})});
});

test("stdlib/semantic-models",async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-stdlib-claims-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  const {runStdlibClaimScenario} = await import("../../../scripts/stdlib-claim-scenario.mjs");
  runStdlibClaimScenario(root,()=>spawnSync(process.execPath,[cli,"verify","--json"],{cwd:root,encoding:"utf8",timeout:30_000}));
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
  runCommunicationScenario(root,(cwd: string)=>spawnSync(process.execPath,[cli,"verify","--json"],{cwd,encoding:"utf8",timeout:30_000}));
});

for (const kind of ["counter","handshake","simulation"]) test(`finite model verifies ${kind} evidence independently`, async (t)=>{
  const root = await mkdtemp(join(tmpdir(),"uv-finite-model-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  const verify = (cwd:string,...args:string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd,encoding:"utf8",timeout:60_000});
  const {runFiniteCounter,runFiniteHandshake,runFiniteSimulation} = await import("../../../scripts/finite-model-scenario.mjs");
  if (kind === "counter") runFiniteCounter(root,verify,{extended:true});
  if (kind === "handshake") runFiniteHandshake(root,verify,new URL("../../language/examples/handshake.uv",import.meta.url));
  if (kind === "simulation") runFiniteSimulation(root,verify,{extended:true});
});
