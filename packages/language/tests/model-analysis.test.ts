import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import * as language from "@archeonis/unvibe-language";

async function sources(t: TestContext, entry: string, dependency?: string) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-analysis-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "main.uv"), entry);
  if (dependency) await writeFile(join(projectRoot, "dep.uv"), dependency);
  return {
    projectRoot,
    load: () => language.loadSpecification({ projectRoot, specification: "main.uv" }),
  };
}
const id = (name: string) => language.declarationId(["Main", name]);

test("an oracle carries deterministic loaded-source provenance and is rederived after an imported bound changes", async (t) => {
  const bound = (n: number) => `module Limits term max:Int = ${n} end term provides max end provides end module`;
  const fixture = await sources(t, `import "./dep.uv"\nmodule Main
    requires Limits.max end requires
    type Percentage = Restricted(Int, n => n >= 0 and n <= Limits.max) end type
    end module`, bound(100));
  const create = async () => {
    const result = language.createSpecificationOracle(await fixture.load(), id("Percentage"));
    assert.equal(result.kind, "ready");
    return result;
  };
  const before = await create();
  assert.deepEqual(before.provenance, (await create()).provenance);
  assert.equal(before.provenance.declarationId, id("Percentage"));
  assert.deepEqual(before.provenance.files.map(({ file }) => file), ["dep.uv", "main.uv"]);
  assert.equal(before.provenance.valueEncoding, "v7-scalars-js-1");
  assert.deepEqual(before.evaluate([100n]), { kind: "evaluated", value: true });
  const evidence = language.analyzeModel(before, [[-1n], [100n], [101n]], { maxCases: 2 });
  assert.equal(evidence.domainSize, 3);
  assert.equal(evidence.maxCases, 2);
  assert.equal(evidence.visited, 2);
  assert.equal(evidence.evaluated, 2);
  assert.equal(evidence.complete, false);
  assert.deepEqual(evidence.witness, [100n]);
  assert.deepEqual(evidence.counterexample, [-1n]);
  assert.equal(evidence.accepted, 1);
  assert.equal(evidence.rejected, 1);
  assert.equal(language.analyzeModel(before, [[0n]]).complete, true);

  await writeFile(join(fixture.projectRoot, "dep.uv"), bound(90));
  const after = await create();
  assert.notEqual(after.provenance.modelDigest, before.provenance.modelDigest);
  assert.equal(after.provenance.files[1].sourceDigest, before.provenance.files[1].sourceDigest);
  assert.deepEqual(after.evaluate([100n]), { kind: "evaluated", value: false });
});

test("qualified exported scalars resolve even when their module is named like a core primitive or intrinsic", async (t) => {
  const dependency = `module Int term maximum:Int = 4 end term provides maximum end provides end module
    module Restricted term minimum:Int = 0 end term provides minimum end provides end module`;
  const entry = `import "./dep.uv"\nmodule Main
    requires Int.maximum Restricted.minimum end requires
    type Band = Restricted(Int, x => x >= Restricted.minimum and x <= Int.maximum) end type
    end module`;
  const primitiveOnly = entry.replace(" Restricted.minimum end requires", " end requires")
    .replace("x >= Restricted.minimum and ", "");
  const fixture = await sources(t, primitiveOnly, dependency);
  const primitiveSpec = await fixture.load();
  const boundary = primitiveSpec.references.find(({ span, segments }) => span.start.line === 4 && segments.join(".") === "Int.maximum");
  assert.equal(boundary?.targetId, language.declarationId(["Int", "maximum"]));
  await writeFile(join(fixture.projectRoot, "main.uv"), entry);
  const spec = await fixture.load();
  const linked = spec.references.filter(({ span }) => span.file === "main.uv" && span.start.line === 4);
  assert.deepEqual(linked.map(({ segments, targetId }) => [segments, targetId]), [
    [["Restricted", "minimum"], language.declarationId(["Restricted", "minimum"])],
    [["Int", "maximum"], language.declarationId(["Int", "maximum"])],
  ]);
  const oracle = language.createSpecificationOracle(spec, id("Band"));
  assert.equal(oracle.kind, "ready");
  assert.deepEqual(oracle.evaluate([4n]), { kind: "evaluated", value: true });
  assert.deepEqual(oracle.evaluate([5n]), { kind: "evaluated", value: false });
  assert.deepEqual(oracle.evaluate([-1n]), { kind: "evaluated", value: false });
  await writeFile(join(fixture.projectRoot, "main.uv"), entry.replace("requires Int.maximum Restricted.minimum", "requires Restricted.minimum"));
  await assert.rejects(fixture.load(), /Missing explicit requires.*Int.*maximum/);
  for (const [head, member] of [["Int", "maximum"], ["Restricted", "minimum"], ["Limits", "maximum"]] as const) {
    const absent = await sources(t, `module Main
      type Band = Restricted(Int, x => x <= ${head}.${member}) end type
      end module`);
    await assert.rejects(absent.load(), (error) => {
      assert.ok(error instanceof language.SpecificationError);
      assert.equal(error.span.file, "main.uv");
      assert.equal(error.span.start.line, 2);
      assert.match(error.message, new RegExp(`Unknown name.*${head}`));
      return true;
    });
  }
});

