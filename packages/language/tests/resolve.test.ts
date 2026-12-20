import assert from "node:assert/strict";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { findDeclaration, loadSpecification, selectDeclaration, SpecificationSyntaxError } from "@archeonis/unvibe-language";

async function fixture(t: TestContext, files: Record<string, string>) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-link-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  for (const [path, source] of Object.entries(files)) await writeFile(join(projectRoot, path), source);
  return { projectRoot, load: (specification: string | string[] = "main.uv8", moduleSources?: ReadonlyMap<string, string>) =>
    loadSpecification({ projectRoot, specification, moduleSources }) };
}
const provider = `module Provider provides Public end provides
  type Public = Hidden end type type Hidden = Int end type end module`;

test("link a required public declaration and preserve entry visibility", async (t) => {
  const { load } = await fixture(t, {
    "provider.uv8": provider,
    "main.uv8": 'import Provider.* module Main requires Provider.* end requires type T = Public end type end module',
    "other.uv8": "module Other type T = Int end type end module",
  });
  await assert.rejects(load(["main.uv8", "provider.uv8"]), /explicit module-source mapping/);
  await assert.rejects(load("main.uv8", new Map([["Provider", "other.uv8"]])), /does not declare module/);
  const spec = await load(["other.uv8", "main.uv8"], new Map([["Provider", "provider.uv8"]]));
  assert.equal(selectDeclaration(spec, ["Provider", "Public"], "main.uv8").target.id, '["Provider","Public"]');
  assert.ok(spec.references.some(({ targetId, segments }) => targetId === '["Provider","Public"]' && segments.length === 1));
  assert.equal(selectDeclaration(spec, { module: ["Provider"] }, "main.uv8").target.kind, "module");
  assert.throws(() => selectDeclaration(spec, { module: ["Provider"] }, "other.uv8"), /import closure/);
  assert.throws(() => selectDeclaration(spec, ["Provider", "Hidden"], "main.uv8"), /not visible/);
  assert.throws(() => selectDeclaration(spec, "T"), /explicit entry/);
});

test("reject invalid module contracts, unresolved names and ambiguous imports", async (t) => {
  const { load, projectRoot } = await fixture(t, { "provider.uv8": provider,
    "other.uv8": "module Other provides Public end provides type Public = String end type end module" });
  for (const [source, expected] of [
    ['import "./provider.uv8" module M type T = Provider.Public end type end module', /Missing explicit requires/],
    ['import "./provider.uv8" module M requires Provider.Hidden end requires end module', /private/],
    ['import "./provider.uv8" module M requires Provider.Unknown end requires end module', /Unknown declaration/],
    ['module M provides Absent end provides end module', /Unknown declaration/],
    ['module M type T = Int end type type T:Int = 0 end type end module', /Duplicate declaration/],
    ['module M end module module M end module', /Duplicate module/],
    ['module M type T = Missing end type end module', /Unknown name/],
    ['module M type T = y.field end type end module', /Unknown name/],
    ['import "./provider.uv8" import "./other.uv8" module M requires Provider.* Other.* end requires type Public = Int end type type T = Public end type end module', /Ambiguous name/],
  ] as const) {
    await writeFile(join(projectRoot, "main.uv8"), source);
    await assert.rejects(load(), expected);
  }
});

test("link scoped names in dependent declarations, comprehensions, matches and refinements", async (t) => {
  const { load } = await fixture(t, { "main.uv8": `module M
    type Pair = product T:U₀, value:El(T) end product end type
    type Items = sum Empty:Unit, Some:Int end sum end type
    type Values(xs:List(Items)):List(Int) = collect list Some(x) matches xs yield x end collect end type
    type P(n:Int) = let bound=n+1 in forall x in [n], y in [x] where y<bound end forall end type
    type Extract(x:Items):Int = match x case Some(value) then value end case case Empty(u) then 0 end case end match end type
    type R(concrete:Int, abstract:Int) = concrete=abstract end type
    end module` });
  const spec = await load();
  assert.equal(findDeclaration(spec, "R").kind, "type");
  assert.ok(spec.references.some(({ targetId }) => targetId === '["M","Items"]'));
});

test("reject a module cycle even though file discovery terminates", async (t) => {
  const { load } = await fixture(t, {
    "main.uv8": 'import "./b.uv8" module A requires B.* end requires end module',
    "b.uv8": 'import "./main.uv8" module B requires A.* end requires end module',
  });
  await assert.rejects(load(), /Module dependency cycle/);
});

test("contain paths and prefer syntax errors over missing imports in a traced load", async (t) => {
  const { load, projectRoot } = await fixture(t, {
    "main.uv8": 'import "./missing.uv8" import "./broken.uv8" module M end module',
    "broken.uv8": "module Broken",
  });
  await assert.rejects(load(), /Cannot locate specification/);
  const attempted: string[] = [];
  await assert.rejects(loadSpecification({ projectRoot, specification: "main.uv8", onFile: (path) => { attempted.push(path); } }), SpecificationSyntaxError);
  assert.deepEqual(attempted, ["main.uv8", "missing.uv8", "broken.uv8"]);
  await assert.rejects(load("../outside.uv8"), /escapes project root/);
  await assert.rejects(load("old.unvibe"), /must use the .uv8 extension/);
  if (process.platform !== "win32") {
    const outside = await fixture(t, { "main.uv8": "module Outside end module" });
    await symlink(outside.projectRoot, join(projectRoot, "outside"));
    await assert.rejects(load("outside/main.uv8"), /escapes project root/);
  }
});
