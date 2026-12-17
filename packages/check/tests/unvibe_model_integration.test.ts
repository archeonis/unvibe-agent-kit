import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { check, CheckError, findDeclaration, rules, tokens, type CheckDefinition, type CheckObservation, type CheckReport, type SyntaxNode } from "@archeonis/unvibe-check";

async function fixture(t: TestContext, entry: string): Promise<CheckDefinition> {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-check-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await Promise.all([
    writeFile(join(projectRoot, "main.unvibe"), entry),
    writeFile(join(projectRoot, "amounts.unvibe"), `module Amounts
type Amount int where (self >= 0 and self <= 4) or (self >= 7 and self < 10) end type
provides Amount end provides
end module`),
  ]);
  return { projectRoot, specification: "main.unvibe", target: "Withdraw", method: "consistency", oracle: "specification", scope: { syntax: "two bands" } };
}

function spelling(node: SyntaxNode): string[] {
  return node.kind === "token" ? [node.text] : node.children.flatMap(spelling);
}

test("check delivers an imported predicate as two unchanged branches", async (t) => {
  const definition = await fixture(t, 'import "./amounts.unvibe"\nmodule Baseline\nrequires Amounts.Amount end requires\noperation Withdraw input: Amounts.Amount end operation\nend module');
  let calls = 0;
  await check(definition, ({ spec, target }) => {
    calls++;
    assert.equal(target.id, JSON.stringify(["Baseline", "Withdraw"]));
    const imported = findDeclaration(spec, ["Amounts", "Amount"]);
    assert.equal(imported.id, JSON.stringify(["Amounts", "Amount"]));
    assert.equal(spec.references.find((ref) => ref.span.start.line === 4 && ref.segments.join(".") === "Amounts.Amount")?.targetId, imported.id);
    const [where] = rules(imported.syntax, "predicate");
    const [disjunction] = rules(where, "disjunction");
    assert.deepEqual(tokens(disjunction).map(({ type }) => type), ["OR"]);
    assert.deepEqual(rules(disjunction, "conjunction").map(spelling), [
      ["(", "self", ">=", "0", "and", "self", "<=", "4", ")"],
      ["(", "self", ">=", "7", "and", "self", "<", "10", ")"],
    ]);
  });
  assert.equal(calls, 1);
  await check({ ...definition, target: ["Amounts", "Amount"] }, ({ target }) => assert.equal(target.kind, "type"));
});

test("check accepts zero-argument callbacks and preserves predicate failures as causes", async (t) => {
  const definition = await fixture(t, "module Baseline operation Withdraw end operation end module");
  let called = false;
  await check(definition, () => { called = true; });
  assert.equal(called, true);
  const reason = new Error("Independent oracle disagreed");
  await assert.rejects(check(definition, async () => { throw reason; }), (error) => {
    assert.ok(error instanceof CheckError);
    assert.deepEqual(error.failure, { kind: "execution", stage: "callback" });
    assert.equal(error.cause, reason);
    assert.match(error.message, /Unvibe check failed: Withdraw; specification=main\.unvibe; method=consistency; oracle=specification/);
    return true;
  });
  await assert.rejects(check({ ...definition, method: "regression" }, () => assert.fail("callback ran")), /requires regressionId/);
});

