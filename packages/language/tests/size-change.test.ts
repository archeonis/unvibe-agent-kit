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

type Relation = 0 | 1 | 2; // absent, non-increasing, strictly decreasing
// A source family, a target family, and one origin code per target argument.
// 0/1 carry x/y, 2/3 carry a strict child of x/y, and 4 carries no origin.
type Call = readonly [from: number, to: number, arguments: readonly [number, number]];

function matrixOracle(families: number, calls: readonly Call[]): boolean {
  // Dense relation matrices and an all-pairs fixed point. Unlike formation, the
  // oracle does not walk lexical origins or extend a path by a single suffix.
  const matrices = Array.from({length: families}, () => Array.from({length: families}, () => new Map<string, Relation[]>()));
  const insert = (from: number, to: number, matrix: Relation[]) => {
    const key = matrix.join("");
    const cell = matrices[from][to];
    if (cell.has(key)) return false;
    cell.set(key, matrix);
    return true;
  };
  const multiply = (a: readonly Relation[], b: readonly Relation[]): Relation[] =>
    Array.from({length: 4}, (_, position) => {
      const row = Math.floor(position / 2), column = position % 2;
      let best: Relation = 0;
      for (let k = 0; k < 2; k++) {
        const left = a[2 * row + k], right = b[2 * k + column];
        if (left && right) best = left === 2 || right === 2 || best === 2 ? 2 : 1;
      }
      return best;
    });
  for (const [from, to, sources] of calls) {
    const matrix: Relation[] = [0, 0, 0, 0];
    sources.forEach((source, target) => { if (source < 4) matrix[2 * (source % 2) + target] = source < 2 ? 1 : 2; });
    insert(from, to, matrix);
  }
  let changed: boolean;
  do {
    changed = false;
    for (let from = 0; from < families; from++) for (let via = 0; via < families; via++) for (let to = 0; to < families; to++) {
      for (const a of [...matrices[from][via].values()]) for (const b of [...matrices[via][to].values()]) {
        if (insert(from, to, multiply(a, b))) changed = true;
      }
    }
  } while (changed);
  return matrices.every((row, id) => [...row[id].values()].every((matrix) =>
    multiply(matrix, matrix).join("") !== matrix.join("") || matrix[0] === 2 || matrix[3] === 2));
}

test("recursion/dense-matrix-oracle", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-size-change-oracle-"));
  t.after(() => rm(projectRoot, {recursive:true, force:true}));
  const specification = "graph.uv";
  const outcomes = new Set<boolean>();
  const arguments_ = fc.tuple(fc.nat(4), fc.nat(4));
  const model = fc.array(fc.record({ ring: arguments_, extra: fc.array(fc.tuple(fc.nat(2), arguments_), { maxLength: 2 }) }), { minLength: 1, maxLength: 3 });
  await fc.assert(fc.asyncProperty(model, async (nodes) => {
    const calls: Call[] = nodes.flatMap(({ring,extra}, from) => [[from,(from+1)%nodes.length,ring],
      ...extra.map(([target,args]) => [from,target%nodes.length,args] as const)] as Call[]);
    const expected = matrixOracle(nodes.length, calls);
    outcomes.add(expected);
    const actualSources = ["x", "y", "a", "b", 'Variant("End",unit)'];
    const definitions = nodes.map((_, from) => {
      const targets = calls.filter(([source]) => source === from).map(([,to,args]) => `1+F${to}(${args.map((i)=>actualSources[i]).join(",")})`);
      const choice = targets.reduceRight((alternative, branch) => `if true=true then ${branch} else ${alternative}`);
      return `type F${from}(x:Chain,y:Chain):point Int = match x case End then 0 end case case Next(a) then
        match y case End then 0 end case case Next(b) then ${choice} end case end match end case end match end type`;
    });
    await writeFile(join(projectRoot,specification), `module G
      type Chain = recursive X . sum End:Unit, Next:X end sum end type
      ${definitions.join("\n")}
    end module`);
    const spec = await loadSpecification({projectRoot,specification});
    const result = compileDeclaration(spec, '["G","F0"]');
    assert.equal(result.kind, expected ? "formed" : "invalid-model");
    if (result.kind === "invalid-model") assert.match(result.reason, /idempotent size-change graph/);
  }), {numRuns: 55, seed: 0x1841, examples: [
    [[{ring:[2,1],extra:[[0,[0,3]]]}]],
    [[{ring:[1,0],extra:[]}, {ring:[1,0],extra:[[1,[0,1]]]}]],
  ]});
  assert.deepEqual(outcomes, new Set([true,false]));
});
