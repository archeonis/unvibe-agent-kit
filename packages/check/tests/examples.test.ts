import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { check, CheckError, findDeclaration, type CheckCallback, type CheckDefinition, type CheckObservations, type SyntaxNode } from "@archeonis/unvibe";
import fc from "fast-check";
import { admit, baselineAdmit, makeQueue } from "../examples/queue.ts";

const definition = {
  projectRoot: fileURLToPath(new URL("../examples/", import.meta.url)),
  specification: "spec/queue.unvibe",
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
      assert.deepEqual(leaves(target.syntax), ["operation", "Admit", "input", ":", "Bounds", ".", "Size", "end", "operation"]);
      const source = leaves(findDeclaration(spec, ["Bounds", "Size"]).syntax);
      const bound = source[6];
      assert.match(bound, /^\d+$/);
      assert.deepEqual(source, ["type", "Size", "int", "where", "self", "<", bound, "end", "type"]);
      return 5n < BigInt(bound);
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

test("invariant: size remains in the specified range through saturation", async () => {
  await check({ ...definition, target: "QueueSize", method: "exhaustive", scope: { pushes: [0, 5] } }, () => {
    const queue = makeQueue();
    for (let pushes = 0; pushes <= 5; pushes++) {
      assert.ok(queue.size >= 0 && queue.size < 5);
      assert.equal(queue.size, Math.min(pushes, 4));
      if (pushes < 5) queue.push();
    }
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
    const bound = syntax[11];
    assert.match(bound, /^\d+$/);
    assert.deepEqual(syntax, ["constraint", "ByteBudget", "variables", "bytes", ":", "int", "end", "variables",
      "equation", "bytes", "<=", bound, "end", "equation", "end", "constraint"]);
    const bytes = await readFile(new URL(relativePath, import.meta.url));
    assert.ok(BigInt(bytes.length) <= BigInt(bound), "artifact exceeds declared byte budget");
  };
  const metric = { ...definition, target: "ByteBudget", method: "metric", oracle: "structural-rule" } as const;
  await check({ ...metric, scope: { artifact: "sample.txt" } }, underBudget("../examples/sample.txt"));
  await assert.rejects(check({ ...metric, scope: { artifact: "queue.ts" } }, underBudget("../examples/queue.ts")),
    /artifact exceeds declared byte budget/);
});