test("direct oracles and model analysis reject malformed argument tuples", async (t) => {
  const fixture = await sources(t, `module Main
    type Positive = Restricted(Int, n => n > 0) end type
    predicate alsoPositive(n:Int) = n > 0 end predicate
    end module`);
  const spec = await fixture.load();
  for (const name of ["Positive", "alsoPositive"]) {
    const oracle = language.createSpecificationOracle(spec, id(name));
    assert.equal(oracle.kind, "ready");
    assert.deepEqual(oracle.evaluate([5n]), { kind: "evaluated", value: true });
    const sparse = Array(1);
    Object.setPrototypeOf(sparse, [5n]);
    const accessor = [5n];
    let getterCalls = 0;
    Object.defineProperty(accessor, 0, { get: () => { getterCalls++; return 5n; } });
    for (const malformed of [{ length: 1, 0: 5n }, null, "5", [5], sparse, accessor]) {
      const args = malformed as never;
      assert.equal(oracle.evaluate(args).kind, "evaluation-error");
      const analysis = language.analyzeModel(oracle, [args]);
      assert.equal(analysis.complete, false);
      assert.equal(analysis.diagnostics["evaluation-error"], 1);
      assert.equal(analysis.accepted, 0);
    }
    assert.equal(getterCalls, 0, "argument accessors are rejected without invoking them");
  }
});

test("source provenance cannot be transplanted onto substituted syntax", async (t) => {
  const entry = (bound: number) => `module Main predicate Admit(n:Int) = n <= ${bound} end predicate end module`;
  const fixture = await sources(t, entry(4));
  const original = await fixture.load();
  await writeFile(join(fixture.projectRoot, "main.uv"), entry(3));
  const tightened = await fixture.load();
  const genuine = language.createSpecificationOracle(tightened, id("Admit"));
  assert.equal(genuine.kind, "ready");
  assert.deepEqual(language.analyzeModel(genuine, [[4n]]).counterexample, [4n]);

  const substituted = { ...original, files: [{ ...original.files[0], declarations: tightened.files[0].declarations }] };
  const rejected = language.createSpecificationOracle(substituted, id("Admit"));
  assert.equal(rejected.kind, "invalid-model");
  assert.equal(language.analyzeModel(rejected, [[4n]]).provenance, undefined);

  Object.assign(original.files[0], { declarations: tightened.files[0].declarations });
  const originalOracle = language.createSpecificationOracle(original, id("Admit"));
  assert.equal(originalOracle.kind, "ready");
  assert.deepEqual(language.analyzeModel(originalOracle, [[4n]]).witness, [4n]);
  assert.notEqual(originalOracle.provenance.modelDigest, genuine.provenance.modelDigest);
});

