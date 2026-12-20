import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import fc from "fast-check";
import { compileV8Declaration, findDeclaration, loadSpecification, unit } from "@archeonis/unvibe-language";

async function compile(t: TestContext, source: string) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-v8-semantics-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "main.uv"), `module Demo\n${source}\nend module`);
  const spec = await loadSpecification({ projectRoot, specification: "main.uv" });
  return (name: string) => compileV8Declaration(spec, findDeclaration(spec, name).id);
}

test("v8 formation distinguishes points, domains and truth before execution", async (t) => {
  const prepare = await compile(t, `type Wrong : Int = Int end type
  type InvalidDeadBranch : Int = if Unit then 1 else Bool + 1 end type
  type BoolCondition : Int = if true then 1 else 0 end type
  type Distinct = Null != null end type
  type Unknown = Quote(Int) end type`);
  for (const name of ["Wrong", "InvalidDeadBranch", "BoolCondition"]) assert.equal(prepare(name).kind, "invalid-model");
  const equality = prepare("Distinct");
  assert.equal(equality.kind, "formed");
  assert.deepEqual(equality.truth([]), { kind: "truth", value: false });
  assert.equal(prepare("Unknown").kind, "unsupported");
});

test("v8 point contracts check dependent admission and actual result membership independently", async (t) => {
  const prepare = await compile(t, `type Above(n:Int) = Restricted(Int, x => x > n) end type
  type Add(n:Int,x:Above(n)):Above(x) = let increment = 1 in x + increment end type
  type Wrong(n:Int):Above(n) = n end type
  type IsUnit : Unit = unit end type`);
  const add = prepare("Add");
  assert.equal(add.kind, "formed");
  assert.deepEqual(add.admits([5n, 6n]), { kind: "admission", admitted: true });
  assert.deepEqual(add.admits([5n, 5n]), { kind: "admission", admitted: false });
  assert.deepEqual(add.accepts([5n, 6n], 6n), { kind: "membership", member: false });
  assert.deepEqual(add.point([5n, 6n]), { kind: "point", value: 7n });
  const wrong = prepare("Wrong");
  assert.equal(wrong.kind, "formed");
  assert.deepEqual(wrong.point([1n]), { kind: "point", value: 1n });
  assert.deepEqual(wrong.accepts([1n], 1n), { kind: "membership", member: false });
  const one = prepare("IsUnit");
  assert.equal(one.kind, "formed");
  assert.deepEqual(one.point([]), { kind: "point", value: unit });
});

test("v8 logic observes Unit-bounded restrictions, never Boolean data", async (t) => {
  const prepare = await compile(t, `type Claim(n:Int) = Restricted(Unit, x => n > 0) end type
  type Formula(n:Int) = Claim(n) and not Never end type
  type Data = false end type`);
  const formula = prepare("Formula");
  assert.equal(formula.kind, "formed");
  assert.deepEqual(formula.truth([1n]), { kind: "truth", value: true });
  assert.deepEqual(formula.truth([0n]), { kind: "truth", value: false });
  const data = prepare("Data");
  assert.equal(data.kind, "formed");
  assert.equal(data.truth([]).kind, "invalid-model");
});


test("scalar formation and evaluation use the AST and linked identities without concrete syntax", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-ast-evaluate-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "base.uv"), `module Base
    provides Twice end provides
    type Twice(x:Int):Int = x * 2 end type
  end module`);
  await writeFile(join(projectRoot, "main.uv"), `import "base.uv"
  module Demo requires Base.Twice end requires
    type Compute(x:Int, y:Int):Int = let tmp = Base.Twice(x) in tmp - y - x * 3 end type
    type Test(x:Int, y:Int) = x > y and not (x = 0) implies y <= 10 end type
  end module`);
  const spec = await loadSpecification({ projectRoot, specification: "main.uv" });
  const astOnly = { ...spec, files: spec.files.map((file) => ({ ...file, declarations: [],
    get syntax(): never { throw new Error("runtime must not inspect concrete syntax"); },
  })) };
  const compute = compileV8Declaration(astOnly, findDeclaration(spec, "Compute").id);
  const checkTruth = compileV8Declaration(astOnly, findDeclaration(spec, "Test").id);
  assert.equal(compute.kind, "formed");
  assert.equal(checkTruth.kind, "formed");
  fc.assert(fc.property(fc.bigInt({ min: -100n, max: 100n }), fc.bigInt({ min: -100n, max: 100n }), (x, y) => {
    assert.deepEqual(compute.point([x, y]), { kind: "point", value: -x - y });
    assert.deepEqual(checkTruth.truth([x, y]), { kind: "truth", value: !(x > y && x !== 0n) || y <= 10n });
  }));
});
