import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { check, CheckError, findDeclaration, type CheckDefinition, type CheckObservation, type CheckReport, type SyntaxNode } from "@archeonis/unvibe-check";

async function fixture(t: TestContext, entry: string): Promise<CheckDefinition> {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-check-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await Promise.all([
    writeFile(join(projectRoot, "main.uv"), entry),
    writeFile(join(projectRoot, "amounts.uv"), `module Amounts
type Amount = Restricted(Int, x => (x >= 0 and x <= 4) or (x >= 7 and x < 10)) end type
provides Amount end provides
end module`),
  ]);
  return { projectRoot, specification: "main.uv", target: "Withdraw", method: "consistency", oracle: "specification", scope: { syntax: "two bands" } };
}

function spelling(node: SyntaxNode): string[] {
  return node.kind === "token" ? [node.text] : node.children.flatMap(spelling);
}

test("check delivers an imported predicate as two unchanged branches", async (t) => {
  const definition = await fixture(t, 'import "./amounts.uv"\nmodule Baseline\nrequires Amounts.Amount end requires\npredicate Withdraw(input:Amounts.Amount) = true end predicate\nend module');
  let calls = 0;
  await check(definition, ({ spec, target }) => {
    calls++;
    assert.equal(target.id, JSON.stringify(["Baseline", "Withdraw"]));
    const imported = findDeclaration(spec, ["Amounts", "Amount"]);
    assert.equal(imported.id, JSON.stringify(["Amounts", "Amount"]));
    assert.equal(spec.references.find((ref) => ref.span.start.line === 4 && ref.segments.join(".") === "Amounts.Amount")?.targetId, imported.id);
    assert.deepEqual(spelling(imported.syntax), ["type", "Amount", "=", "Restricted", "(", "Int", ",", "x", "=>",
      "(", "x", ">=", "0", "and", "x", "<=", "4", ")", "or", "(", "x", ">=", "7", "and", "x", "<", "10", ")", ")", "end", "type"]);
  });
  assert.equal(calls, 1);
  await check({ ...definition, target: ["Amounts", "Amount"] }, ({ target }) => assert.equal(target.kind, "type"));
});

test("check accepts zero-argument callbacks and preserves predicate failures as causes", async (t) => {
  const definition = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  let called = false;
  await check(definition, () => { called = true; });
  assert.equal(called, true);
  const reason = new Error("Independent oracle disagreed");
  await assert.rejects(check(definition, async () => { throw reason; }), (error) => {
    assert.ok(error instanceof CheckError);
    assert.deepEqual(error.failure, { kind: "execution", stage: "callback" });
    assert.equal(error.cause, reason);
    assert.match(error.message, /Unvibe check failed: Withdraw; specification=main\.uv; method=consistency; oracle=specification/);
    return true;
  });
  await assert.rejects(check({ ...definition, method: "regression" }, () => assert.fail("callback ran")), /requires regressionId/);
});

test("check forwards wildcard sources and selects exactly one target from the named root", async (t) => {
  const base = await fixture(t, `import Amounts.*
module Baseline requires Amounts.* end requires
predicate Withdraw(input:Amounts.Amount) = true end predicate end module`);
  await writeFile(join(base.projectRoot!, "other.uv"), `module Other
predicate Withdraw = true end predicate end module
module Twin predicate Withdraw = true end predicate end module`);
  const moduleSources = new Map([["Amounts", "amounts.uv"]]);
  for (const specification of [["main.uv", "other.uv"], ["other.uv", "main.uv"]]) {
    const definition = { ...base, specification, moduleSources, entry: "main.uv" };
    await check(definition, ({ target }) => assert.equal(target.id, '["Baseline","Withdraw"]'));
    await check({ ...definition, target: { module: ["Amounts"] } }, ({ target }) => assert.equal(target.id, '["Amounts"]'));
    for (const [entry, message] of [[undefined, /explicit entry/], ["amounts.uv", /not a canonical/], ["other.uv", /Ambiguous declaration/]] as const) {
      await assert.rejects(check({ ...definition, entry }, () => assert.fail("callback ran")), { message });
    }
    await assert.rejects(check({ ...definition, entry: "other.uv", target: { module: ["Amounts"] } }, () => assert.fail("callback ran")), /import closure/);
  }
  await assert.rejects(check(base, () => assert.fail("callback ran")), /Unknown wildcard import module/);
  await assert.rejects(check({ ...base, specification: [] }, () => assert.fail("callback ran")), /setup\/load.*at least one/);
});

test("check accepts structural definitions supplied as static class members", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  class Definition {
    static projectRoot = base.projectRoot;
    static specification = base.specification;
    static target = base.target;
    static method = base.method;
    static oracle = base.oracle;
    static scope = base.scope;
  }
  await check(Definition, ({ target }) => assert.equal(target.id, '["Baseline","Withdraw"]'));
});

