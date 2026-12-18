import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { analyzeModel, check, CheckError, createSpecificationOracle, evaluateIntegerMembership, findDeclaration, loadSpecification, type CheckCallback, type CheckDefinition, type CheckObservations, type SyntaxNode } from "@archeonis/unvibe-check";
import fc from "fast-check";
import { admit, baselineAdmit, makeQueue } from "../examples/queue.ts";

const definition = {
  projectRoot: fileURLToPath(new URL("../examples/", import.meta.url)),
  specification: "spec/queue.uv",
  target: "Admit",
  method: "regression",
  scope: { input: 5 },
  oracle: "independent-model",
} satisfies CheckDefinition;

function leaves(node: SyntaxNode): string[] {
  return node.kind === "token" ? [node.text] : node.children.flatMap(leaves);
}

function observesBoundary(realization: typeof admit): CheckObservations {
  return {
    expected: () => false, // Directly derived from the exclusive bound at 5.
    specification: ({ spec, target }) => {
      assert.deepEqual(leaves(target.syntax), ["predicate", "Admit", "(", "input", ":", "Int", ")", "=", "input", "belongs", "to", "Bounds", ".", "Size", "end", "predicate"]);
      const result = evaluateIntegerMembership(findDeclaration(spec, ["Bounds", "Size"]), 5n);
      if (result.kind === "unsupported") assert.fail(result.reason);
      return result.member;
    },
    actual: () => realization(5),
  };
}

test("regression: the off-by-one baseline fails at the actual comparison, then the fix passes", async () => {
  const regression = { ...definition, regressionId: "DEMO-5" };
  await assert.rejects(check(regression, observesBoundary(baselineAdmit)), (error) => {
    assert.ok(error instanceof CheckError);
    assert.deepEqual(error.failure, { kind: "mismatch", stage: "actual", expected: false, observed: true });
    return true;
  });
  await check(regression, observesBoundary(admit));
});

function deriveSizeOracle(spec: Awaited<ReturnType<typeof loadSpecification>>, targetId: string) {
  const oracle = createSpecificationOracle(spec, targetId);
  assert.equal(oracle.kind, "ready");
  return oracle;
}

function observeQueueSizes(pushes: number): readonly bigint[] {
  const queue = makeQueue();
  const sizes = [BigInt(queue.size)];
  for (let index = 0; index < pushes; index++) {
    queue.push();
    sizes.push(BigInt(queue.size));
  }
  return sizes;
}

function assertQueueInvariant(oracle: ReturnType<typeof deriveSizeOracle>, sizes: readonly bigint[]): void {
  for (const [pushes, size] of sizes.entries()) {
    assert.deepEqual(oracle.evaluate([size]), { kind: "evaluated", value: true },
      `QueueSize rejected observed size ${size} after ${pushes} pushes`);
  }
}

const sizeDefinition = { ...definition, target: "QueueSize", oracleOrigin: "interpreted" } as const;

test("the source-derived QueueSize oracle checks model witnesses and actual queue observations", async () => {
  // Use one observed trace so only the canonical bound changes between checks.
  const sizes = observeQueueSizes(5);
  const candidates = [[4n], [5n]];
  await check({ ...sizeDefinition, regressionId: "DEMO-SOURCE-BOUND", scope: { pushes: [0, 5], candidateSizes: candidates.map(([size]) => size.toString()) } }, ({ spec, target }) => {
    const oracle = deriveSizeOracle(spec, target.id);
    const evidence = analyzeModel(oracle, candidates);
    assert.equal(evidence.complete, true);
    assert.deepEqual(evidence.witness, [4n]);
    assert.deepEqual(evidence.counterexample, [5n]);
    assertQueueInvariant(oracle, sizes);
  });
  const alternate = await loadSpecification({ ...sizeDefinition, alternate: {
    replaces: "spec/bounds.uv", file: "alternates/bounds-tightened.uv",
  } });
  const target = findDeclaration(alternate, sizeDefinition.target);
  const tightened = deriveSizeOracle(alternate, target.id);
  const evidence = analyzeModel(tightened, candidates);
  assert.equal(evidence.complete, true);
  assert.deepEqual(evidence.counterexample, [4n]);
  assert.throws(() => assertQueueInvariant(tightened, sizes), /QueueSize rejected observed size 4 after 4 pushes/);
});

test("invariant: size remains in the specified range through saturation", async () => {
  await check({ ...sizeDefinition, method: "model", scope: { pushes: [0, 5] } }, ({ spec, target }) => {
    assertQueueInvariant(deriveSizeOracle(spec, target.id), observeQueueSizes(5));
  });
});

test("property: sampled integer inputs below and above the exclusive bound", async () => {
  await check({ ...definition, method: "property", scope: { inputs: [-100, 100], samplesPerSide: 64 } }, () => {
    fc.assert(fc.property(fc.integer({ min: -100, max: 4 }), fc.integer({ min: 5, max: 100 }), (inside, outside) => {
      assert.equal(admit(inside), true);
      assert.equal(admit(outside), false);
    }), { seed: 155, numRuns: 64 });
  });
});

class Push implements fc.Command<boolean[], ReturnType<typeof makeQueue>> {
  check() { return true; }
  run(model: boolean[], real: ReturnType<typeof makeQueue>) {
    const hasSpace = model.length < 4;
    if (hasSpace) model.push(true);
    assert.equal(real.push(), hasSpace);
    assert.equal(real.size, model.length);
  }
  toString() { return "Push"; }
}

test("model: compare sampled push traces against a four-slot reference queue", async () => {
  await check({ ...definition, target: "Push", method: "model", scope: { seededPushes: 5, traces: 32, additionalPushes: 12 } }, () => {
    const setup = () => ({ model: [] as boolean[], real: makeQueue() });
    fc.modelRun(setup, Array.from({ length: 5 }, () => new Push()));
    fc.assert(fc.property(fc.commands([fc.constant(new Push())], { maxCommands: 12 }), (trace) => {
      fc.modelRun(setup, trace);
    }), { seed: 250, numRuns: 32 });
  });
});

test("metric: measure bytes, including the newline, against the declared limit", async () => {
  const underBudget = (relativePath: string): CheckCallback => async ({ target }) => {
    const syntax = leaves(target.syntax);
    const bound = syntax[10];
    assert.match(bound, /^\d+$/);
    assert.deepEqual(syntax, ["predicate", "ByteBudget", "(", "bytes", ":", "Int", ")", "=", "bytes", "<=", bound, "end", "predicate"]);
    const bytes = await readFile(new URL(relativePath, import.meta.url));
    assert.ok(BigInt(bytes.length) <= BigInt(bound), "artifact exceeds declared byte budget");
  };
  const metric = { ...definition, target: "ByteBudget", method: "metric", oracle: "structural-rule" } as const;
  await check({ ...metric, scope: { artifact: "sample.txt" } }, underBudget("../examples/sample.txt"));
  await assert.rejects(check({ ...metric, scope: { artifact: "queue.ts" } }, underBudget("../examples/queue.ts")),
    /artifact exceeds declared byte budget/);
});
