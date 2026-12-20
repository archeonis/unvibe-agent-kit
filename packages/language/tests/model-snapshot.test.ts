import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { loadModel, resolveModelDescriptor } from "@archeonis/unvibe-language";

const main = { id: "main.uv", text: `import Support.*
module Main requires Support.Base end requires
  type Add(n:Int):point Int = let n=n+Support.Base in n end type
  type Unproved:Int = "not an int" end type
end module` };
const support = { id: "lib/support.uv", text: `module Support provides Base end provides type Base = 2 end type end module` };

test("resolver-parity and snapshot-immutability", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-model-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await mkdir(join(projectRoot, "lib"));
  await writeFile(join(projectRoot, main.id), main.text);
  await writeFile(join(projectRoot, support.id), support.text);
  const reads: string[] = [];
  const resolver = {
    async byPath(from: string, path: string) { reads.push(`${from}:${path}`); return undefined; },
    async byModule(module: string) { reads.push(module); return module === "Support" ? [support] : []; },
  };
  const entry = { ...main };
  const memory = await loadModel({ roots: [entry], resolver });
  const disk = await loadModel({ projectRoot, specification: main.id, moduleSources: new Map([["Support", support.id]]) });
  assert.equal(memory.status, "loaded"); assert.equal(disk.status, "loaded");
  assert.equal(memory.model.digest, disk.model.digest);
  assert.deepEqual(reads, ["Support"]);
  entry.text = "module Changed end module";
  assert.equal(memory.model.sources.find(({ id }) => id === main.id)?.text, main.text);
  assert.throws(() => Object.assign(memory.model.specification.files[0].ast.modules[0].name, { name: "Mutation" }), TypeError);
  const scopes = memory.model.specification.lexicalReferences.filter(({ span }) => span.file === main.id);
  assert.equal(new Set(scopes.map(({ bindingId }) => bindingId)).size, 2);
  assert.ok(memory.obligations.some(({ declarationId, kind }) => declarationId === '["Main","Unproved"]' && kind === "inclusion"));
  const ref = { model: memory.model.digest, symbol: { module: "Main", name: "Add" }, arguments: [3n] };
  const handle = resolveModelDescriptor(memory.model, ref);
  assert.deepEqual(handle.point(), { kind: "point", value: 5n });
  assert.equal(handle.quote().kind, "point");
  const changed = await loadModel({ roots: [main], resolver: { ...resolver, byModule: async () => [{ ...support, text: support.text.replace("= 2", "= 7") }] } });
  assert.equal(changed.status, "loaded"); assert.notEqual(changed.model.digest, disk.model.digest);
  assert.throws(() => resolveModelDescriptor(changed.model, ref), /model digest/);
});

test("formation-only-load and explicit resolver failures", async () => {
  const unavailable = { byPath: async () => undefined, byModule: async () => [] };
  assert.equal((await loadModel({ roots: [main], resolver: unavailable })).status, "incomplete");
  assert.equal((await loadModel({ roots: [main], resolver: { ...unavailable, byModule: async () => { throw new Error("offline"); } } })).status, "execution-fault");
  assert.equal((await loadModel({ roots: [main], resolver: { ...unavailable, byModule: async () => [{ ...support, digest: "unverified" }] } })).status, "invalid");
  assert.equal((await loadModel({ roots: [main, { ...main, text: "module Wrong end module" }], resolver: { ...unavailable, byModule: async () => [support] } })).status, "invalid");
  assert.equal((await loadModel({ roots: [main], resolver: { ...unavailable, byModule: async () => [support, {...support, id: "alternate.uv"}] } })).status, "invalid");
  assert.equal((await loadModel({ roots: [{ id: "main.uv", text: "module M type Bad = true+1 end type end module" }], resolver: unavailable })).status, "invalid");
  assert.equal((await loadModel({ roots: [{ id: "main.uv", text: 'import "../secret.uv" module M end module' }], resolver: {
    ...unavailable, byPath: async () => { throw new Error("must not be called"); },
  } })).status, "invalid");
  const calls: string[] = [];
  const resolved = await loadModel({ roots: [{ id: "main.uv", text: 'import "./support.uv" module M requires Support.Base end requires type T=Support.Base end type end module' }],
    resolver: { ...unavailable, byPath: async (from, path) => { calls.push(`${from}:${path}`); return support; } } });
  assert.equal(resolved.status, "loaded");
  assert.deepEqual(calls, ["main.uv:./support.uv"]);
});