test("check forwards wildcard sources and selects exactly one target from the named root", async (t) => {
  const base = await fixture(t, `import Amounts.*
module Baseline requires Amounts.* end requires
operation Withdraw input: Amounts.Amount end operation end module`);
  await writeFile(join(base.projectRoot!, "other.unvibe"), `module Other
operation Withdraw end operation end module
module Twin operation Withdraw end operation end module`);
  const moduleSources = new Map([["Amounts", "amounts.unvibe"]]);
  for (const specification of [["main.unvibe", "other.unvibe"], ["other.unvibe", "main.unvibe"]]) {
    const definition = { ...base, specification, moduleSources, entry: "main.unvibe" };
    await check(definition, ({ target }) => assert.equal(target.id, '["Baseline","Withdraw"]'));
    await check({ ...definition, target: { module: ["Amounts"] } }, ({ target }) => assert.equal(target.id, '["Amounts"]'));
    for (const [entry, message] of [[undefined, /explicit entry/], ["amounts.unvibe", /not a canonical/], ["other.unvibe", /Ambiguous declaration/]] as const) {
      await assert.rejects(check({ ...definition, entry }, () => assert.fail("callback ran")), { message });
    }
    await assert.rejects(check({ ...definition, entry: "other.unvibe", target: { module: ["Amounts"] } }, () => assert.fail("callback ran")), /import closure/);
  }
  await assert.rejects(check(base, () => assert.fail("callback ran")), /Unknown wildcard import module/);
  await assert.rejects(check({ ...base, specification: [] }, () => assert.fail("callback ran")), /setup\/load.*at least one/);
});

test("optional reports attribute only completed linked checks without observation values", async (t) => {
  const base = await fixture(t, "module Baseline operation Withdraw end operation end module");
  const definition: CheckDefinition = { ...base, method: "regression", regressionId: "boundary", obligationId: "REG-1" };
  const reports: CheckReport[] = [];
  const options = { onReport: async (report: CheckReport) => { reports.push(report); } };
  const metadata = { entry: "main.unvibe", targetId: '["Baseline","Withdraw"]', method: "regression", oracle: "specification",
    scope: base.scope, regressionId: "boundary", obligationId: "REG-1" };
  await check(definition, () => { assert.equal(reports.length, 0); }, options);
  await assert.rejects(check({ ...definition, target: "Absent" }, () => assert.fail("callback ran"), options), /setup\/selection/);
  await assert.rejects(check(definition, { expected: () => "secret-a", actual: () => "secret-b" }, options), /mismatch\/actual/);
  const callbackError = new Error("private callback detail");
  await assert.rejects(check(definition, () => { throw callbackError; }, options), { cause: callbackError });
  assert.deepEqual(reports, [
    { ...metadata, outcome: { kind: "passed" } },
    { ...metadata, outcome: { kind: "mismatch", stage: "actual" } },
    { ...metadata, outcome: { kind: "execution", stage: "callback" } },
  ]);
  const reportError = new Error("sink unavailable");
  const brokenSink = { onReport: () => { throw reportError; } };
  await assert.rejects(check(definition, () => {}, brokenSink), { cause: reportError });
  await assert.rejects(check(definition, () => { throw callbackError; }, brokenSink), (error) => {
    assert.ok(error instanceof AggregateError);
    assert.deepEqual(error.errors.map(({ cause }) => cause), [callbackError, reportError]);
    return true;
  });
});

test("check awaits an asynchronous callback through completion", async (t) => {
  const definition = await fixture(t, "module Baseline operation Withdraw end operation end module");
  function deferred() {
    let release!: () => void;
    const promise = new Promise<void>((resolve) => { release = resolve; });
    return { promise, resolve: release };
  }
  const gate = deferred();
  const entered = deferred();
  let finished = false;
  const result = check(definition, async () => {
    entered.resolve();
    await gate.promise;
    finished = true;
  });
  let settled = false;
  void result.then(() => { settled = true; });
  await entered.promise;
  await new Promise<void>((complete) => setImmediate(complete));
  gate.resolve();
  assert.equal(settled, false, "check must still be waiting for the callback");
  await result;
  assert.equal(finished, true);
});

