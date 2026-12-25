import assert from "node:assert/strict";
import fs, { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pluginApiVersion } from "../../src/refinement/plugin-runtime.ts";
import { buildVerificationPlan, executeVerificationPlan, readVerificationState } from "@archeonis/unvibe-verification";

test("an observation's aggregate material limit is enforced before reading either selected file", async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-source-budget-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const pkg = join(root,"node_modules/observer-fixture");
  await mkdir(pkg,{recursive:true});
  await mkdir(join(root,"spec"));
  await writeFile(join(pkg,"package.json"), '{"name":"observer-fixture","version":"1.0.0","exports":{"./unvibe-plugin.json":"./unvibe-plugin.json"}}');
  await writeFile(join(root,"package.json"),JSON.stringify({unvibe:{plugins:["observer-fixture"]}}));
  const manifest = {
    apiVersion: pluginApiVersion, entry:"observer.mjs",
    capabilities:[
      {kind:"observation",id:"fixture.bounded",type:"Facts.BoundedRow",subjectByteLimit:32},
      {kind:"observation",id:"fixture.sibling",type:"Facts.Row"},
    ],
  };
  const writeManifest = (apiVersion: number) => writeFile(join(pkg,"unvibe-plugin.json"), JSON.stringify({ ...manifest, apiVersion }));
  await writeManifest(3);
  await writeFile(join(root,"spec/facts.uv"),"module Facts provides Row BoundedRow end provides type Row = Int end type type BoundedRow = Int end type end module");
  await writeFile(join(pkg,"observer.mjs"), `export default { run({kind, request: {capability,sourceDigests}, host}) {
    if (capability === "fixture.sibling") {
      const row = host.recordValue({items: host.listValue([1n])});
      const fields = host.readRecord(host.decodeValue(host.encodeValue(row)));
      const [value] = host.readList(fields.items);
      if (Object.keys(row).length || row.fields !== undefined) throw new Error("Value handle exposed core representation");
      return {kind,batch:{status:"complete",rows:[{value:host.encodeValue(value)}]}};
    }
    if (Object.values(sourceDigests).length !== 2 || Object.values(sourceDigests).some((value) => !value.startsWith("oversized:"))) {
      throw new Error("Missing budget observation");
    }
    return {kind,batch:{status:"incomplete",reason:"Over aggregate budget"}};
  }};`);
  for (const [glob,id,observation] of [["*.large","budget","Facts.BoundedRow"],["independent.txt","sibling","Facts.Row"]]) {
    await writeFile(join(root,`spec/${id}.uv`),`import "./facts.uv"
module ${id} requires Facts.* end requires
  type Accept(row: ${observation}) = row = 1 end type
  type Scope:point product kind:String,sources:String end product = record kind:"each",sources:"${glob}" end record end type
  refinement Check abstract predicate ${id}.Accept end abstract observation ${observation} scope ${id}.Scope end refinement
end module`);
  }
  await assert.rejects(() => buildVerificationPlan({projectRoot:root}), /Incompatible plugin API.*expected 4/);
  await writeManifest(pluginApiVersion);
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
    const inventory = await plan();
    const [first,second] = inventory.obligations.map((obligation)=>obligation.verifiers[0].id);
    const [budget] = await executeVerificationPlan({plan,checkIds:[first]});
    assert.deepEqual([budget.result?.verdict,budget.result?.reason],["inconclusive","Over aggregate budget"]);
    const sibling = (await executeVerificationPlan({plan,checkIds:[second]})).find(({id})=>id === second);
    assert.ok(sibling);
    assert.equal(sibling.result?.verdict,"passed");
    assert.deepEqual(await readVerificationState(await plan()),[budget,sibling]);
  } finally { readMock.mock.restore(); openMock.mock.restore(); syncBuiltinESMExports(); }
});
