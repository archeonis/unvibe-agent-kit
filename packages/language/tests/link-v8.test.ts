import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { compileExecutable, createInterpreter, findDeclaration, loadSpecification, loadV8Specification } from "@archeonis/unvibe-language";

test("the bundled v8 candidate links all examples and stdlib files without enabling v7 evaluation", async () => {
  const projectRoot = fileURLToPath(new URL("../v8/", import.meta.url));
  const specification = (await Promise.all(["examples", "stdlib"].map(async (dir) =>
    (await readdir(join(projectRoot, dir))).filter((name) => name.endsWith(".uv8")).map((name) => `${dir}/${name}`)))).flat();
  const spec = await loadV8Specification({ projectRoot, specification });
  assert.equal(spec.revision, "v8");
  assert.equal(spec.files.length, 19);
  const target = findDeclaration(spec, ["Behavior", "LTS"], "stdlib/behavior.uv8");
  assert.ok(spec.references.some(({ targetId }) => targetId === target.id));
  assert.equal(compileExecutable(spec, target.id).kind, "unsupported");
  assert.equal(createInterpreter(spec).typeOf(target.id).kind, "unsupported");
});

test("v8 links qualified names and leaves ordered binders and field projections lexical", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-link-v8-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "base.uv8"), `module Base
  provides Value end provides
  type Value = Int end type
  type Hidden = Unit end type
end module`);
  const load = async (definition: string, requires = "requires Base.Value end requires") => {
    await writeFile(join(projectRoot, "main.uv8"), `import "base.uv8"\nmodule Demo\n${requires}\n${definition}\nend module`);
    return loadV8Specification({ projectRoot, specification: "main.uv8" });
  };
  const graph = await load(`type F(A:U₀, x:El(A)):Base.Value = let y = x in y end type
  type Box = product y: Restricted(Int, n => n = x), x: Int end product end type
  type P(r:Box):Int = r.x end type`);
  assert.ok(graph.references.some(({ segments }) => segments.join(".") === "Base.Value"));
  await assert.rejects(load("type F = Base.Hidden end type"), /private/);
  await assert.rejects(load("type F = Base.Value end type", ""), /Missing explicit requires/);
  await assert.rejects(load("type Value = Int end type type F = Value end type"), /Ambiguous name/);
  await assert.rejects(load("type F = record x:1, y:x end record end type"), /Unknown name/);
  await assert.rejects(load('type F = record x:1, "x":2 end record end type'), /Duplicate record field/);
  await assert.rejects(load('type F = sum X:Int, "X":Unit end sum end type'), /Duplicate sum case/);
  await assert.rejects(load('type F = product x:y, y:x end product end type'), /Cyclic product field dependency/);
  await assert.rejects(load('type F = product x:Int, "x":Unit end product end type'), /Duplicate product field/);
  await load('type F = product x:Restricted(Int, x => x = 1) end product end type');
  await assert.rejects(load('type F(p:Int) = match p case X then Unit end case case "X" then Never end case end match end type'), /Duplicate match case/);
  await assert.rejects(load("type F = Missing(1) end type"), /Unknown name/);
  await assert.rejects(load("type Quote = Int end type"), /Reserved Core name/);
  await assert.rejects(loadSpecification({ projectRoot, specification: "main.uv8" }), /\.uv extension/);
  await writeFile(join(projectRoot, "main.uv8"), 'import "base.uv"\nmodule Demo end module');
  await assert.rejects(loadV8Specification({ projectRoot, specification: "main.uv8" }), /\.uv8 extension/);
});