test("bounded analysis never attributes a substituted evaluator to canonical source", async (t) => {
  const fixture = await sources(t, "module Main predicate Admit(n:Int) = n < 5 end predicate end module");
  const oracle = language.createSpecificationOracle(await fixture.load(), id("Admit"));
  assert.equal(oracle.kind, "ready");
  let calls = 0;
  const substitute = { ...oracle, evaluate: () => { calls++; return { kind: "evaluated", value: true } as const; } };
  const result = language.analyzeModel(substitute, [[5n]]);
  assert.equal(result.firstDiagnostic?.kind, "evaluation-error");
  assert.equal(result.complete, false);
  assert.equal(result.provenance, undefined);
  assert.equal(result.witness, undefined);
  assert.equal(calls, 0);
  assert.equal(Reflect.set(oracle, "evaluate", substitute.evaluate), false);
  assert.deepEqual(language.analyzeModel(oracle, [[5n]]).counterexample, [5n]);
});

test("bounded traversal snapshots the same indexed values it evaluates", async (t) => {
  const fixture = await sources(t, "module Main type Positive = Restricted(Int, n => n > 0) end type end module");
  const oracle = language.createSpecificationOracle(await fixture.load(), id("Positive"));
  assert.equal(oracle.kind, "ready");
  const accepted = [5n];
  const rejected = [-2n];
  Object.defineProperty(accepted, Symbol.iterator, { value: function* () { yield -1n; } });
  Object.defineProperty(rejected, Symbol.iterator, { value: function* () { yield 1n; } });
  const result = language.analyzeModel(oracle, [accepted, rejected]);
  assert.equal(result.complete, true);
  assert.deepEqual(result.witness, [5n]);
  assert.deepEqual(result.counterexample, [-2n]);
  assert.deepEqual(oracle.evaluate(result.witness!), { kind: "evaluated", value: true });
  assert.deepEqual(oracle.evaluate(result.counterexample!), { kind: "evaluated", value: false });
  const inherited = Array(1);
  Object.setPrototypeOf(inherited, [[5n]]);
  for (const cases of [{ length: 1, 0: [5n] }, inherited, Array(1), null]) {
    const invalid = language.analyzeModel(oracle, cases as never);
    assert.equal(invalid.complete, false);
    assert.equal(invalid.evaluated, 0);
    assert.equal(invalid.firstDiagnostic?.kind, "evaluation-error");
    assert.equal(invalid.witness, undefined);
  }
});

test("malformed budgets fail before traversal and wrong arity does not read candidate slots", async (t) => {
  const fixture = await sources(t, "module Main type Positive = Restricted(Int, n => n > 0) end type end module");
  const oracle = language.createSpecificationOracle(await fixture.load(), id("Positive"));
  assert.equal(oracle.kind, "ready");
  for (const options of [null, [], { maxCases: null }, { maxSteps: null }, { maxIntegerBits: null }] as const) {
    const result = language.analyzeModel(oracle, [[-1n]], options as never);
    assert.equal(result.complete, false);
    assert.equal(result.visited, 0);
    assert.equal(result.counterexample, undefined);
    assert.equal(result.firstDiagnostic?.kind, "evaluation-error");
    if (!options || !("maxCases" in options)) assert.equal(oracle.evaluate([1n], options as never).kind, "evaluation-error");
  }
  let slotReads = 0;
  const long = new Proxy(Array(25_000).fill(1n), {
    getOwnPropertyDescriptor(target, key) { slotReads++; return Reflect.getOwnPropertyDescriptor(target, key); },
  });
  const invalid = language.analyzeModel(oracle, [long], { maxCases: 1, maxSteps: 1 });
  assert.equal(invalid.firstDiagnostic?.kind, "evaluation-error");
  assert.equal(invalid.evaluated, 0);
  assert.equal(slotReads, 0);
});

