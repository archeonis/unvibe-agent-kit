import assert from "node:assert/strict";
import fs, { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildVerificationPlan, executeVerificationPlan, readVerificationState } from "@archeonis/unvibe-verification";

test("an observation's aggregate material limit is enforced before reading either selected file", async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-source-budget-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const pkg = join(root,"node_modules/observer-fixture");
  await mkdir(pkg,{recursive:true});
  await mkdir(join(root,"spec"));
  await writeFile(join(pkg,"package.json"), '{"name":"observer-fixture","version":"1.0.0","exports":{"./unvibe-plugin.json":"./unvibe-plugin.json"}}');
  await writeFile(join(pkg,"unvibe-plugin.json"), JSON.stringify({
    apiVersion:1, entry:"observer.mjs", modules:{Facts:"facts.uv"},
    observations:[
      {id:"fixture.bounded",type:"Facts.Row",subjectByteLimit:32},
      {id:"fixture.sibling",type:"Facts.Row"},
    ],
  }));
  await writeFile(join(pkg,"facts.uv"),"module Facts provides Row end provides type Row = Int end type end module");
  await writeFile(join(pkg,"observer.mjs"), `export default { observe({capability,sourceDigests}) {
    if (capability === "fixture.sibling") return {status:"complete",rows:[{point:'["unvibe-point-v1",["int","1"]]'}]};
    if (Object.values(sourceDigests).length !== 2 || Object.values(sourceDigests).some((value) => !value.startsWith("oversized:"))) {
      throw new Error("Missing budget observation");
    }
    return {status:"incomplete",reason:"Over aggregate budget"};
  }};`);
  await writeFile(join(root,"unvibe.plugins.json"), '{"plugins":["observer-fixture"]}');
  const spec = (glob: string,id: string,observation: string) => `import Facts.* import StaticRules.*
module StaticChecks requires Facts.* StaticRules.* end requires
  type sources: point String = "${glob}" end type
  type Accept(row: Facts.Row) = row = 1 end type
  type rules: point Set(StaticRules.Rule) = set[
    record id:"${id}",observation:"${observation}",predicate:"StaticChecks.Accept",mode:"each" end record
  ] end type end module`;
  await writeFile(join(root,"spec/static.uv"),spec("*.large","budget","fixture.bounded"));
  await writeFile(join(root,"spec/sibling.uv"),spec("independent.txt","sibling","fixture.sibling"));
  const material = [join(root,"a.large"),join(root,"b.large")];
  for (const path of material) await writeFile(path,"x".repeat(20));
  await writeFile(join(root,"independent.txt"),"independent");
  const readFile = fs.readFile, open = fs.open;
  const readMock = t.mock.method(fs,"readFile",(...args: Parameters<typeof readFile>) => {
    assert.ok(!material.includes(String(args[0])),"Oversized material was read");
    return Reflect.apply(readFile,fs,args);
  });
  const openMock = t.mock.method(fs,"open",(...args: Parameters<typeof open>) => {
    assert.ok(!material.includes(String(args[0])),"Oversized material was opened");
    return Reflect.apply(open,fs,args);
  });
  syncBuiltinESMExports();
  try {
    const plan = () => buildVerificationPlan({projectRoot:root});
    assert.equal((await readVerificationState(await plan()))[0].freshness,"not-run");
    const [budget] = await executeVerificationPlan({plan});
    assert.deepEqual([budget.result?.verdict,budget.result?.reason],["inconclusive","Over aggregate budget"]);
    const siblingPlan = () => buildVerificationPlan({projectRoot:root,staticEntry:"spec/sibling.uv"});
    const [sibling] = await executeVerificationPlan({plan:siblingPlan});
    assert.equal(sibling.result?.verdict,"passed");
    assert.deepEqual(await readVerificationState(await plan()),[budget]);
  } finally { readMock.mock.restore(); openMock.mock.restore(); syncBuiltinESMExports(); }
});