test("load errors retain the requested target without masking the load failure", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  const missing = { ...base, specification: "missing.uv", target: "Baseline.Withdraw" };
  await assert.rejects(check(missing, () => assert.fail("callback ran")), (error) => {
    assert.ok(error instanceof CheckError);
    assert.deepEqual(error.failure, { kind: "setup", stage: "load" });
    assert.match(error.message, /^Unvibe check failed: Baseline\.Withdraw;/);
    return true;
  });
  await assert.rejects(check({ ...missing, get target(): never { throw new Error("target unavailable"); } },
    () => assert.fail("callback ran")), (error) => {
    assert.ok(error instanceof CheckError);
    assert.deepEqual(error.failure, { kind: "setup", stage: "load" });
    assert.match(String(error.cause), /missing\.uv/);
    return true;
  });
});

test("target and entry are read after loading, before the selected check runs", async (t) => {
  const base = await fixture(t, `import Amounts.*
module Baseline requires Amounts.* end requires
predicate Withdraw(input:Amounts.Amount) = true end predicate
predicate Dispatch = true end predicate end module`);
  const events: string[] = [];
  let selected = "Withdraw";
  let scope = "before loading";
  let loaded = false;
  let cases = 0;
  class Sources extends Map<string, string> {
    override get(key: string) {
      events.push("load");
      selected = "Dispatch";
      scope = "after loading";
      loaded = true;
      return super.get(key);
    }
  }
  const reports: CheckReport[] = [];
  await check({ ...base, moduleSources: new Sources([["Amounts", "amounts.uv"]]),
    get target() { events.push("target"); return selected; },
    get entry() { events.push("entry"); return "main.uv"; },
    get scope() { events.push("scope"); return scope; },
    get method() { return loaded ? "model" : "consistency"; },
    get oracle() { return loaded ? "independent-model" : "specification"; },
    get obligationId() { return loaded ? "dispatch" : "withdraw"; },
    get observationScope() { return { cases }; },
  }, ({ target }) => {
    events.push("callback");
    cases++;
    assert.equal(target.id, '["Baseline","Dispatch"]');
  }, { onReport: (report) => { reports.push(report); } });
  assert.deepEqual(events, ["load", "target", "entry", "scope", "callback"]);
  assert.equal(reports[0]?.targetId, '["Baseline","Dispatch"]');
  assert.equal(reports[0]?.scope, "after loading");
  assert.equal(reports[0]?.method, "model");
  assert.equal(reports[0]?.oracle, "independent-model");
  assert.equal(reports[0]?.obligationId, "dispatch");
  assert.deepEqual(reports[0]?.observationScope, { cases: 1 });
});

test("checks without a reporter do not read reporting scopes", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  let ran = false;
  await check({ ...base,
    get oracle(): never { return assert.fail("oracle read without a reporter"); },
    get obligationId(): never { return assert.fail("obligation read without a reporter"); },
    get scope(): never { return assert.fail("declared scope read without a reporter"); },
    get observationScope(): never { return assert.fail("observation scope read without a reporter"); },
  }, () => { ran = true; });
  assert.equal(ran, true);
});

test("reporting does not re-require a regression ID already checked at setup", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  let reads = 0;
  let calls = 0;
  const reports: CheckReport[] = [];
  await check({ ...base, method: "regression", get regressionId() { return ++reads === 1 ? "setup-id" : undefined; } },
    () => { calls++; }, { onReport: (report) => { reports.push(report); } });
  assert.equal(calls, 1);
  assert.equal(reads, 2);
  assert.deepEqual(reports.map(({ outcome }) => outcome), [{ kind: "passed" }]);
  assert.equal(reports[0]?.regressionId, undefined);
});