test("both analyses use the same validated budget for every candidate", async (t) => {
  const fixture = await sources(t, `module Main
    type Impossible = Restricted(Int, x => x > 10 and x < 5) end type
    type Domain = Restricted(Int, x => x >= 0) end type
    refinement Preserve abstract:Domain concrete:Domain
      abstraction concrete end abstraction
    end refinement
    end module`);
  const spec = await fixture.load();
  const oracle = language.createSpecificationOracle(spec, id("Impossible"));
  for (const analyze of [
    (options: language.AnalysisOptions) => language.analyzeModel(oracle, [[5n], [6n]], options),
    (options: language.AnalysisOptions) => language.analyzeRefinementMembership(spec, id("Preserve"), [5n, 6n], options),
  ]) {
    let reads = 0;
    const result = analyze({ get maxSteps() { return ++reads === 1 ? 1 : 100; } });
    assert.equal(result.complete, false);
    assert.equal(result.visited, 2);
    assert.equal(result.evaluated, 0);
    assert.equal(result.diagnostics.exhausted, 2);
    assert.equal(result.counterexample, undefined);
    assert.equal(reads, 1);
    assert.equal(result.maxSteps, 1);
    assert.equal(result.maxIntegerBits, 4_096);
    const different = analyze({ maxSteps: 2, maxIntegerBits: 16 });
    assert.equal(different.maxSteps, 2);
    assert.equal(different.maxIntegerBits, 16);
  }
});

test("logical operators do not hide budget exhaustion behind a decisive operand", async (t) => {
  const fixture = await sources(t, `module Main
    term square(n:Int):Int = n*n end term
    predicate AndLeft = false and (square(8) = 64) end predicate
    predicate AndRight = (square(8) = 64) and false end predicate
    predicate OrLeft = true or (square(8) = 64) end predicate
    predicate OrRight = (square(8) = 64) or true end predicate
    predicate Implies = false implies (square(8) = 64) end predicate
    predicate Conditional = (if false then square(8) else 1) = 1 end predicate
    end module`);
  const spec = await fixture.load();
  for (const [name, truth] of [["AndLeft", false], ["AndRight", false], ["OrLeft", true], ["OrRight", true], ["Implies", true]] as const) {
    const oracle = language.createSpecificationOracle(spec, id(name));
    assert.equal(oracle.kind, "ready", name);
    assert.deepEqual(oracle.evaluate([]), { kind: "evaluated", value: truth });
    const budget = { maxIntegerBits: 4 };
    assert.equal(oracle.evaluate([], budget).kind, "exhausted", name);
    const bounded = language.analyzeModel(oracle, [[]], budget);
    assert.equal(bounded.complete, false, name);
    assert.equal(bounded.diagnostics.exhausted, 1, name);
    assert.equal(bounded.counterexample, undefined);
    assert.equal(bounded.witness, undefined);
  }
  const conditional = language.createSpecificationOracle(spec, id("Conditional"));
  assert.equal(conditional.kind, "ready");
  assert.deepEqual(conditional.evaluate([], { maxIntegerBits: 4 }), { kind: "evaluated", value: true });
});

test("inconclusive traversal and unsupported cases are not counterexamples", async (t) => {
  const fixture = await sources(t, `module Main
    predicate unsupported = forall n:Int where n = n end forall end predicate
    predicate supported(n:Int) = n*n < 10 end predicate
    end module`);
  const spec = await fixture.load();
  const unsupported = language.createSpecificationOracle(spec, id("unsupported"));
  assert.equal(unsupported.kind, "unsupported");
  const result = language.analyzeModel(unsupported, [[0n], [100n]]);
  assert.equal(result.complete, false);
  assert.equal(result.visited, 0);
  assert.equal(result.counterexample, undefined);
  assert.equal(result.firstDiagnostic?.kind, "unsupported");
  assert.equal(result.diagnostics.unsupported, 1);
  const partial = language.analyzeModel(language.createSpecificationOracle(spec, id("supported")), [[8n], [0n]], { maxIntegerBits: 4 });
  assert.equal(partial.complete, false);
  assert.equal(partial.visited, 2);
  assert.equal(partial.evaluated, 1);
  assert.equal(partial.diagnostics.exhausted, 1);
  assert.equal(partial.counterexample, undefined);
  assert.deepEqual(partial.witness, [0n]);
  const supported = language.createSpecificationOracle(spec, id("supported"));
  assert.equal(language.analyzeModel(supported, []).complete, true);
  for (const cases of [[], [[0n]]] as const) {
    for (const options of [{ maxSteps: -1 }, { maxIntegerBits: 0 }, { maxCases: 0 }]) {
      const invalid = language.analyzeModel(supported, cases, options);
      assert.equal(invalid.complete, false);
      assert.equal(invalid.visited, 0);
      assert.equal(invalid.firstDiagnostic?.kind, "evaluation-error");
    }
  }
});