test("structured checks compare the specification and realization separately", async (t) => {
  const definition = await fixture(t, "module Baseline operation Withdraw end operation end module");
  const expected = () => ({ accepted: [0, 4], denied: [5] });
  let actualCalls = 0;
  const actual = async () => { actualCalls++; return expected(); };
  await check(definition, { expected, specification: () => ({ denied: [5], accepted: [0, 4] }), actual });
  await check(definition, { expected, actual });
  assert.equal(actualCalls, 2);

  const mismatch = { accepted: [0, 4, 5], denied: [] };
  const comparisonError = (stage: "specification" | "actual") => (error: unknown) => {
    assert.ok(error instanceof CheckError && error.cause instanceof Error);
    assert.deepEqual(error.failure, { kind: "mismatch", stage, expected: expected(), observed: mismatch });
    assert.equal(error.cause.message, 'Expected {"accepted":[0,4],"denied":[5]}, observed {"accepted":[0,4,5],"denied":[]}');
    return true;
  };
  await assert.rejects(check(definition, { expected, specification: () => mismatch, actual }), comparisonError("specification"));
  assert.equal(actualCalls, 2, "an oracle mismatch must not evaluate the realization");
  await assert.rejects(check(definition, { expected, specification: expected, actual: async () => mismatch }), comparisonError("actual"));
});

test("structured checks preserve observation exceptions and reject lossy JSON", async (t) => {
  const definition = await fixture(t, "module Baseline operation Withdraw end operation end module");
  const broken = new Error("observation rejected");
  for (const phase of ["expected", "specification", "actual"] as const) {
    await assert.rejects(check(definition, {
      expected: () => null, specification: () => null, actual: () => null,
      [phase]: async () => { throw broken; },
    }), (error) => {
      assert.ok(error instanceof CheckError);
      assert.deepEqual(error.failure, { kind: "execution", stage: phase });
      assert.equal(error.cause, broken);
      return true;
    });
  }
  for (const lossy of [NaN, Infinity, -0, Array(1), { omitted: undefined }, new Date(0), 1n]) {
    await assert.rejects(check(definition, {
      expected: () => lossy as CheckObservation,
      actual: () => assert.fail("realization ran after a lossy observation"),
    }), (error) => error instanceof Error && error.cause instanceof TypeError);
  }
  await check({ ...definition, method: "regression", regressionId: "boundary-5" }, { expected: () => false, actual: () => false });
});

test("load, resolution, and target errors short-circuit the callback", async (t) => {
  for (const [source, expected] of [
    ['import "./missing.unvibe"\nmodule Baseline operation Withdraw end operation end module', /main\.unvibe:1:8: Cannot locate specification/],
    ['import "./amounts.unvibe"\nmodule Baseline\nrequires Amounts.Missing end requires\noperation Withdraw end operation\nend module', /main\.unvibe:3:(?:10|18): (?=.*(?:unknown|does not provide|not public))(?=.*Amounts)(?=.*Missing)/i],
    ['module Baseline\noperation Verify input: unit end operation\noperation Withdraw context requires verify: Verify end requires end context\nequation context.requires.missing(input: unit) end equation end operation\nend module', /main\.unvibe:4:27: Unknown operation requires alias "missing"/],
    ['module Baseline\noperation Withdraw end type\nend module', /main\.unvibe:2:24: Syntax error/],
    ['module Baseline type Another int end type end module', /main\.unvibe:1:1: Declaration "Withdraw" is not visible/],
  ] as const) {
    const definition = await fixture(t, source);
    let called = false;
    await assert.rejects(check(definition, () => { called = true; }), (error) => {
      assert.ok(error instanceof CheckError && error.cause instanceof Error);
      assert.match(error.cause.message, expected);
      assert.deepEqual(error.failure, {
        kind: "setup", stage: source.includes("type Another") ? "selection" : "load",
      });
      return true;
    });
    assert.equal(called, false);
  }
});

test("ordinary calls ignore invalid legacy protocol inputs", async (t) => {
  const definition = await fixture(t, "module Baseline operation Withdraw end operation end module");
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", `
    import { test } from "node:test";
    import { check } from "@archeonis/unvibe-check";
    test("ordinary", () => check(${JSON.stringify(definition)}, { expected: () => 1, actual: () => 1 }));
  `], { encoding: "utf8", env: { ...process.env, UNVIBE_VERIFY_TOKEN: "inert", UNVIBE_VERIFY_CLAIM: "not-json" } });
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.doesNotMatch(result.stdout + result.stderr, /unvibe(?:-binding|-comparison)?:v4:/);
});