test("optional reports attribute only completed linked checks without observation values", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  const definition: CheckDefinition = { ...base, method: "regression", regressionId: "boundary", obligationId: "REG-1" };
  const reports: CheckReport[] = [];
  const options = { onReport: async (report: CheckReport) => { reports.push(report); } };
  const metadata = { entry: "main.uv", targetId: '["Baseline","Withdraw"]', method: "regression", oracle: "specification",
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

test("reports keep caller-supplied claim, provenance and observed scope separate from binding", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  const reports: CheckReport[] = [];
  const options = { onReport: (report: CheckReport) => { reports.push(report); } };
  const observationScope = { cases: 0, seed: 127 };
  const definition: CheckDefinition = {
    ...base, oracleOrigin: "manual", claimId: "permitted-payment-method", observationScope,
  };
  await check(definition, () => { observationScope.cases++; }, options);
  assert.deepEqual(reports, [{
    entry: "main.uv", targetId: '["Baseline","Withdraw"]', method: base.method,
    oracle: "specification", scope: base.scope, oracleOrigin: "manual", claimId: "permitted-payment-method",
    observationScope: { cases: 1, seed: 127 }, outcome: { kind: "passed" },
  }]);
  await assert.rejects(check({ ...definition, method: "regression" }, () => assert.fail("callback ran"), options), /setup\/definition/);
  assert.equal(reports.length, 1);
});

test("native callbacks allow either permitted result and reject forbidden or unsupported outcomes", async (t) => {
  const definition = await fixture(t, "module Baseline predicate Withdraw(code:Int) = code = 1 or code = 2 end predicate end module");
  const permitted = new Set([1n, 2n]);
  const run = (observe: () => bigint) => check(definition, () => { assert.ok(permitted.has(observe())); });
  await run(() => 1n);
  await run(() => 2n);
  await assert.rejects(run(() => 3n), (error) =>
    error instanceof CheckError && error.cause instanceof assert.AssertionError);
  const unsupported = new Error("unsupported observation");
  await assert.rejects(run(() => { throw unsupported; }), { cause: unsupported });
});

test("malformed JavaScript check configuration is a setup failure without execution or reporting", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  let executions = 0;
  let reports = 0;
  const called = () => { executions++; return null; };
  const options = { onReport: () => { reports++; } };
  const assertDefinitionFailure = (error: unknown) => {
    assert.ok(error instanceof CheckError);
    assert.deepEqual(error.failure, { kind: "setup", stage: "definition" });
    assert.ok(error.cause instanceof TypeError);
    return true;
  };
  for (const predicate of [null, "invalid", {}, { expected: false }]) {
    await assert.rejects(check(base, predicate as never, options), assertDefinitionFailure);
  }
  for (const invalid of [null, { onReport: true }]) {
    await assert.rejects(check(base, called, invalid as never), assertDefinitionFailure);
  }
  await assert.rejects(check(null as never, called, options), assertDefinitionFailure);
  for (const metadata of [{ method: "bogus" }, { oracle: "bogus" }, { oracleOrigin: "bogus" },
    { claimId: 42 }, { obligationId: null }, { regressionId: 12 }]) {
    await assert.rejects(check({ ...base, ...metadata } as never, called, options), assertDefinitionFailure);
  }
  assert.equal(executions, 0);
  assert.equal(reports, 0);
});

test("check reports a validated metadata snapshot and does not reread throwing properties", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  const cause = new Error("unable to read method");
  let methodReads = 0;
  const broken = { ...base, get method(): never { methodReads++; throw cause; } };
  await assert.rejects(check(broken, () => assert.fail("callback ran")), (error) => {
    assert.ok(error instanceof CheckError);
    assert.deepEqual(error.failure, { kind: "setup", stage: "definition" });
    assert.equal(error.cause, cause);
    return true;
  });
  assert.equal(methodReads, 1);
  const unreadable = new Error();
  Object.defineProperty(unreadable, "message", { get() { throw new Error("message getter must not escape"); } });
  await assert.rejects(check({ ...base, get method(): never { throw unreadable; } }, () => assert.fail("callback ran")), (error) => {
    assert.ok(error instanceof CheckError);
    assert.deepEqual(error.failure, { kind: "setup", stage: "definition" });
    assert.equal(error.cause, unreadable);
    return true;
  });
  let originReads = 0;
  const changing = { ...base, get oracleOrigin() { return ++originReads < 3 ? "manual" as const : "unexpected" as never; } };
  const reports: CheckReport[] = [];
  await check(changing, ({ target }) => {
    (target as { id: string }).id = "not-a-declaration";
  }, { onReport: (report) => { reports.push(report); } });
  assert.equal(reports[0]?.targetId, '["Baseline","Withdraw"]');
  assert.equal(originReads, 1);
  assert.equal(reports[0]?.oracleOrigin, "manual");
});

test("structured observation getters are read at their original execution stages", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  const events: string[] = [];
  let prepared = 0;
  await check(base, {
    async expected() { await Promise.resolve(); events.push("expected"); prepared = 1; return 2; },
    get specification() { events.push("get specification"); return () => { prepared++; return prepared; }; },
    get actual() { events.push("get actual"); const observed = prepared; return () => observed; },
  });
  assert.deepEqual(events, ["expected", "get specification", "get specification", "get actual"]);
});

test("structured checks compare the second specification getter result when the first is truthy", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  const events: string[] = [];
  let reads = 0;
  const reports: CheckReport[] = [];
  await assert.rejects(check(base, {
    expected() { events.push("expected"); return 2; },
    get specification() { const read = ++reads; events.push(`get ${read}`); return () => read === 1 ? 2 : 1; },
    actual() { assert.fail("actual must not run after the specification mismatch"); },
  }, { onReport: (report) => { reports.push(report); } }), (error) => {
    assert.ok(error instanceof CheckError);
    assert.deepEqual(error.failure, { kind: "mismatch", stage: "specification", expected: 2, observed: 1 });
    return true;
  });
  assert.deepEqual(events, ["expected", "get 1", "get 2"]);
  assert.deepEqual(reports.map(({ outcome }) => outcome), [{ kind: "mismatch", stage: "specification" }]);
});

