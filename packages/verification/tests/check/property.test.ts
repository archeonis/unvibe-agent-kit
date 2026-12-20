import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test, type TestContext } from "node:test";
import { createAutoWorkflow, OracleError, scaffoldPropertyTest, variantPoint, type VariantPoint } from "@archeonis/unvibe-verification";
import { propertyTest } from "@archeonis/unvibe-verification/property";

const source = `module Counter
  type Next(n:Int): point Int = n + 1 end type
  type Dependent(lo:Int, x:Restricted(Int, n => n >= lo)): point Int = x - lo end type
  type Broken(n:Int): point Restricted(Int, x => x > n) = n end type
  type Empty(n:Restricted(Int, x => x < 0 and x >= 0)): point Int = n end type
  type Add(a:Set(Int), x:Int): point Set(Int) = a union set[x] end type
  type State = product n:Int, meta:product ready:Bool end product end product end type
  type Move(x:State): point State = record n:x.n + 1, meta:x.meta end record end type
  type Edge = product source:Int, target:Int end product end type
  type Reverse(xs:Set(Edge)): point Set(Edge) = collect set e in xs yield record source:e.target, target:e.source end record end collect end type
  type Updated(xs:Map(Int,Int)): point Map(Int,Int) = collect map e in entries(xs) yield e.key -> e.value+1 end collect end type
  type MoveKind = sum Keep:Unit, Replace:Int end sum end type
  type Advance(move:MoveKind): point MoveKind = match move case Keep(x) then Variant("Keep",x) end case case Replace(n) then Variant("Replace",n+1) end case end match end type
  type NonScalar(x:recursive X . Restricted(List(X), xs => Unit)): point Int = cardinality(x) end type
end module`;

async function project(t: TestContext) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-property-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await mkdir(join(projectRoot, "spec"));
  await writeFile(join(projectRoot, "spec/counter.uv"), source);
  return { projectRoot, specification: "spec/counter.uv", runs: 40, seed: 56 };
}

test("fast-check executes point contracts only on admitted dependent tuples", async (t) => {
  const config = await project(t);
  let calls = 0;
  await propertyTest({ ...config, declaration: "Counter.Dependent", numbers: true, implementation(lo: number, x: number) {
    calls++;
    assert.ok(x >= lo);
    return x - lo;
  } });
  assert.equal(calls, config.runs);
  await assert.rejects(propertyTest({ ...config, declaration: "Counter.Next", implementation: (n: bigint) => n }),
    (error) => error instanceof assert.AssertionError && /n = 0.*differs.*specification/.test(error.message));
});

test("unavailable oracle judgments never count as a conformance violation or success", async (t) => {
  const config = await project(t);
  for (const [declaration, implementation] of [
    ["Counter.Broken", () => assert.fail("must not execute an implementation for an inconsistent specification")],
    ["Counter.Empty", () => assert.fail("no sample is admitted")],
    ["Counter.NonScalar", () => assert.fail("unsupported declaration")],
    ["Counter.Next", () => new Date()],
  ] as const) await assert.rejects(propertyTest({ ...config, declaration, implementation }), OracleError);
});

test("scaffolded property tests attach artifact evidence via annotations", async (t) => {
  const { projectRoot } = await project(t);
  await writeFile(join(projectRoot, "counter.ts"), "export const next = (n: number) => n + 1;");
  const options = { projectRoot, declaration: "Counter.Next", implementation: "counter.ts#next", numbers: true } as const;
  const { path, source: generated } = await scaffoldPropertyTest(options);
  assert.match(generated, /@unvibe-verifies Counter.Next/);
  assert.match(generated, /spec\/counter.uv/);
  await assert.rejects(scaffoldPropertyTest(options), /already exists/);
  await assert.rejects(scaffoldPropertyTest({ ...options, declaration: "Counter.NonScalar" }), /unsupported/);
  const inventory = await (await createAutoWorkflow({ projectRoot })).inventory();
  assert.ok(inventory[0].obligations.some(({ id, bindings }) => id === 'conformance:["Counter","Next"]' && bindings[0]?.files.includes(path)));
});


test("collection property cases use structural equality and encode Set arguments for the implementation", async (t) => {
  const config = await project(t);
  await propertyTest({ ...config, declaration: "Counter.Add", implementation: (a: Set<bigint>, x: bigint) => {
    assert.ok(a instanceof Set);
    return new Set([x, ...a]);
  } });
  await assert.rejects(propertyTest({ ...config, declaration: "Counter.Add", implementation: (a: Set<bigint>) => a }), assert.AssertionError);
});


test("record properties generate plain nested objects and compare exact points", async (t) => {
  const config = await project(t);
  type State = { n: number; meta: { ready: boolean } };
  await propertyTest({ ...config, declaration: "Counter.Move", numbers: true, implementation: (state: State) => ({ meta: state.meta, n: state.n + 1 }) });
  await assert.rejects(propertyTest({ ...config, declaration: "Counter.Move", numbers: true,
    implementation: (state: State) => ({ ...state, n: state.n + 1, extra: true }) }), assert.AssertionError);
});


test("property tests generate and decode sets of records by structural identity", async (t) => {
  const config = await project(t);
  type Edge = { source: bigint; target: bigint };
  await propertyTest({ ...config, declaration: "Counter.Reverse", implementation: (edges: Set<Edge>) => {
    const pairs = [...edges].map(({ source, target }) => ({ source: target, target: source }));
    return new Set([...pairs, ...pairs.map((edge) => ({ ...edge }))]);
  } });
  await assert.rejects(propertyTest({ ...config, declaration: "Counter.Reverse", implementation: (edges: Set<Edge>) => edges }), assert.AssertionError);
});


test("property cases cross the host boundary as maps and explicit variant points", async (t) => {
  const config = await project(t);
  await propertyTest({ ...config, declaration: "Counter.Updated", numbers: true, implementation: (source: Map<number, number>) =>
    new Map([...source].reverse().map(([key, value]) => [key, value + 1])) });
  await propertyTest({ ...config, declaration: "Counter.Advance", implementation: (move: VariantPoint) =>
    move.tag === "Keep" ? move : variantPoint("Replace", (move.payload as bigint) + 1n) });
  await assert.rejects(propertyTest({ ...config, declaration: "Counter.Advance", implementation: (move: VariantPoint) => move }), assert.AssertionError);
});
