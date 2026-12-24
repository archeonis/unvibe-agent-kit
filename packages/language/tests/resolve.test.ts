import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { findDeclaration, loadSpecification, selectDeclaration, SpecificationSyntaxError } from "@archeonis/unvibe-language";

async function fixture(t: TestContext, files: Record<string, string>) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-link-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  for (const [path, source] of Object.entries(files)) await writeFile(join(projectRoot, path), source);
  return { projectRoot, load: (specification: string | string[] = "main.uv", moduleSources?: ReadonlyMap<string, string>) =>
    loadSpecification({ projectRoot, specification, moduleSources }) };
}
const provider = `module Provider provides Public end provides
  type Public = Hidden end type type Hidden = Int end type end module`;

test("link a required public declaration and preserve entry visibility", async (t) => {
  const { load } = await fixture(t, {
    "provider.uv": provider,
    "main.uv": 'import Provider.* module Main requires Provider.* end requires type T = Public end type end module',
    "other.uv": "module Other type T = Int end type end module",
  });
  await assert.rejects(load(["main.uv", "provider.uv"]), /explicit module-source mapping/);
  await assert.rejects(load("main.uv", new Map([["Provider", "other.uv"]])), /does not declare module/);
  const spec = await load(["other.uv", "main.uv"], new Map([["Provider", "provider.uv"]]));
  assert.equal(selectDeclaration(spec, ["Provider", "Public"], "main.uv").target.id, '["Provider","Public"]');
  assert.ok(spec.references.some(({ targetId, segments }) => targetId === '["Provider","Public"]' && segments.length === 1));
  assert.equal(selectDeclaration(spec, { module: ["Provider"] }, "main.uv").target.kind, "module");
  assert.throws(() => selectDeclaration(spec, { module: ["Provider"] }, "other.uv"), /import closure/);
  assert.throws(() => selectDeclaration(spec, ["Provider", "Hidden"], "main.uv"), /not visible/);
  assert.throws(() => selectDeclaration(spec, "T"), /explicit entry/);
});

test("reject invalid module contracts, unresolved names and ambiguous imports", async (t) => {
  const { load, projectRoot } = await fixture(t, { "provider.uv": provider,
    "other.uv": "module Other provides Public end provides type Public = String end type end module" });
  for (const [source, expected] of [
    ['import "./provider.uv" module M type T = Provider.Public end type end module', /Missing explicit requires/],
    ['import "./provider.uv" module M requires Provider.Hidden end requires end module', /private/],
    ['import "./provider.uv" module M requires Provider.Unknown end requires end module', /Unknown declaration/],
    ['module M provides Absent end provides end module', /Unknown declaration/],
    ['module M type T = Int end type type T: point Int = 0 end type end module', /Duplicate declaration/],
    ['module M end module module M end module', /Duplicate module/],
    ['module M type T = Missing end type end module', /Unknown name/],
    ['module M type T = y.field end type end module', /Unknown name/],
    ['import "./provider.uv" import "./other.uv" module M requires Provider.* Other.* end requires type Public = Int end type type T = Public end type end module', /Ambiguous name/],
  ] as const) {
    await writeFile(join(projectRoot, "main.uv"), source);
    await assert.rejects(load(), expected);
  }
});

test("link scoped names in dependent declarations, comprehensions, matches and refinements", async (t) => {
  const { load } = await fixture(t, { "main.uv": `module M
    type Pair = product T:U₀, value:El(T) end product end type
    type Items = sum Empty:Unit, Some:Int end sum end type
    type Values(xs:List(Items)): point List(Int) = collect list Some(x) matches xs yield x end collect end type
    type P(n:Int) = let bound=n+1 in forall x in [n], y in [x] where y<bound end forall end type
    type Extract(x:Items): point Int = match x case Some(value) then value end case case Empty(u) then 0 end case end match end type
    type R(concrete:Int, abstract:Int) = concrete=abstract end type
    end module` });
  const spec = await load();
  assert.equal(findDeclaration(spec, "R").kind, "type");
  assert.ok(spec.references.some(({ targetId }) => targetId === '["M","Items"]'));
});

test("reject a module cycle even though file discovery terminates", async (t) => {
  const { load } = await fixture(t, {
    "main.uv": 'import "./b.uv" module A requires B.* end requires end module',
    "b.uv": 'import "./main.uv" module B requires A.* end requires end module',
  });
  await assert.rejects(load(), /Module dependency cycle/);
});

test("contain paths and prefer syntax errors over missing imports in a traced load", async (t) => {
  const { load, projectRoot } = await fixture(t, {
    "main.uv": 'import "./missing.uv" import "./broken.uv" module M end module',
    "broken.uv": "module Broken",
  });
  await assert.rejects(load(), /Cannot locate specification/);
  const attempted: string[] = [];
  await assert.rejects(loadSpecification({ projectRoot, specification: "main.uv", onFile: (path) => { attempted.push(path); } }), SpecificationSyntaxError);
  assert.deepEqual(attempted, ["main.uv", "missing.uv", "broken.uv"]);
  await assert.rejects(load("../outside.uv"), /escapes project root/);
  await assert.rejects(load("old.unvibe"), /must use the .uv extension/);
  if (process.platform !== "win32") {
    const outside = await fixture(t, { "main.uv": "module Outside end module" });
    await symlink(outside.projectRoot, join(projectRoot, "outside"));
    await assert.rejects(load("outside/main.uv"), /escapes project root/);
  }
});

test("use canonical editor buffers for entries and imports without widening filesystem access", async (t) => {
  const { projectRoot } = await fixture(t, {
    "main.uv": "module Disk end module",
    "provider.uv": provider,
  });
  const entry = 'import "./provider.uv" module Editor requires Provider.EditorType end requires end module';
  const imported = "module Provider provides EditorType end provides type EditorType = Int end type end module";
  const sourceOverrides = new Map([["main.uv", entry], ["provider.uv", imported]]);
  const load = (specification = "main.uv") => loadSpecification({ projectRoot, specification, sourceOverrides });
  assert.deepEqual((await load()).files.map(({ sourceText }) => sourceText), [entry, imported]);
  sourceOverrides.set("provider.uv", "");
  await assert.rejects(load(), /Unknown declaration/u);
  sourceOverrides.delete("main.uv");
  assert.equal((await load()).files[0].sourceText, "module Disk end module");
  await mkdir(join(projectRoot, "directory.uv"));
  sourceOverrides.set("directory.uv", entry);
  await assert.rejects(load("directory.uv"), /Cannot read specification/u);
  if (process.platform !== "win32") {
    const outside = await fixture(t, { "main.uv": "module Outside end module" });
    await symlink(outside.projectRoot, join(projectRoot, "outside"));
    sourceOverrides.set("outside/main.uv", entry);
    await assert.rejects(load("outside/main.uv"), /escapes project root/u);
  }
});