test("bounded refinement preserves member values under the checked mapping or returns a specific violation", async (t) => {
  const fixture = await sources(t, `module Main
    type Abstract = Restricted(Int, n => n >= 0 and n <= 10) end type
    type Concrete = Restricted(Int, n => n >= 0 and n <= 20) end type
    refinement Good abstract:Abstract concrete:Concrete
      abstraction if concrete <= 10 then concrete else concrete - 10 end abstraction
    end refinement
    refinement Broken abstract:Abstract concrete:Concrete
      abstraction concrete + 1 end abstraction
    end refinement
    refinement Relation abstract:Abstract concrete:Concrete
      gluing concrete = abstract end gluing
    end refinement
    refinement BadDescriptorArithmetic abstract:Abstract concrete:Concrete
      abstraction concrete + [Int][0] end abstraction
    end refinement
    refinement GoodLookupArithmetic abstract:Abstract concrete:Concrete
      abstraction concrete + [1][0] end abstraction
    end refinement
    refinement Shadowed abstract:Abstract concrete:Concrete
      abstraction let concrete = 0 in concrete end abstraction
    end refinement
    refinement NestedShadow abstract:Abstract concrete:Concrete
      abstraction if concrete = 0 then 0 else (let concrete = 1 in concrete) end abstraction
    end refinement
    end module`);
  const spec = await fixture.load();
  const domain = [0n, 9n, 10n, 20n, 21n];
  const good = language.analyzeRefinementMembership(spec, id("Good"), domain);
  assert.equal(good.complete, true);
  assert.equal(good.preserved, 4);
  assert.equal(good.outsideConcrete, 1);
  assert.equal(good.counterexample, undefined);
  const invalidBudget = language.analyzeRefinementMembership(spec, id("Good"), [], { maxSteps: -1 });
  assert.equal(invalidBudget.complete, false);
  assert.equal(invalidBudget.visited, 0);
  assert.equal(invalidBudget.firstDiagnostic?.kind, "evaluation-error");
  const bad = language.analyzeRefinementMembership(spec, id("Broken"), domain);
  assert.equal(bad.violated, 2);
  assert.deepEqual(bad.counterexample, { concrete: 10n, abstract: 11n });
  const unsupported = language.analyzeRefinementMembership(spec, id("Relation"), domain);
  assert.equal(unsupported.complete, false);
  assert.equal(unsupported.firstDiagnostic?.kind, "unsupported");
  assert.equal(unsupported.counterexample, undefined);
  for (const [name, expected] of [["BadDescriptorArithmetic", "invalid-model"], ["GoodLookupArithmetic", "unsupported"]] as const) {
    const result = language.analyzeRefinementMembership(spec, id(name), [9n]);
    assert.equal(result.firstDiagnostic?.kind, expected, name);
    assert.equal(result.diagnostics[expected], 1, name);
    assert.equal(result.counterexample, undefined);
  }
  for (const name of ["Shadowed", "NestedShadow"]) {
    const invalid = language.analyzeRefinementMembership(spec, id(name), [9n]);
    assert.equal(invalid.complete, false);
    assert.equal(invalid.evaluated, 0);
    assert.equal(invalid.preserved, 0);
    assert.equal(invalid.firstDiagnostic?.kind, "invalid-model");
    assert.match(invalid.firstDiagnostic?.reason ?? "", /shadow.*concrete/i);
  }
});
