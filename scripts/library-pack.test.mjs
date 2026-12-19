import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

test("install the public packages and validate and check canonical entries in a clean consumer", (t) => {
  const scratch = mkdtempSync(join(tmpdir(), "unvibe-pack-check-"));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const packs = join(scratch, "packs");
  const consumer = join(scratch, "consumer");
  const npm = (cwd, ...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd });
  mkdirSync(packs);
  npm(new URL("..", import.meta.url), "pack", "--offline", "--ignore-scripts", "--pack-destination", packs,
    "-w", "@archeonis/unvibe-language", "-w", "@archeonis/unvibe-check", "-w", "@archeonis/unvibe-agents", "-w", "@archeonis/unvibe-cli");

  const archives = readdirSync(packs);
  assert.equal(archives.length, 4);
  mkdirSync(consumer);
  writeFileSync(join(consumer, "package.json"), '{"name":"unvibe-pack-consumer","private":true,"type":"module"}');
  const parser = process.env.PACK_CHECK_ANTLR_TARBALL;
  const localParser = parser ? [resolve(process.env.INIT_CWD ?? process.cwd(), parser), "--cache", join(scratch, "empty-cache")] : [];
  npm(consumer, "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--save-dev",
    ...archives.map((name) => join(packs, name)), ...localParser);
  const lock = JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8"));
  for (const name of ["@archeonis/unvibe-check", "@archeonis/unvibe-language", "@archeonis/unvibe-agents", "@archeonis/unvibe-cli"]) {
    const installed = lock.packages[`node_modules/${name}`];
    assert.match(installed.resolved, /^file:.*\.tgz$/);
    assert.ok(installed.integrity);
  }

  const agentGuide = readFileSync(join(consumer, "node_modules/@archeonis/unvibe-agents/README.md"), "utf8");
  assert.match(agentGuide, /^claude plugin marketplace add 'archeonis\/unvibe-agent-kit#v\d+\.\d+\.\d+'$/m);
  assert.match(agentGuide, /^claude plugin install unvibe@archeonis$/m);

  mkdirSync(join(consumer, "spec"));
  writeFileSync(join(consumer, "spec/bounds.uv"), "module Bounds type Size = Restricted(Int, x => x < 5) end type provides Size end provides end module");
  writeFileSync(join(consumer, "spec/example.uv"), 'import "./bounds.uv" module Baseline requires Bounds.Size end requires predicate Admit(input:Int) = input belongs to Bounds.Size end predicate end module');
  writeFileSync(join(consumer, "alternate.uv"), "module Bounds type Size = Restricted(Int, x => x <= 5) end type provides Size end provides end module");
  writeFileSync(join(consumer, "broken.uv"), "module Broken type Missing");
  writeFileSync(join(consumer, "unresolved.uv"), "module Unresolved type Value = Missing end type end module");
  const cli = (...args) => {
    const bin = process.platform === "win32"
      ? [process.execPath, "./node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs"]
      : ["./node_modules/.bin/unvibe"];
    return spawnSync(bin[0], [...bin.slice(1), "validate", "--root", ".", ...args], { cwd: consumer, encoding: "utf8" });
  };
  const valid = cli();
  assert.equal(valid.status, 0, valid.stderr);
  assert.match(valid.stdout, /Validated 2 specification entries/);
  const selected = cli("--entry", "spec/example.uv");
  assert.equal(selected.status, 0, selected.stderr);
  assert.match(selected.stdout, /Validated 1 specification entry/);
  for (const [path, diagnostic] of [["broken.uv", /broken\.uv:\d+:\d+: Syntax error: .*<EOF>/], ["unresolved.uv", /^unresolved\.uv:\d+:\d+: Unknown name "Missing"$/m]]) {
    const invalid = cli("--entry", path);
    assert.equal(invalid.status, 1, invalid.stdout + invalid.stderr);
    assert.match(invalid.stderr, diagnostic);
  }

  writeFileSync(join(consumer, "consumer.test.mjs"), `
    import assert from "node:assert/strict";
    import { readFileSync, writeFileSync } from "node:fs";
    import { fileURLToPath } from "node:url";
    import { test } from "node:test";
    import { challenge, check, CheckError, checkVerificationLock, createObligationWorkflow, findDeclaration, readSpecificationFingerprint, runLockedVerificationPlan, writeVerificationLock } from "@archeonis/unvibe-check";
    import { createOxlintAdapter } from "@archeonis/unvibe-check/oxlint";
    import { analyzeModel, createSpecificationOracle, evaluateIntegerMembership, validateProject, parseSpecification, SpecificationSyntaxError } from "@archeonis/unvibe-language";
    import { check as legacyCheck } from "@archeonis/unvibe-check/legacy";
    const specification = "spec/example.uv";
    const definition = { specification, target: "Admit", method: "regression", regressionId: "LIMIT-5", oracle: "independent-model", scope: { input: 5 } };
    const mismatch = (stage) => (error) => {
      assert.ok(error instanceof CheckError);
      assert.deepEqual(error.failure, { kind: "mismatch", stage, expected: false, observed: true });
      return true;
    };
    const leaves = (node) => node.kind === "token" ? [node.text] : node.children.flatMap(leaves);
    const observations = (accept) => ({
      expected: () => false,
      specification: ({ spec, target }) => {
        assert.deepEqual(leaves(target.syntax), ["predicate", "Admit", "(", "input", ":", "Int", ")", "=", "input", "belongs", "to", "Bounds", ".", "Size", "end", "predicate"]);
        const result = evaluateIntegerMembership(findDeclaration(spec, ["Bounds", "Size"]), 5n);
        assert.equal(result.kind, "evaluated");
        return result.member;
      },
      actual: () => accept(5),
    });
    test("public exports, CLI graph, assertion callback and independent oracle", async () => {
      assert.equal(typeof parseSpecification, "function");
      assert.equal(typeof createOxlintAdapter, "function");
      const workflow = createObligationWorkflow({ relations: [] });
      assert.deepEqual(workflow.list(), []);
      assert.deepEqual(await workflow.status(), { inventoryChanged: true, obligations: [] });
      const plan = [{ id: "ADMISSION", specification: definition, scope: "Input at the boundary", bindings: [] }];
      const results = await runLockedVerificationPlan(plan, {});
      const [unbound] = results;
      assert.equal(unbound.targetId, '["Baseline","Admit"]');
      assert.equal(unbound.assessment, "unknown");
      assert.equal((await checkVerificationLock(plan)).status, "missing");
      const lockPath = await writeVerificationLock(plan);
      assert.equal((await checkVerificationLock(plan)).status, "matches");
      assert.equal(JSON.parse(readFileSync(lockPath, "utf8")).obligations[0].entry, specification);
      assert.equal(typeof legacyCheck, "function");
      assert.notEqual(legacyCheck, check);
      const grammar = (packageName) => readFileSync(new URL(import.meta.resolve(packageName + "/Unvibe.g4")));
      assert.deepEqual(grammar("@archeonis/unvibe-check"), grammar("@archeonis/unvibe-language"));
      assert.deepEqual(readFileSync("node_modules/@archeonis/unvibe-agents/skills/unvibe-specification/references/Unvibe.g4"), grammar("@archeonis/unvibe-language"));
      const example = new URL(import.meta.resolve("@archeonis/unvibe-language/examples/handshake.uv"));
      const library = new URL(import.meta.resolve("@archeonis/unvibe-language/stdlib/session.uv"));
      assert.match(readFileSync(library, "utf8"), /^module Session$/m);
      const bundled = await validateProject({ projectRoot: fileURLToPath(new URL("../", example)), entries: ["examples/handshake.uv"] });
      assert.ok(bundled.files.some(({ path }) => path === "stdlib/session.uv"));
      const spec = await validateProject({ entries: [specification] });
      const declaration = findDeclaration(spec, "Admit");
      let checked = false;
      await check(definition, ({ target }) => { assert.deepEqual(target, declaration); checked = true; });
      assert.equal(checked, true);
      await check(definition, observations((value) => value < 5));
    });
    test("installed check blocks a stale review after an imported file changes", async () => {
      const reviewedSpecificationFingerprint = await readSpecificationFingerprint(definition);
      await check({ ...definition, reviewedSpecificationFingerprint }, ({ target }) => assert.equal(target.name, "Admit"));
      const path = "spec/bounds.uv";
      const baseline = readFileSync(path, "utf8");
      writeFileSync(path, readFileSync("alternate.uv", "utf8"));
      try {
        await assert.rejects(check({ ...definition, reviewedSpecificationFingerprint }, () => assert.fail("stale check executed")), (error) => {
          assert.ok(error instanceof CheckError);
          assert.equal(error.failure.stage, "freshness");
          assert.equal(error.failure.reviewedFingerprint, reviewedSpecificationFingerprint);
          assert.notEqual(error.failure.currentFingerprint, reviewedSpecificationFingerprint);
          return true;
        });
      } finally {
        writeFileSync(path, baseline);
      }
    });
    test("installed source-derived oracle carries provenance and evaluates the loaded declaration", async () => {
      assert.match(readFileSync("node_modules/@archeonis/unvibe-language/SEMANTICS.md", "utf8"), /Executable v7 scalar subset/);
      await check({ ...definition, oracleOrigin: "interpreted", claimId: "admission" }, ({ spec, target }) => {
        const oracle = createSpecificationOracle(spec, target.id);
        assert.equal(oracle.kind, "ready");
        assert.equal(oracle.provenance.declarationId, target.id);
        assert.equal(oracle.provenance.files.length, 2);
        assert.deepEqual(oracle.evaluate([5n]), { kind: "evaluated", value: false });
        const evidence = analyzeModel(oracle, [[4n], [5n]]);
        assert.equal(evidence.complete, true);
        assert.deepEqual(evidence.witness, [4n]);
        assert.deepEqual(evidence.counterexample, [5n]);
      });
    });
    test("installed check reports the module selected from an explicit root", async () => {
      const reports = [];
      await check({ ...definition, specification: ["spec/bounds.uv", specification], entry: specification,
        target: { module: ["Baseline"] } }, ({ target }) => assert.equal(target.kind, "module"),
        { onReport: (report) => reports.push(report) });
      assert.deepEqual(reports, [{ entry: specification, targetId: '["Baseline"]', method: "regression",
        regressionId: "LIMIT-5", oracle: "independent-model", scope: { input: 5 }, outcome: { kind: "passed" } }]);
    });
    test("installed challenge distinguishes the boundary alternate explicitly", async () => {
      const opts = observations(() => assert.fail("challenge must not run a realization"));
      const result = await challenge(definition, { project: opts.specification, expected: opts.expected,
        alternate: { replaces: "spec/bounds.uv", file: "alternate.uv" } });
      assert.deepEqual(result, { kind: "compared", entry: specification, targetId: '["Baseline","Admit"]',
        changed: true, baselineMatches: true, alternateMatches: false, distinguishes: true });
    });
    test("broken canonical input fails before execution; off-by-one fails at actual comparison", async () => {
      let called = false;
      await assert.rejects(check({ ...definition, specification: "broken.uv" }, () => { called = true; }), (error) => {
        assert.ok(error instanceof CheckError);
        assert.deepEqual(error.failure, { kind: "setup", stage: "load" });
        assert.ok(error.cause instanceof SpecificationSyntaxError);
        assert.match(error.cause.message, /broken\\.uv:\\d+:\\d+: Syntax error: .*<EOF>/);
        return true;
      });
      assert.equal(called, false);
      await assert.rejects(check(definition, observations((value) => value <= 5)), mismatch("actual"));
    });
  `);
  const childEnv = { ...process.env };
  // Node's test runner otherwise detects its inherited worker context and skips nested CLI tests.
  delete childEnv.NODE_TEST_CONTEXT;

  const skills = join(consumer, "node_modules/@archeonis/unvibe-agents/skills");
  const extractExample = (path, language) => {
    const contents = readFileSync(join(skills, path), "utf8");
    const [, example] = contents.match(new RegExp("^```" + language + "\\n([\\s\\S]+?)^```$", "m")) ?? [];
    assert.ok(example, `Missing ${language} example in ${path}`);
    return example;
  };
  mkdirSync(join(consumer, "src"));
  mkdirSync(join(consumer, "tests"));
  writeFileSync(join(consumer, "spec/domain.uv"), "module Domain type Percentage = Restricted(Int, x => x >= 0 and x <= 100) end type end module");
  writeFileSync(join(consumer, "src/percentage.ts"), "export const isPercentage = (x: number) => Number.isInteger(x) && x >= 0 && x <= 100;");
  writeFileSync(join(consumer, "tests/documentation.test.ts"), extractExample("unvibe-verification/references/check-api.md", "ts"));
  writeFileSync(join(consumer, "documentation.mjs"), extractExample("unvibe-specification/references/tooling.md", "js"));
  for (const [args, expected] of [
    [["documentation.mjs"], null],
    [["--test", "--test-reporter=tap", "tests/documentation.test.ts"], /^# pass 1$/m],
  ]) {
    const run = spawnSync(process.execPath, args, { cwd: consumer, encoding: "utf8", env: childEnv });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    if (expected) assert.match(run.stdout, expected);
  }
  const result = spawnSync(process.execPath, ["--test", "--test-reporter=tap", "consumer.test.mjs"], {
    cwd: consumer, encoding: "utf8", env: { ...childEnv, UNVIBE_VERIFY_TOKEN: "inert", UNVIBE_VERIFY_CLAIM: "not-json" },
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /^# pass 6$/m, result.stdout + result.stderr);
  assert.doesNotMatch(result.stdout + result.stderr, /unvibe(?:-binding|-comparison)?:v4:/);

  writeFileSync(join(consumer, "spec/observation.test.mjs"), 'import { test } from "node:test"; test("admits value", () => {});');
  writeFileSync(join(consumer, "obligations.config.mjs"), `
    import { bindNodeTest, createObligationWorkflow } from "@archeonis/unvibe-check";
    export default createObligationWorkflow({ projectRoot: "spec", relations: [{
      id: "example", relation: "Correspondence", subject: ["example.uv"], reference: ["bounds.uv"],
      obligations: [{ id: "admission", statement: "Inputs correspond", bindings: [bindNodeTest({ id: "example-observer", file: "observation.test.mjs", tests: ["admits value"] })] }],
    }] });
  `);
  const obligationCommand = (command, ...flags) => spawnSync(process.execPath, [process.env.npm_execpath, "exec", "--offline", "--", "unvibe", "obligations", command, ...flags], {
    cwd: consumer, encoding: "utf8", env: childEnv,
  });
  const listed = obligationCommand("list");
  assert.equal(listed.status, 0, listed.stderr);
  assert.match(listed.stdout, /admission: example-observer/);
  const json = obligationCommand("list", "--json");
  assert.equal(json.status, 0, json.stderr);
  assert.equal(JSON.parse(json.stdout)[0].id, "example");
  const pending = obligationCommand("status");
  assert.equal(pending.status, 1, pending.stdout + pending.stderr);
  assert.match(pending.stdout, /changed or missing/);
  assert.throws(() => readFileSync(join(consumer, "spec/proof-obligations.lock")), { code: "ENOENT" });
  const evaluated = obligationCommand("evaluate");
  assert.equal(evaluated.status, 0, evaluated.stderr);
  assert.match(evaluated.stdout, /example-observer: passed; not reviewed/);
  assert.match(readFileSync(join(consumer, "spec/proof-obligations.lock"), "utf8"), /"outcome": "passed"/);
  const reviewed = obligationCommand("review", "example", "admission", "example-observer");
  assert.equal(reviewed.status, 0, reviewed.stderr);
  assert.equal(obligationCommand("status").status, 0);

  writeFileSync(join(consumer, "legacy.test.mjs"), `
    import assert from "node:assert/strict";
    import { test } from "node:test";
    import { check, evaluateIntegerMembership, findDeclaration } from "@archeonis/unvibe-check/legacy";
    test("managed compatibility", async () => {
      const run = JSON.parse(process.env.UNVIBE_VERIFY_CLAIM);
      const result = check({ ...run, target: "Admit", oracle: "independent-model", regressionId: "LIMIT-5" }, {
        expected: () => { assert.ok(!run.challenge); return false; },
        specification: ({ spec }) => {
          const membership = evaluateIntegerMembership(findDeclaration(spec, ["Bounds", "Size"]), 5n);
          assert.equal(membership.kind, "evaluated");
          return membership.member;
        },
        actual: () => { assert.ok(!run.challenge); return false; },
      });
      if (run.challenge) await assert.rejects(result, /unvibe-comparison:v4:pack-token:oracle/);
      else await result;
    });
  `);
  writeFileSync(join(consumer, "diagnostic-reporter.mjs"), `
    export default async function* (events) {
      for await (const event of events) {
        if (event.type === "test:diagnostic") yield JSON.stringify(event.data.message) + "\\n";
      }
    }
  `);
  const demo = join(consumer, "unvibe-demo");
  mkdirSync(demo);
  for (const directory of ["examples", "tests"]) {
    cpSync(join(consumer, "node_modules/@archeonis/unvibe-check", directory), join(demo, directory), { recursive: true });
  }
  // The documented demo has an extra development dependency; keep it separate from the tarball install.
  npm(demo, "install", "--prefix", demo, "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--no-save", "fast-check@4.11.0");
  const examples = spawnSync(process.execPath, ["--test", "--test-reporter=tap", "tests/examples.test.ts", "tests/challenge.test.ts"], {
    cwd: demo, encoding: "utf8", env: childEnv,
  });
  assert.equal(examples.status, 0, examples.stdout + examples.stderr);
  assert.match(examples.stdout, /^# pass 8$/m, examples.stdout + examples.stderr);

  for (const alternate of [false, true]) {
    const run = { obligationId: "LIMIT-5", specification: "spec/example.uv", entry: "spec/example.uv",
      target: '["Baseline","Admit"]', projectRoot: consumer, method: "regression", scope: { input: 5 },
      observation: "linked-test", ...(alternate && { challenge: { alternate: { replaces: "spec/bounds.uv", file: "alternate.uv" }, expected: false } }) };
    const legacy = spawnSync(process.execPath, ["--test", "--test-reporter=./diagnostic-reporter.mjs", "legacy.test.mjs"], {
      cwd: consumer, encoding: "utf8", env: { ...childEnv, UNVIBE_VERIFY_TOKEN: "pack-token", UNVIBE_VERIFY_CLAIM: JSON.stringify(run) },
    });
    assert.equal(legacy.status, 0, legacy.stdout + legacy.stderr);
    const prefix = "unvibe:v4:pack-token:";
    const events = legacy.stdout.trim().split("\n").filter(Boolean).map((line) => JSON.parse(line))
      .filter((message) => message.startsWith(prefix)).map((message) => JSON.parse(message.slice(prefix.length)));
    assert.deepEqual(events.map(({ phase, outcome, expected, actual }) => [phase, outcome, expected, actual]), alternate
      ? [["invocation", undefined, undefined, undefined], ["oracle", "assertion", false, true]]
      : [["invocation", undefined, undefined, undefined], ["oracle", "passed", false, false], ["claim", "passed", false, false]], legacy.stdout + legacy.stderr);
    for (const event of events) {
      assert.equal(event.obligationId, run.obligationId);
      assert.equal(event.target, run.target);
      assert.equal(event.entry, run.entry);
      assert.equal(event.invocation.id, events[0].invocation.id);
    }
  }
});
