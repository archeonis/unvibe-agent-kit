import { spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runConcreteOperationScenario } from "../../../scripts/concrete-operation-scenario.mjs";
import { runConcreteCounterScenario } from "../../../scripts/concrete-counter-scenario.mjs";

test("language refinement selects MBT and replays a real concrete state counterexample", async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-counter-concrete-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  runConcreteCounterScenario({root,verify:(...args:string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd:root,encoding:"utf8",timeout:30_000}),
  verifyWithAuthority(source: string) {
    const verifier = new URL("../../verification/dist/index.js",import.meta.url).href;
    const child = spawnSync(process.execPath,["--input-type=module","--eval",`
      import { buildVerificationPlan, executeVerificationPlan } from ${JSON.stringify(verifier)};
      import { createHash } from "node:crypto";
      const expected = createHash("sha256").update(process.argv[1]).digest("hex");
      const plan = () => buildVerificationPlan({traceCoverage:{
        id:"counter-test-oracle",digest:"counter-test-oracle-v1",
        justifyDeterminism({sourceDigests,symbol}) {
          if (Object.keys(sourceDigests).length === 1 && sourceDigests["src/counter.mjs"] === expected && symbol === "createCounter") {
            return "The pinned counter uses exact integer arithmetic with local state";
          }
        },
      }});
      const [row] = await executeVerificationPlan({plan});
      const [obligation] = (await plan()).obligations;
      console.log(JSON.stringify({key:obligation.verifiers[0].key,result:row.result}));
    `,source],{cwd:root,encoding:"utf8",timeout:30_000});
    if (child.status !== 0) throw new Error(child.stderr+child.stdout,{cause:child.error});
    return JSON.parse(child.stdout);
  }});
});

test("operation refinement selects PBT and the .uv contract gates every generated call",async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-concrete-operation-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../bin/unvibe.mjs",import.meta.url));
  await runConcreteOperationScenario({root,verify:(...args: string[])=>spawnSync(process.execPath,[cli,"verify","--json",...args],
    {cwd:root,encoding:"utf8",timeout:30_000})});
});
