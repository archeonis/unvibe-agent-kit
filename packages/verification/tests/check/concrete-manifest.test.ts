import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readConcreteManifest } from "../../dist/refinement/concrete-manifest.js";

const manifest = {
  sut: { kind: "node", artifact: "../src/counter.mjs", symbol: "createCounter",
    readState: { method: "snapshot" }, commands: { Add: { method: "add", args: "payload" } } },
  carrier: { abstractStates: [0], concreteStates: [{ base: 0 }], commands: [{ tag: "Add", payload: 1 }] },
  scope: { kind: "traces", maxSteps: 3 },
};

test("concrete manifest validates before touching its SUT or reference fields", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "uv-concrete-manifest-"));
  t.after(() => rm(root, { recursive:true, force:true }));
  await mkdir(join(root,"spec"));
  await mkdir(join(root,"bindings"));
  const file = join(root,"bindings/counter.concrete.json");
  const load = () => readConcreteManifest(root,"spec/counter.uv","../bindings/counter.concrete.json");
  await writeFile(file,JSON.stringify({ ...manifest, sut:{ ...manifest.sut, artifact:"../../missing.mjs", symbol:12 },
    carrier:{ declaration:"Missing.Reference" } }));
  await assert.rejects(load,/schema.*\/sut\/symbol/u);
  await writeFile(file,JSON.stringify({ ...manifest, $schema:"https://fixture.invalid/untrusted.json" }));
  await assert.rejects(load,/schema.*\/\$schema/u);
  await writeFile(file,JSON.stringify({ ...manifest, sut:{ ...manifest.sut, ignored:true } }));
  await assert.rejects(load,/schema.*\/sut\/ignored/u);
  await writeFile(file,JSON.stringify(manifest).replace('"symbol":"createCounter"','"symbol":"first","symbol":"createCounter"'));
  await assert.rejects(load,/duplicate object keys/u);
  await writeFile(file,JSON.stringify({ ...manifest,
    carrier:{ ...manifest.carrier, abstractStates:[9007199254740992] } }));
  await assert.rejects(load,/Unsafe JSON number.*\/carrier\/abstractStates\/0/u);
  await writeFile(file,JSON.stringify(manifest).replace('"maxSteps":3','"maxSteps":3.0000000000000001'));
  await assert.rejects(load,/Unsafe JSON number.*\/scope\/maxSteps/u);
  await writeFile(file,JSON.stringify({ ...manifest, sut:{ ...manifest.sut, artifact:"../../missing.mjs" } }));
  await assert.rejects(load,/concrete artifact escapes the project/u);
  await mkdir(join(root,"src"));
  // Resolving a valid manifest must not import or execute the named module.
  await writeFile(join(root,"src/counter.mjs"),'throw new Error("module imported while resolving manifest");');
  await writeFile(file,JSON.stringify(manifest));
  const result=await load();
  assert.equal(result.file,"bindings/counter.concrete.json");
  assert.equal(result.artifact,"src/counter.mjs");
  assert.equal(result.data.sut.symbol,"createCounter");
});
