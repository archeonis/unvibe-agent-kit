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

test("operation refinement selects PBT and the .uv contract gates every generated call",async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-concrete-operation-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  await runConcreteOperationScenario({root,verify:(...args: string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd:root,encoding:"utf8",timeout:30_000})});
});
