import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import fc from "fast-check";
import { compileDeclaration, loadSpecification, unit, variantPoint } from "@archeonis/unvibe-language";

test("size-change: generated permuting calls agree with independent descent and evaluation", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-size-change-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const specification = "main.uv";
  const chain = (length: number) => {
    let value = variantPoint("End", unit);
    for (let i = 0; i < length; i++) value = variantPoint("Next", value);
    return value;
  };
  await fc.assert(fc.asyncProperty(fc.uniqueArray(fc.nat(4), { minLength: 2, maxLength: 5 }), fc.boolean(), fc.integer({ min: 1, max: 5 }), async (order, decrease, length) => {
    const permutation = order.map((n) => [...order].sort((a, b) => a - b).indexOf(n));
    const names = order.map((_, i) => `x${i}`);
    const parameters = names.map((name) => `${name}:Chain`).join(",");
    const call = permutation.map((i) => i === 0 && decrease ? "tail" : names[i]).join(",");
    await writeFile(join(projectRoot, specification), `module M
      type Chain = recursive X . sum End:Unit, Next:X end sum end type
      type A(${parameters}):point Int = B(${names.join(",")}) end type
      type B(${parameters}):point Int = match x0 case End then 0 end case case Next(tail) then 1+A(${call}) end case end match end type
      type Budget(x:Chain):point Int = match x case End then 0 end case case Next(tail) then 1+Budget(tail) end case end match end type
    end module`);
    const spec = await loadSpecification({ projectRoot, specification });
    const program = compileDeclaration(spec, '["M","A"]');
    if (!decrease) { assert.equal(program.kind, "invalid-model"); return; }
    assert.equal(program.kind, "formed");
    let tuple = names.map(() => length), steps = 0;
    while (tuple[0] > 0) {
      steps++;
      const smaller = [tuple[0] - 1, ...tuple.slice(1)];
      tuple = permutation.map((i) => smaller[i]);
      assert.ok(steps <= length * names.length);
    }
    assert.deepEqual(program.point(names.map(() => chain(length))), { kind: "point", value: BigInt(steps) });
    const budget = compileDeclaration(spec, '["M","Budget"]');
    assert.equal(budget.kind, "formed");
    assert.equal(budget.point([chain(300)]).kind, "exhausted");
  }), {numRuns: 20});
});

test("recursion-budgets: independent decreasing threads and bounded graph identity", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-descent-threads-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const specification = "main.uv";
  await writeFile(join(projectRoot, specification), `module M
    type Chain = recursive X . sum End:Unit, Next:X end sum end type
    type Both(x:Chain,y:Chain,flip:Bool):point Int =
      if flip=true then match x case End then 0 end case case Next(a) then 1+Both(a,y,false) end case end match
      else match y case End then 0 end case case Next(b) then 1+Both(x,b,true) end case end match end type
    type Overflow(s:String) = Quote(recursive X . sum End:s, Next:X end sum)
      = Quote(recursive Y . sum Next:Y, End:s end sum) end type
    type Lost(x:Chain):point Int = Lost(Variant("End",unit)) end type
  end module`);
  const spec = await loadSpecification({ projectRoot, specification });
  const both = compileDeclaration(spec, '["M","Both"]'), overflow = compileDeclaration(spec, '["M","Overflow"]');
  assert.equal(both.kind, "formed"); assert.equal(overflow.kind, "formed");
  assert.equal(compileDeclaration(spec, '["M","Lost"]').kind, "invalid-model");
  const chain = (length: number) => {
    let value = variantPoint("End", unit);
    for (let i = 0; i < length; i++) value = variantPoint("Next", value);
    return value;
  };
  fc.assert(fc.property(fc.nat(8), fc.nat(8), (a, b) => {
    assert.deepEqual(both.point([chain(a), chain(b), true]), {kind: "point", value: BigInt(Math.min(2*a, 2*b+1))});
  }));
  assert.deepEqual(overflow.truth(["short"]), {kind: "truth", value: true});
  assert.equal(overflow.truth(["a".repeat(1_000_001)]).kind, "exhausted");
});