test("invalid specification observation fails at its own stage and cannot pass", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  for (const malformed of [false, null, 0, ""]) {
    const events: string[] = [];
    await assert.rejects(check(base, {
      expected() { events.push("expected"); return 2; },
      get specification() { events.push("specification"); return malformed as never; },
      actual() { events.push("actual"); return 2; },
    }, { onReport: ({ outcome }) => { events.push(outcome.kind); } }), (error) => {
      assert.ok(error instanceof CheckError);
      assert.deepEqual(error.failure, { kind: "execution", stage: "specification" });
      return true;
    });
    assert.deepEqual(events, ["expected", "specification", "execution"]);
  }
});

test("absent specification does not yield before reading the actual observation", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  const events: string[] = [];
  const observations = {
    expected: () => 1,
    get specification() {
      events.push("specification");
      queueMicrotask(() => { events.push("replace actual"); observations.actual = () => 1; });
      return undefined;
    },
    actual() { events.push("original actual"); return 2; },
  };
  await assert.rejects(check(base, observations), (error) => {
    assert.ok(error instanceof CheckError);
    assert.deepEqual(error.failure, { kind: "mismatch", stage: "actual", expected: 1, observed: 2 });
    return true;
  });
  assert.deepEqual(events, ["specification", "original actual", "replace actual"]);
});

test("source configuration can supply the expected observation before execution", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  const events: string[] = [];
  const observations: { expected?: () => number; actual: () => number } = {
    actual() { events.push("actual"); return 2; },
  };
  await check({ ...base, get specification() {
    events.push("source");
    observations.expected = () => { events.push("expected"); return 2; };
    return base.specification;
  } }, observations as Required<typeof observations>);
  assert.deepEqual(events, ["source", "expected", "actual"]);
});

test("earlier observations can install later observation methods", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  const calls: string[] = [];
  const definition: { expected: () => number; specification?: () => number; actual?: () => number } = {
    expected() {
      calls.push("expected");
      definition.specification = () => {
        calls.push("specification");
        definition.actual = () => { calls.push("actual"); return 2; };
        return 2;
      };
      return 2;
    },
  };
  await check(base, definition as Required<typeof definition>);
  assert.deepEqual(calls, ["expected", "specification", "actual"]);
  await assert.rejects(check(base, { expected: () => 2 } as never), (error) => {
    assert.ok(error instanceof CheckError);
    assert.deepEqual(error.failure, { kind: "execution", stage: "actual" });
    return true;
  });
});

test("structured observation proxies resolve methods at execution time", async (t) => {
  const base = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  const events: string[] = [];
  let prepared = false;
  const observations = new Proxy({} as { expected: () => number; actual: () => number }, {
    get(_target, key) {
      events.push(String(key));
      if (key === "expected") return () => { prepared = true; return 2; };
      if (key === "actual") return () => prepared ? 2 : 0;
    },
    getOwnPropertyDescriptor() { assert.fail("Proxy observation descriptors must not be queried"); },
  });
  await check(base, observations);
  assert.deepEqual(events, ["expected", "specification", "actual"]);
});

test("check awaits an asynchronous callback through completion", async (t) => {
  const definition = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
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
  const definition = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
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
  const definition = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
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
    ['import "./missing.uv"\nmodule Baseline predicate Withdraw = true end predicate end module', /main\.uv:1:8: Cannot locate specification/],
    ['import "./amounts.uv"\nmodule Baseline\nrequires Amounts.Missing end requires\npredicate Withdraw = true end predicate\nend module', /main\.uv:3:(?:10|18): (?=.*(?:unknown|does not provide|not public))(?=.*Amounts)(?=.*Missing)/i],
    ['module Baseline\npredicate Withdraw = true end type\nend module', /main\.uv:2:\d+: Syntax error/],
    ['module Baseline type Another = Int end type end module', /main\.uv:1:1: Declaration "Withdraw" is not visible/],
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
  const definition = await fixture(t, "module Baseline predicate Withdraw = true end predicate end module");
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", `
    import { test } from "node:test";
    import { check } from "@archeonis/unvibe-check";
    test("ordinary", () => check(${JSON.stringify(definition)}, { expected: () => 1, actual: () => 1 }));
  `], { encoding: "utf8", env: { ...process.env, UNVIBE_VERIFY_TOKEN: "inert", UNVIBE_VERIFY_CLAIM: "not-json" } });
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.doesNotMatch(result.stdout + result.stderr, /unvibe(?:-binding|-comparison)?:v4:/);
});
